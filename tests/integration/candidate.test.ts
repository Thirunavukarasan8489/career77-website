import { readdir } from "node:fs/promises";
import PDFDocument from "pdfkit";
import { Types } from "mongoose";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { Interview } from "@/modules/interview/interview.model";
import { Payment } from "@/modules/payment/payment.model";
import { Report } from "@/modules/report/report.model";
import { Resume } from "@/modules/resume/resume.model";
import { ResumeVersion } from "@/modules/resume/resume-version.model";
import { Candidate } from "@/modules/candidate/candidate.model";
import { makeResumePdf } from "@/jobs/make-resume-pdf.job";
import { readResume } from "@/jobs/read-resume.job";
import { writeReport } from "@/jobs/write-report.job";
import * as builder from "@/modules/report/build-report";
import * as parser from "@/modules/resume/resume-parser";
import { recordConsent } from "@/modules/candidate/candidate-consent";
import { deleteAccount, exportData } from "@/modules/candidate/candidate.controller";
import { getReport } from "@/modules/report/report.controller";
import { answerTurn, closeAbandonedInterviews, continueInterview, controlInterview, createInterview, endInterview, getInterview } from "@/modules/interview/interview.controller";
import { getPayment, getReceiptUrl } from "@/modules/payment/payment.controller";
import { answerMissing, confirmUpload, createUpload, decideSuggestion, getPdf, getResumeStatus, getVersion, findLatestResume, listVersions, requestPdf } from "@/modules/resume/resume.controller";
import { addWeakSkills, completeLesson, getRoadmap, submitQuiz } from "@/modules/roadmap/roadmap.controller";
import { getSkillProgress } from "@/modules/skill/skill.controller";
import { saveLocalFile } from "@/utils/storage";
import { getTrainingModule } from "@/modules/training/training.controller";
import { addTestData } from "@/scripts/test-data";
import { code, expectEqualCredits, findAvailable, giveTestCredits, makeCandidate, status, withDatabase } from "./helpers";

withDatabase();
beforeAll(async () => void (await addTestData()));
afterEach(expectEqualCredits);

async function person() {
  const u = await makeCandidate();
  await recordConsent(u.id, "ai_processing", true, "sign_up");
  await giveTestCredits(u.id, 300);
  return u;
}

const LINES = ["Priya Kumar", "Coimbatore · priya.k@email.com", "Summary", "Frontend developer with 2 years building data-heavy web apps.", "Experience", "Frontend Developer · Brightcart 2023 – Present", "• Worked on the dashboard and made it faster.", "• Built reusable form components used across 12 screens.", "Projects", "Expense tracker — personal finance app in React.", "Skills", "React, TypeScript, CSS, Jest, REST APIs", "Education", "B.E. Computer Science · PSG College of Technology · 2023"];
function makePdf(lines = LINES): Promise<Buffer> {
  return new Promise((resolve) => {
    const doc = new PDFDocument({ font: "assets/fonts/SourceSans3-Regular.ttf" });
    const parts: Buffer[] = [];
    doc.on("data", (d: Buffer) => parts.push(d)).on("end", () => resolve(Buffer.concat(parts)));
    lines.forEach((l) => doc.text(l));
    doc.end();
  });
}
async function upload(candidateId: string, file: Buffer) {
  const { resumeId } = await createUpload(candidateId, { fileName: "cv.pdf", contentType: "application/pdf", size: file.length });
  const doc = await Resume.findById(resumeId).lean();
  await saveLocalFile(doc!.storageKey, file);
  await confirmUpload(candidateId, resumeId);
  return resumeId;
}
const settled = (id: string, resumeId: string) => vi.waitFor(async () => expect((await getResumeStatus(id, resumeId)).status).not.toBe("processing"), { timeout: 15_000, interval: 100 });

