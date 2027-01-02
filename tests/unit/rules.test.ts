import { createHmac } from "node:crypto";
import { describe, expect, it } from "vitest";
import type { Turn } from "@/modules/interview/interview.model";
import type { ResumeContent } from "@/modules/resume/resume-version.model";
import { safeNext } from "@/lib/site";
import { appearsIn, findInventedFacts } from "@/modules/ai/fact-guard";
import { parseIdentifier } from "@/modules/auth/auth.schema";
import { isValidCsrfToken, newCsrfToken } from "@/middleware/csrf";
import { clientIp } from "@/middleware/rate-limit";
import { isVague, nextStep, PLANS, remainingMs } from "@/modules/interview/interview-engine";
import { groupAnswers, metrics } from "@/modules/interview/interview-report";
import { verifyWebhook } from "@/modules/payment/cashfree";
import { checkFile } from "@/modules/resume/resume-file";
import { keepOnlyCopied, parseByHeadings } from "@/modules/resume/resume-parser";
import { overallScore, scoreSections } from "@/modules/resume/resume-score";
import { addMonth } from "@/modules/subscription/subscription.controller";

describe("safeNext", () => {
  it("keeps relative paths", () => expect(safeNext("/reports/1?a=b")).toBe("/reports/1?a=b"));
  it.each(["https://evil.example", "//evil.example", "/\\evil.example", "/\tevil", "/%09/evil/..//evil.example/", "javascript:alert(1)", "/api/v1/auth/refresh", "", null])("rejects %j", (v) => {
    const out = safeNext(v);
    expect(new URL(out, "http://site.test").host).toBe("site.test");
    expect(out.startsWith("//") || out.startsWith("/api/")).toBe(false);
  });
});

describe("fact guard", () => {
  const facts = ["Worked on the dashboard and made it faster.", "React", "TypeScript", "Built reusable form components used across 12 screens."];
  it("allows a rewording of known facts", () => expect(findInventedFacts("Built the dashboard in React and TypeScript, and made it faster.", facts)).toEqual([]));
  it("catches new numbers", () => expect(findInventedFacts("Made the dashboard 40% faster.", facts)).toContain("40%"));
  it("catches new tools", () => expect(findInventedFacts("Rebuilt the dashboard with Kubernetes.", facts)).toContain("Kubernetes"));
  it("catches new claims", () => expect(findInventedFacts("Led the dashboard work.", facts)).toContain("led"));
  it("checks copied values", () => {
    expect(appearsIn("Built reusable form", facts.join(" "))).toBe(true);
    expect(appearsIn("Google", facts.join(" "))).toBe(false);
  });
});

describe("interview engine", () => {
  const t0 = new Date("2026-01-01T10:00:00Z");
  const base = { rounds: [...PLANS.full.rounds], startedAt: t0, durationMin: 30, pausedAt: null, pausedMs: 0 };
  const long = "First I measured the page because it felt slow, then I split the bundle so that the chart loaded later, and as a result the table appeared at once. After that I added a check so it would stay fast.";
  const turn = (round: Turn["round"], answer?: string, followUp = false): Turn => ({ id: round + followUp, round, followUp, question: "q", answer, askedAt: t0 });
  const at = (min: number) => new Date(t0.getTime() + min * 60_000);

  it("walks all six rounds and then finishes", () => {
    const turns: Turn[] = [];
    const seen: string[] = [];
    for (let i = 0; i < 20; i++) {
      const step = nextStep({ ...base, turns }, at(i));
      if (step.kind === "finish") {
        expect(step.reason).toBe("completed");
        break;
      }
      seen.push(step.round);
      turns.push(turn(step.round, long));
    }
    expect(seen).toEqual(PLANS.full.rounds);
  });
  it("asks one follow-up after a vague answer, and only one", () => {
    const first = nextStep({ ...base, turns: [turn("technical", "It depends.")] }, at(5));
    expect(first).toMatchObject({ kind: "ask", round: "technical", followUp: true });
    const second = nextStep({ ...base, turns: [turn("technical", "It depends."), turn("technical", "Not sure.", true)] }, at(6));
    expect(second).toMatchObject({ kind: "ask", round: "problem", followUp: false });
  });
  it("jumps to the final round when time is short, and stops at zero", () => {
    expect(nextStep({ ...base, turns: [turn("resume", long)] }, at(28.5))).toMatchObject({ kind: "ask", round: "final" });
    expect(nextStep({ ...base, turns: [turn("resume", long)] }, at(31))).toEqual({ kind: "finish", reason: "time_up" });
  });
  it("does not count paused time", () => {
    expect(remainingMs({ ...base, turns: [], pausedMs: 5 * 60_000 }, at(20))).toBe(15 * 60_000);
    expect(remainingMs({ ...base, turns: [], pausedAt: at(10) }, at(25))).toBe(20 * 60_000);
  });
  it("tells vague answers from concrete ones", () => {
    expect(isVague("I just did my work.")).toBe(true);
    expect(isVague(long)).toBe(false);
  });
  it("judges a follow-up with its main question", () => {
    const g = groupAnswers([turn("technical", "a"), turn("technical", "b", true), turn("problem", "c"), turn("final")]);
    expect(g).toHaveLength(2);
    expect(g[0]?.answer).toContain("b");
  });
  it("counts filler words", () => expect(metrics([turn("final", "Basically I basically did it, actually.")])).toMatchObject({ fillers: 3, topFiller: "basically", topFillerCount: 2, wpm: null }));
});

