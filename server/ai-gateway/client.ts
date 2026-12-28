import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import type { z } from "zod";
import { env, isProduction } from "@/lib/env";
import { logger } from "@/server/shared/logger";
import { aiConfigured, modelFor, supportsFallback, type Tier } from "./models";

/** The only module that calls Claude. */
let client: Anthropic | undefined;
const anthropic = () => (client ??= new Anthropic({ apiKey: env.ANTHROPIC_API_KEY, timeout: 90_000, maxRetries: 2 }));

export class AiError extends Error {
  constructor(public readonly reason: "refusal" | "cut_off" | "invalid" | "api") {
    super(`ai_${reason}`);
    this.name = "AiError";
  }
}

type Usage = { input_tokens: number; output_tokens: number; cache_read_input_tokens?: number | null };

/** Tokens, time and result only. Prompt text and resume content never reach the log. */
function record(task: string, version: string, model: string, started: number, usage: Usage | undefined, result: string) {
  logger.info({ task, version, model, ms: Date.now() - started, in: usage?.input_tokens, out: usage?.output_tokens, cached: usage?.cache_read_input_tokens, result }, "ai call");
}

export type Prompt = { task: string; version: string; system: string };

/** Candidate text always travels as JSON data inside a user message, never inside the instructions. */
export function asData(data: unknown): string {
  return `<candidate_data>\n${JSON.stringify(data).replace(/</g, "\\u003c")}\n</candidate_data>`;
}

export async function runJson<S extends z.ZodType>(o: {
  prompt: Prompt;
  tier: Tier;
  data: unknown;
  schema: S;
  effort?: "low" | "medium" | "high";
  /** Built-in rules used when no API key is set. Development only. */
  sample: () => z.infer<S>;
}): Promise<{ output: z.infer<S>; source: "ai" | "sample" }> {
  if (!aiConfigured()) {
    if (isProduction) throw new AiError("api");
    return { output: o.schema.parse(o.sample()) as z.infer<S>, source: "sample" };
  }
  const model = modelFor(o.tier);
  const started = Date.now();
  try {
    const res = await anthropic().beta.messages.parse({
      model,
      max_tokens: 16_000,
      system: o.prompt.system,
      messages: [{ role: "user", content: asData(o.data) }],
      output_config: { effort: o.effort ?? "medium", format: zodOutputFormat(o.schema) },
      ...(supportsFallback(model) ? { betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" as const } : {}),
    });
    record(o.prompt.task, o.prompt.version, res.model, started, res.usage, res.stop_reason ?? "unknown");
    if (res.stop_reason === "refusal") throw new AiError("refusal");
    if (res.stop_reason === "max_tokens") throw new AiError("cut_off");
    if (res.stop_reason !== "end_turn" || !res.parsed_output) throw new AiError("invalid");
    return { output: res.parsed_output as z.infer<S>, source: "ai" };
  } catch (err) {
    if (err instanceof AiError) throw err;
    record(o.prompt.task, o.prompt.version, model, started, undefined, err instanceof Anthropic.APIError ? `api_${err.status ?? "network"}` : "invalid");
    throw new AiError(err instanceof Anthropic.APIError ? "api" : "invalid");
  }
}

/** Streams a short piece of plain text. The caller supplies its own fallback if this throws. */
export async function* streamText(o: { prompt: Prompt; tier: Tier; data: unknown; signal?: AbortSignal }): AsyncGenerator<string> {
  if (!aiConfigured()) throw new AiError("api");
  const model = modelFor(o.tier);
  const started = Date.now();
  const stream = anthropic().messages.stream(
    { model, max_tokens: 4000, system: o.prompt.system, messages: [{ role: "user", content: asData(o.data) }], output_config: { effort: "low" } },
    { signal: o.signal, timeout: 20_000, maxRetries: 1 },
  );
  try {
    for await (const e of stream) if (e.type === "content_block_delta" && e.delta.type === "text_delta") yield e.delta.text;
    const final = await stream.finalMessage();
    record(o.prompt.task, o.prompt.version, final.model, started, final.usage, final.stop_reason ?? "unknown");
    if (final.stop_reason !== "end_turn") throw new AiError(final.stop_reason === "refusal" ? "refusal" : "cut_off");
  } catch (err) {
    if (err instanceof AiError) throw err;
    record(o.prompt.task, o.prompt.version, model, started, undefined, "failed");
    throw new AiError("api");
  }
}
