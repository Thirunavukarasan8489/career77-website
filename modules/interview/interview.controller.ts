import "server-only";
import { isObjectId, op, withTransaction } from "@/config/database";
import { Interview, type InterviewDoc, type RoundKey, type Turn } from "./interview.model";
import { ResumeVersion } from "@/modules/resume/resume-version.model";
import { env } from "@/config/env";
import { addJob } from "@/jobs/job-queue";
import { assertAiConsent, getConsent } from "@/modules/candidate/candidate-consent";
import { createOnce } from "@/modules/credit/create-once";
import { getInterviewCost } from "@/modules/credit/credit-costs";
import { hasHeldCredits, reserveCredits, returnCredits } from "@/modules/credit/credit-ledger";
import { findLatestResume } from "@/modules/resume/resume.controller";
import { AppError, notFound } from "@/utils/errors";
import { newId } from "@/utils/ids";
import { countAnsweredRounds, getOpenTurn, getNextStep, INTERVIEW_TYPES, getTimeLeftMs, ROUND_LABEL, type Step } from "./interview-rules";
import { getPreparedQuestion, writeQuestion } from "./interview-questions";

export const isVoiceAvailable = () => env.VOICE_PROVIDER !== "none";

export type InterviewView = {
  id: string; role: string; mode: "text" | "voice"; status: InterviewDoc["status"];
  rounds: { key: RoundKey; label: string }[];
  currentRound: number; question: string; turnId: string | null;
  remainingSec: number; paused: boolean; recording: boolean; reportId: string | null;
  transcript: { question: string; answer: string }[];
};

export function toInterviewView(i: InterviewDoc, now = new Date()): InterviewView {
  const last = i.turns[i.turns.length - 1];
  return {
    id: String(i._id), role: i.role, mode: i.mode, status: i.status,
    rounds: i.rounds.map((key) => ({ key, label: ROUND_LABEL[key] })),
    currentRound: last ? i.rounds.indexOf(last.round) : 0,
    question: last?.question ?? "",
    turnId: getOpenTurn(i.turns)?.id ?? null,
    remainingSec: Math.round(getTimeLeftMs(i, now) / 1000),
    paused: Boolean(i.pausedAt), recording: i.recording, reportId: i.reportId ? String(i.reportId) : null,
    transcript: i.turns.filter((t) => t.answer !== undefined).map((t) => ({ question: t.question, answer: t.answer ?? "" })),
  };
}

export async function createInterview(
  candidateId: string,
  input: { role: string; level: "fresher" | "mid" | "senior"; mode: "text" | "voice"; type: "full" | "hr" },
  key: string,
): Promise<{ id: string }> {
  await assertAiConsent(candidateId);
  const isVoice = input.mode === "voice";
  if (isVoice && !isVoiceAvailable()) throw new AppError(503, "VOICE_UNAVAILABLE", "Voice interviews aren't open yet. You can start in text now.");
  const plan = INTERVIEW_TYPES[input.type];
  const [cost, resume, recording] = await Promise.all([getInterviewCost(input.type, input.mode), findLatestResume(candidateId), isVoice && getConsent(candidateId, "voice_recording")]);
  const round = plan.rounds[0] ?? "introduction";
  const now = new Date();
  const first: Turn = { id: newId(), round, followUp: false, question: getPreparedQuestion(round, false, input.role, []), askedAt: now };
  const id = await createOnce(candidateId, `interview:${key}`, async (_id, session) => {
    await reserveCredits({ candidateId, credits: cost.total, jobId: _id, description: isVoice ? "Voice interview" : "Text interview" }, session);
    await Interview.create(
      [{
        _id, candidateId, ...input, rounds: [...plan.rounds], durationMin: plan.durationMin, startedAt: now, turns: [first],
        creditsPerRound: cost.perRound, creditsForReport: cost.report, resumeVersionId: resume?._id, recording,
      }],
      { session },
    );
  });
  return { id };
}

async function findOwnInterview(candidateId: string, id: string): Promise<InterviewDoc> {
  const doc = isObjectId(id) ? await Interview.findOne({ _id: id, candidateId }).lean<InterviewDoc>() : null;
  if (!doc) throw notFound();
  return doc;
}

export async function findRunningInterview(candidateId: string): Promise<string | null> {
  const doc = await Interview.findOne({ candidateId, status: "live" }).sort({ createdAt: -1 }).select("_id").lean();
  return doc ? String(doc._id) : null;
}

export async function getInterview(candidateId: string, id: string): Promise<InterviewView> {
  return toInterviewView(await findOwnInterview(candidateId, id));
}

/**
 * Saves the answer, then streams the next question. The save only succeeds for the open turn,
 * so a repeated request cannot answer twice or skip a round.
 */
export async function answerTurn(candidateId: string, id: string, input: { turnId: string; answer: string; spoken: boolean }) {
  const before = await findOwnInterview(candidateId, id);
  if (before.status !== "live") throw new AppError(409, "INTERVIEW_ENDED", "This interview has ended.");
  if (before.pausedAt) throw new AppError(409, "INTERVIEW_PAUSED", "Resume the interview to answer.");
  // The admin worker returns credits that were held for hours. An interview can't go on without them.
  if (!(await hasHeldCredits(before._id))) {
    await endInterview(candidateId, id);
    throw new AppError(409, "INTERVIEW_ENDED", "This interview was open for too long and has ended. Your credits are back.");
  }
  const open = getOpenTurn(before.turns);
  const last = before.turns[before.turns.length - 1];
  const now = new Date();

  // If the connection dropped after the save, the same turn id asks for the next question again.
  const retry = !open && last?.id === input.turnId;
  if (!retry) {
    if (open?.id !== input.turnId) throw new AppError(409, "STALE_TURN", "That question has already been answered. Refresh to continue.");
    const res = await Interview.updateOne(
      { _id: id, candidateId, status: "live", turns: op({ $elemMatch: { id: input.turnId, answer: { $exists: false } } }) },
      { $set: { "turns.$.answer": input.answer, "turns.$.answeredAt": now, "turns.$.spoken": input.spoken && before.mode === "voice" } },
    );
    if (!res.modifiedCount) throw new AppError(409, "STALE_TURN", "That question has already been answered. Refresh to continue.");
  }
  const doc = await findOwnInterview(candidateId, id);
  return { doc, step: getNextStep(doc, now) };
}