describe("resume", () => {
  it("goes from upload to review, edits and PDF, and charges once", async () => {
    const { id } = await person();
    const resumeId = await upload(id, await makePdf());
    await confirmUpload(id, resumeId); // a double click
    await settled(id, resumeId);
    expect(await getResumeStatus(id, resumeId)).toEqual({ status: "ready", failure: null });
    await vi.waitFor(async () => expect(await findAvailable(id)).toBe(290));

    const v = (await getVersion(id, (await listVersions(id))[0]!.id))!;
    expect(v.content.name).toBe("Priya Kumar");
    expect(v.source).toBe("sample");
    const s = v.suggestions.find((x) => x.section === "experience")!;
    await decideSuggestion(id, v.id, s.id, { action: "accept" });
    await answerMissing(id, v.id, v.missing[0]!.id, "Monthly charts from 3 bank exports");
    const after = (await getVersion(id, v.id))!;
    expect(JSON.stringify(after.content)).toContain(s.proposed);
    expect(JSON.stringify(after.content)).toContain("3 bank exports");
    expect(after.suggestions).toHaveLength(v.suggestions.length - 1);

    await requestPdf(id, v.id);
    await vi.waitFor(async () => expect((await getPdf(id, v.id)).status).toBe("ready"), { timeout: 10_000 });
  });
  it("returns the credits when the file cannot be read", async () => {
    const { id } = await person();
    const resumeId = await upload(id, Buffer.from("this is not a pdf at all"));
    await settled(id, resumeId);
    expect((await getResumeStatus(id, resumeId)).status).toBe("failed");
    await vi.waitFor(async () => expect(await findAvailable(id)).toBe(300));
  });
  it("needs AI consent", async () => {
    const { id } = await makeCandidate();
    expect(await code(createUpload(id, { fileName: "cv.pdf", contentType: "application/pdf", size: 10 }))).toBe("AI_CONSENT_REQUIRED");
  });
});

/** Names of the files that are really stored for this person. */
const stored = (kind: "exports" | "resumes", candidateId: string) => readdir(`.data/storage/${kind}/${candidateId}`).catch(() => [] as string[]);

describe("an account that is deleted while a job runs", () => {
  it("gets no resume version afterwards", async () => {
    const { id } = await person();
    const parsed = await parser.parseResume(LINES.join("\n"));
    vi.spyOn(parser, "parseResume").mockImplementationOnce(async () => {
      await deleteAccount(id);
      return parsed;
    });
    const resume = await Resume.create({ candidateId: id, fileName: "cv.pdf", contentType: "application/pdf", size: 1, storageKey: `resumes/${id}/a.pdf`, status: "processing" });
    await saveLocalFile(resume.storageKey, await makePdf());
    await readResume({ resumeId: String(resume._id) });
    expect((await Candidate.findById(id).lean())?.status).toBe("deleted");
    expect(await ResumeVersion.countDocuments({ candidateId: id })).toBe(0);
  });
  it("gets no report afterwards", async () => {
    const { id } = await person();
    const { id: interviewId } = await createInterview(id, { role: "Data Analyst", level: "mid", mode: "text", type: "hr" }, "gone");
    const doc = (await Interview.findByIdAndUpdate(interviewId, { $set: { status: "processing", "turns.0.answer": "Hello" } }, { returnDocument: "after" }).lean())!;
    const built = await builder.buildReport(doc as never);
    vi.spyOn(builder, "buildReport").mockImplementationOnce(async () => {
      await deleteAccount(id);
      return built;
    });
    await writeReport({ interviewId });
    expect(await Report.countDocuments({ candidateId: id })).toBe(0);
    expect(await findAvailable(id)).toBe(300);
  });
});

describe("files that are left behind", () => {
  async function exported() {
    const { id } = await person();
    await settled(id, await upload(id, await makePdf()));
    const v = (await getVersion(id, (await listVersions(id))[0]!.id))!;
    await makeExport(id, v.id);
    return { id, v };
  }
  async function makeExport(id: string, versionId: string) {
    await requestPdf(id, versionId);
    await vi.waitFor(async () => expect((await getPdf(id, versionId)).status).toBe("ready"), { timeout: 10_000 });
  }

  it("removes the old PDF when the resume is edited", async () => {
    const { id, v } = await exported();
    expect(await stored("exports", id)).toHaveLength(1);
    await decideSuggestion(id, v.id, v.suggestions[0]!.id, { action: "accept" });
    expect(await stored("exports", id)).toHaveLength(0);
    await makeExport(id, v.id);
    await answerMissing(id, v.id, v.missing[0]!.id, "Monthly charts from 3 bank exports");
    expect(await stored("exports", id)).toHaveLength(0);
    await makeExport(id, v.id);
    expect(await stored("exports", id)).toHaveLength(1);
  });
  it("keeps no PDF of an edit or an account that changed while it was made", async () => {
    const { id, v } = await exported();
    await decideSuggestion(id, v.id, v.suggestions[0]!.id, { action: "accept" });
    await ResumeVersion.updateOne({ _id: v.id }, { $set: { pdf: { status: "processing", key: `exports/${id}/running.pdf` } } });
    const job = makeResumePdf({ versionId: v.id });
    await vi.waitFor(async () => expect(await stored("exports", id)).toHaveLength(1), { timeout: 10_000, interval: 1 }).catch(() => undefined);
    await deleteAccount(id);
    await job;
    expect(await stored("exports", id)).toHaveLength(0);
  });
  it("removes every file with the account, also ones the database no longer knows", async () => {
    const { id } = await exported();
    await saveLocalFile(`exports/${id}/forgotten.pdf`, Buffer.from("old"));
    await saveLocalFile(`resumes/${id}/forgotten.pdf`, Buffer.from("old"));
    await saveLocalFile(`invoices/${id}/receipt.pdf`, Buffer.from("kept"));
    await deleteAccount(id);
    expect(await stored("exports", id)).toHaveLength(0);
    expect(await stored("resumes", id)).toHaveLength(0);
    expect(await readdir(`.data/storage/invoices/${id}`)).toEqual(["receipt.pdf"]);
  });
});

