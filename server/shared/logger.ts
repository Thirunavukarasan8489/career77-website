// import "server-only";
// import pino from "pino";

// /** JSON logs. Never pass resume text, answers, codes or tokens here; redaction is only a safety net. */
// export const logger = pino({
//   level: process.env.NODE_ENV === "test" ? "silent" : (process.env.LOG_LEVEL || "info"),
//   base: undefined,
//   redact: {
//     paths: [
//       "req.headers.cookie", "req.headers.authorization", "cookie", "authorization", "email", "phone",
//       "*.otp", "*.code", "*.token", "*.password", "*.secret", "*.email", "*.phone", "resume.*", "answer.*",
//     ],
//     censor: "[redacted]",
//   },
//   serializers: {
//     // Error messages from drivers can quote document values, so only the type, code and stack frames are kept.
//     err: (e: unknown) => {
//       if (!(e instanceof Error)) return { type: typeof e };
//       const frames = (e.stack ?? "").split("\n").filter((l) => l.trim().startsWith("at ")).slice(0, 12);
//       return { type: e.name, code: (e as { code?: unknown }).code, message: e.name.startsWith("Mongo") ? undefined : e.message.slice(0, 300), stack: frames };
//     },
//   },
// });


import "server-only";
import pino, { type LevelWithSilent } from "pino";

const LEVELS: readonly LevelWithSilent[] = ["fatal", "error", "warn", "info", "debug", "trace", "silent"];

function pickLevel(): LevelWithSilent {
  if (process.env.NODE_ENV === "test") return "silent";
  const raw = (process.env.LOG_LEVEL ?? "").trim().toLowerCase();
  return (LEVELS as readonly string[]).includes(raw) ? (raw as LevelWithSilent) : "info";
}

/** JSON logs. Never pass resume text, answers, codes or tokens here; redaction is only a safety net. */
export const logger = pino({
  level: pickLevel(),
  base: undefined,
  redact: {
    paths: [
      "req.headers.cookie", "req.headers.authorization", "headers.cookie", "headers.authorization",
      "*.otp", "*.code", "*.token", "*.accessToken", "*.refreshToken", "*.password", "*.secret",
      "*.resumeText", "*.answer", "*.transcript",
    ],
    censor: "[redacted]",
  },
});