export type TurnEvent = { event: "delta"; text: string } | { event: "replace"; text: string } | { event: "state"; view: InterviewView };

export async function* continueInterview(doc: InterviewDoc, step: Step): AsyncGenerator<TurnEvent> {
  const id = String(doc._id);
  const candidateId = String(doc.candidateId);
  if (step.kind === "finish") {
    await endInterview(candidateId, id);
    yield { event: "state", view: await getInterview(candidateId, id) };
    return;
  }
  const resume = doc.resumeVersionId ? await ResumeVersion.findOne({ _id: doc.resumeVersionId, candidateId }).select("content").lean() : null;
  let question = "";
  for await (const part of writeQuestion(doc, step, resume?.content ?? null)) {
    if (part.startsWith("\u0000")) {
      question = part.slice(1);
      yield { event: "replace", text: question };
    } else {
      question += part;
      yield { event: "delta", text: part };
    }
  }
  const turn: Turn = { id: newId(), round: step.round, followUp: step.followUp, question: question.trim().replace(/^["“]|["”]$/g, "").slice(0, 600), askedAt: new Date() };
  // Matching the number of turns stops two streams for one answer from adding two questions.
  await Interview.updateOne({ _id: id, status: "live", turns: op({ $size: doc.turns.length }) }, { $push: { turns: turn } });
  yield { event: "state", view: await getInterview(candidateId, id) };
}

export async function controlInterview(candidateId: string, id: string, action: "pause" | "resume" | "to_text"): Promise<InterviewView> {
  const doc = await findOwnInterview(candidateId, id);
  if (doc.status !== "live") throw new AppError(409, "INTERVIEW_ENDED", "This interview has ended.");
  const now = new Date();
  if (action === "pause" && !doc.pausedAt) {
    if (doc.pausedMs >= 30 * 60_000) throw new AppError(409, "PAUSE_LIMIT", "You have used all the pause time for this interview.");
    await Interview.updateOne({ _id: id, candidateId, pausedAt: null }, { $set: { pausedAt: now } });
  }
  if (action === "resume" && doc.pausedAt) {
    await Interview.updateOne({ _id: id, candidateId, pausedAt: doc.pausedAt }, { $set: { pausedAt: null }, $inc: { pausedMs: now.getTime() - doc.pausedAt.getTime() } });
  }
  if (action === "to_text") await Interview.updateOne({ _id: id, candidateId }, { $set: { mode: "text", recording: false } });
  return getInterview(candidateId, id);
}

/** Ends once. Without an answer, or without held credits, there is no report and nothing is charged. */
export async function endInterview(candidateId: string, id: string): Promise<{ status: string }> {
  const doc = await findOwnInterview(candidateId, id);
  if (doc.status !== "live") return { status: doc.status };
  const canReport = countAnsweredRounds(doc.turns) > 0 && (await hasHeldCredits(doc._id));
  const status = canReport ? "processing" : "cancelled";
  const isEnded = await withTransaction(async (session) => {
    const res = await Interview.updateOne({ _id: id, candidateId, status: "live" }, { $set: { status, endedAt: new Date(), pausedAt: null } }, { session });
    if (!res.modifiedCount) return false;
    if (canReport) await addJob("writeReport", { interviewId: id }, { session });
    else await returnCredits(id, session);
    return true;
  });
  return { status: isEnded ? status : (await findOwnInterview(candidateId, id)).status };
}

/** Closes interviews whose tab was shut. Run by the maintenance job. */
export async function closeAbandonedInterviews(now = new Date()): Promise<number> {
  const rows = await Interview.find({ status: "live", startedAt: op({ $lt: new Date(now.getTime() - 12 * 60_000) }) }).limit(500).lean<InterviewDoc[]>();
  let n = 0;
  for (const i of rows) {
    const pausedTooLong = i.pausedAt && now.getTime() - i.pausedAt.getTime() > 30 * 60_000;
    if (pausedTooLong || (!i.pausedAt && getTimeLeftMs(i, now) === 0)) {
      await endInterview(String(i.candidateId), String(i._id));
      n++;
    }
  }
  return n;
}

export async function listInterviews(candidateId: string) {
  const rows = await Interview.find({ candidateId }).sort({ createdAt: -1 }).limit(50).select("role mode type status startedAt endedAt reportId rounds").lean<InterviewDoc[]>();
  return rows.map((i) => ({
    id: String(i._id), role: i.role, mode: i.mode, type: i.type, status: i.status, at: i.startedAt.toISOString(), rounds: i.rounds.length,
    minutes: i.endedAt ? Math.max(1, Math.round((i.endedAt.getTime() - i.startedAt.getTime()) / 60_000)) : null,
    reportId: i.reportId ? String(i.reportId) : null,
  }));
}