describe("interview", () => {
  const answer = "First I measured the page because it felt slow, then I split the bundle so that the chart loaded later, and as a result the table appeared at once. After that I added a check so it would stay fast.";
  const input = { role: "Frontend Developer", level: "mid", mode: "text", type: "full" } as const;
  async function drain(candidateId: string, id: string, turnId: string, text = answer) {
    const { doc, step } = await answerTurn(candidateId, id, { turnId, answer: text, spoken: false });
    for await (const e of continueInterview(doc, step)) void e;
  }

  it("runs all rounds, writes one report and feeds skills and the roadmap", async () => {
    const { id } = await person();
    const [a, b] = await Promise.all([createInterview(id, input, "key-1"), createInterview(id, input, "key-1")]);
    expect(a.id).toBe(b.id);
    expect(await findAvailable(id)).toBe(30);

    let view = await getInterview(id, a.id);
    const firstTurn = view.turnId!;
    for (let i = 0; view.status === "live" && i < 12; i++) {
      await drain(id, a.id, view.turnId!);
      view = await getInterview(id, a.id);
    }
    expect(view.transcript).toHaveLength(6);
    expect(await code(answerTurn(id, a.id, { turnId: firstTurn, answer: "again", spoken: false }))).toBe("INTERVIEW_ENDED");
    await vi.waitFor(async () => expect((await getInterview(id, a.id)).status).toBe("complete"), { timeout: 10_000 });
    expect(await Report.countDocuments({ candidateId: id })).toBe(1);
    expect(await findAvailable(id)).toBe(30);

    const report = await getReport(id, (await getInterview(id, a.id)).reportId!);
    expect(report.items).toHaveLength(6);
    expect(report.overall).toBeCloseTo(report.items.reduce((s, x) => s + x.score, 0) / 6, 1);
    expect((await getSkillProgress(id, "Frontend Developer")).some((s) => s.value !== null)).toBe(true);
    const first = await addWeakSkills(id, report.id);
    expect((await addWeakSkills(id, report.id)).added).toBe(0);
    expect(await getRoadmap(id)).toHaveLength(first.added);
  });
  it("ignores a second answer to the same question", async () => {
    const { id } = await person();
    const { id: iv } = await createInterview(id, input, "key-2");
    const { turnId } = await getInterview(id, iv);
    const results = await Promise.all([1, 2, 3].map(() => status(answerTurn(id, iv, { turnId: turnId!, answer, spoken: false }))));
    expect(results.filter((r) => r === 409).length).toBeGreaterThanOrEqual(1);
    expect((await Interview.findById(iv).lean())?.turns).toHaveLength(1);
  });
  it("gives credits back when it ends without an answer, or is left open", async () => {
    const { id } = await person();
    const { id: iv } = await createInterview(id, input, "key-3");
    expect(await endInterview(id, iv)).toEqual({ status: "cancelled" });
    expect(await findAvailable(id)).toBe(300);
    const { id: open } = await createInterview(id, input, "key-4");
    await closeAbandonedInterviews(new Date(Date.now() + 31 * 60_000));
    expect((await getInterview(id, open)).status).toBe("cancelled");
    expect(await findAvailable(id)).toBe(300);
  });
  it("does not accept answers while paused", async () => {
    const { id } = await person();
    const { id: iv } = await createInterview(id, input, "key-5");
    const { turnId } = await controlInterview(id, iv, "pause");
    expect(await code(answerTurn(id, iv, { turnId: turnId!, answer, spoken: false }))).toBe("INTERVIEW_PAUSED");
  });
  it("refuses voice on the server while no provider is set", async () => {
    const { id } = await person();
    expect(await code(createInterview(id, { ...input, mode: "voice" }, "key-6"))).toBe("VOICE_UNAVAILABLE");
    expect(await findAvailable(id)).toBe(300);
  });
});