describe("resume", () => {
  const text = `Priya Kumar
Coimbatore · priya.k@email.com · +91 98765 43210
Summary
Frontend developer with 2 years building data-heavy web apps.
Experience
Frontend Developer · Brightcart 2023 – Present
• Worked on the dashboard and made it faster.
• Built reusable form components used across 12 screens.
Projects
Expense tracker — personal finance app in React.
Skills
React, TypeScript, CSS, Jest, REST APIs
Education
B.E. Computer Science · PSG College of Technology · 2023`;
  it("reads a normal layout", () => {
    const c = parseByHeadings(text);
    expect(c).toMatchObject({ name: "Priya Kumar", location: "Coimbatore", email: "priya.k@email.com", skills: ["React", "TypeScript", "CSS", "Jest", "REST APIs"] });
    expect(c.experience[0]).toMatchObject({ title: "Frontend Developer", org: "Brightcart", dates: "2023 – Present" });
    expect(c.experience[0]?.bullets).toHaveLength(2);
    expect(c.projects[0]).toMatchObject({ name: "Expense tracker" });
  });
  it("drops fields that are not in the document", () => {
    const c: ResumeContent = { ...parseByHeadings(text), skills: ["React", "Kubernetes"], summary: "Award-winning engineer" };
    expect(keepOnlyCopied(c, text)).toMatchObject({ skills: ["React"], summary: "" });
  });
  it("scores within range and rewards a better line", () => {
    const c = parseByHeadings(text);
    const before = scoreSections(c);
    const better = structuredClone(c);
    better.experience[0]!.bullets[0] = "Rebuilt the analytics dashboard's data layer with React Query, removing duplicate API calls.";
    expect(scoreSections(better).experience).toBeGreaterThan(before.experience);
    for (const v of [...Object.values(before), overallScore(before)]) expect(v >= 0 && v <= 100).toBe(true);
    expect(overallScore(scoreSections({ name: "", location: "", email: "", phone: "", summary: "", experience: [], projects: [], skills: [], education: [] }))).toBe(0);
  });
  it("refuses files that are not what they claim, or that carry scripts", () => {
    expect(() => checkFile(Buffer.from("hello"), "pdf")).toThrow();
    expect(() => checkFile(Buffer.from("%PDF-1.7\n/OpenAction << /JavaScript (x) >>"), "pdf")).toThrow();
    expect(() => checkFile(Buffer.from("%PDF-1.7\nplain"), "pdf")).not.toThrow();
    expect(() => checkFile(Buffer.from("PK\u0003\u0004 not a zip"), "docx")).toThrow();
  });
});

describe("requests", () => {
  it("reads emails and Indian mobile numbers", () => {
    expect(parseIdentifier(" A@Example.com ")).toEqual({ channel: "email", value: "a@example.com" });
    expect(parseIdentifier("098765 43210")).toEqual({ channel: "sms", value: "+919876543210" });
    expect(parseIdentifier("12345")).toBeNull();
  });
  it("only accepts CSRF tokens it signed", () => {
    const t = newCsrfToken();
    expect(isValidCsrfToken(t)).toBe(true);
    expect(isValidCsrfToken(`x${t}`)).toBe(false);
    expect(isValidCsrfToken(undefined)).toBe(false);
  });
  it("ignores addresses the client adds to X-Forwarded-For", () => expect(clientIp(new Headers({ "x-forwarded-for": "1.1.1.1, 9.9.9.9" }))).toBe("9.9.9.9"));
  it("adds a month without skipping February", () => expect(addMonth(new Date("2026-01-31T00:00:00Z")).toISOString()).toBe("2026-02-28T00:00:00.000Z"));
});

describe("Cashfree signature", () => {
  const body = '{"type":"PAYMENT_SUCCESS_WEBHOOK","amount":100.00}';
  const now = 1_800_000_000_000;
  const sign = (ts: string, b = body) => createHmac("sha256", "test-secret-value").update(ts + b).digest("base64");
  it("accepts a fresh, correct signature", () => expect(verifyWebhook(body, String(now), sign(String(now)), now)).toBe(true));
  it("rejects a changed body, a wrong signature and an old event", () => {
    expect(verifyWebhook(body.replace("100.00", "1.00"), String(now), sign(String(now)), now)).toBe(false);
    expect(verifyWebhook(body, String(now), "nope", now)).toBe(false);
    const old = String(now - 6 * 60_000);
    expect(verifyWebhook(body, old, sign(old), now)).toBe(false);
    expect(verifyWebhook(body, null, null, now)).toBe(false);
  });
});
