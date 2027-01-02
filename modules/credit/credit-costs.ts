import "server-only";
import { connectDatabase } from "@/config/database";
import { INTERVIEW_TYPES } from "@/modules/interview/interview-rules";
import { AppError } from "@/utils/errors";
import { CreditCost } from "./credit-cost.model";

export type CreditAction = "resume_analysis" | "resume_tailoring" | "text_interview_round" | "voice_interview_round" | "performance_report";
export type InterviewCost = { perRound: number; report: number; total: number };
type InterviewType = keyof typeof INTERVIEW_TYPES;

const closed = () => new AppError(503, "COST_NOT_SET", "This tool isn't open yet. Please check back soon.");

/** Only active costs. A draft counts as missing. */
async function readCosts(): Promise<Map<string, number>> {
  await connectDatabase();
  const rows = await CreditCost.find({ status: "active" }).select("actionKey credits").lean();
  return new Map(rows.map((row) => [row.actionKey, row.credits]));
}

/** Null means that the tool isn't open. */
export async function findCreditCost(action: CreditAction): Promise<number | null> {
  return (await readCosts()).get(action) ?? null;
}

/** Refuses to start a tool without an active cost, instead of guessing one. */
export async function getCreditCost(action: CreditAction): Promise<number> {
  const cost = await findCreditCost(action);
  if (cost === null) throw closed();
  return cost;
}

/** The highest price: all planned rounds and the report. Only answered rounds are paid in the end. */
function addUpInterview(costs: Map<string, number>, type: InterviewType, mode: "text" | "voice"): InterviewCost | null {
  const perRound = costs.get(mode === "voice" ? "voice_interview_round" : "text_interview_round");
  const report = costs.get("performance_report");
  if (perRound === undefined || report === undefined) return null;
  return { perRound, report, total: perRound * INTERVIEW_TYPES[type].rounds.length + report };
}

export async function findInterviewCosts(mode: "text" | "voice"): Promise<Record<InterviewType, InterviewCost | null>> {
  const costs = await readCosts();
  return { full: addUpInterview(costs, "full", mode), hr: addUpInterview(costs, "hr", mode) };
}

export async function getInterviewCost(type: InterviewType, mode: "text" | "voice"): Promise<InterviewCost> {
  const cost = (await findInterviewCosts(mode))[type];
  if (!cost) throw closed();
  return cost;
}

export type PublicCost = { tool: string; credits: string };

/** What the pricing page shows. Tools that aren't open are left out. */
export async function listPublicCosts(): Promise<PublicCost[]> {
  const costs = await readCosts();
  const full = addUpInterview(costs, "full", "text");
  const hr = addUpInterview(costs, "hr", "text");
  const rows: [string, string | undefined][] = [
    ["Resume review", costs.get("resume_analysis")?.toString()],
    ["Resume for a role", costs.get("resume_tailoring")?.toString()],
    [`HR practice · ${INTERVIEW_TYPES.hr.rounds.length} rounds and report`, hr ? `Up to ${hr.total}` : undefined],
    [`Full text interview · ${INTERVIEW_TYPES.full.rounds.length} rounds and report`, full ? `Up to ${full.total}` : undefined],
  ];
  return rows.flatMap(([tool, credits]) => (credits === undefined ? [] : [{ tool, credits }]));
}