describe("other people's data", () => {
  it("answers 404 for every kind of record", async () => {
    const a = await person();
    const b = await person();
    await settled(a.id, await upload(a.id, await makePdf()));
    const version = String((await findLatestResume(a.id))!._id);
    const resume = String((await Resume.findOne({ candidateId: a.id }).lean())!._id);
    const { id: iv } = await createInterview(a.id, { role: "Data Analyst", level: "mid", mode: "text", type: "hr" }, "key-7");
    const report = await Report.create({ candidateId: a.id, interviewId: iv, role: "x", mode: "text", type: "hr", durationMin: 1, overall: 5, headline: "x", rounds: [], items: [], metrics: { wpm: null, words: 0, fillers: 0, topFiller: null, topFillerCount: 0 }, skills: [] });
    await Payment.create({ candidateId: a.id, orderId: "mine", planId: new Types.ObjectId(), planKey: "plus", planName: "Plus", amountPaise: 100, credits: 1, status: "paid", invoiceKey: "invoices/x.pdf" });
    const turnId = (await getInterview(a.id, iv)).turnId!;

    const tries = [
      getResumeStatus(b.id, resume), confirmUpload(b.id, resume), decideSuggestion(b.id, version, "x", { action: "accept" }), answerMissing(b.id, version, "x", "hello"),
      requestPdf(b.id, version), getPdf(b.id, version), getInterview(b.id, iv), answerTurn(b.id, iv, { turnId, answer: "hi", spoken: false }), endInterview(b.id, iv), controlInterview(b.id, iv, "pause"),
      getReport(b.id, String(report._id)), addWeakSkills(b.id, String(report._id)), getPayment(b.id, "mine"), getReceiptUrl(b.id, "mine"), getReport(b.id, "not-an-id"),
    ];
    expect(await Promise.all(tries.map(status))).toEqual(tries.map(() => 404));
    expect(await getVersion(b.id, version)).toBeNull();
    expect(await status(getReport(a.id, String(report._id)))).toBe(200);
  });
});

describe("training", () => {
  it("completes a module only with every lesson and every answer right", async () => {
    const { id } = await makeCandidate();
    const t = (await getTrainingModule("error-handling"))!;
    const right = t.quiz.map((q) => q.answer);
    expect((await submitQuiz(id, t.slug, right)).correct).toBe(t.quiz.length);
    expect((await getRoadmap(id))[0]?.complete).toBe(false);
    for (let i = 0; i < t.lessons.length; i++) await completeLesson(id, t.slug, i);
    await submitQuiz(id, t.slug, right);
    expect((await getRoadmap(id))[0]?.complete).toBe(true);
  });
});

describe("account", () => {
  it("exports everything and then deletes content and identity", async () => {
    const a = await person();
    await settled(a.id, await upload(a.id, await makePdf()));
    await Payment.create({ candidateId: a.id, orderId: "kept", planId: new Types.ObjectId(), planKey: "plus", planName: "Plus", amountPaise: 100, credits: 1, status: "paid" });
    const data = await exportData(a.id);
    expect(data.profile?.email).toBe(a.candidate.email);
    expect(data.resumeVersions).toHaveLength(1);
    expect(JSON.stringify(data)).not.toMatch(/tokenHash|storageKey|creditJobId|idempotencyKey|tokenVersion/);

    await deleteAccount(a.id);
    expect(await ResumeVersion.countDocuments({ candidateId: a.id })).toBe(0);
    expect(await Resume.countDocuments({ candidateId: a.id })).toBe(0);
    const u = await Candidate.findById(a.id).lean();
    expect(u).toMatchObject({ name: "Deleted candidate", email: `deleted-${a.id}@deleted.invalid`, status: "deleted", contentErasedAt: expect.any(Date) });
    expect(JSON.stringify(u)).not.toMatch(new RegExp(`${a.candidate.email}|Test|Frontend|searchWords":\\["`));
    expect(await Payment.countDocuments({ candidateId: a.id })).toBe(1);
  });
});
