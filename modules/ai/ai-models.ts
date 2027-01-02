import "server-only";
import { env } from "@/config/env";

/** Model IDs live in the environment (AI_MODEL_FAST, AI_MODEL_ANALYSIS), so changing one needs no code change. */
export type Tier = "fast" | "analysis";
export const modelFor = (tier: Tier) => (tier === "fast" ? env.AI_MODEL_FAST : env.AI_MODEL_ANALYSIS);

/** Haiku has no server-side refusal fallback. */
export const supportsFallback = (model: string) => !model.includes("haiku");
export const aiConfigured = () => Boolean(env.ANTHROPIC_API_KEY);
