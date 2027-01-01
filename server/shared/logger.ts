import "server-only";
import pino, { type LevelWithSilent, type LoggerOptions } from "pino";

const LEVELS: readonly LevelWithSilent[] = ["fatal", "error", "warn", "info", "debug", "trace", "silent"];

function pickLevel(): LevelWithSilent {
  if (process.env.NODE_ENV === "test") return "silent";
  const raw = (process.env.LOG_LEVEL ?? "").trim().toLowerCase();
  return (LEVELS as readonly string[]).includes(raw) ? (raw as LevelWithSilent) : "info";
}

/** These errors repeat the value that was wrong, such as an email address or an answer. */
const QUOTES_VALUES = /^(Mongo|BSON|Validat|Cast|Strict|Object(Parameter|Expected)|Syntax|\$?Zod)/;

const mask = (text: string) => text.replace(/[^\s"'<>,:;()]+@[^\s"'<>,;()]+/g, "[email]").replace(/\+?\d(?:[\s-]?\d){7,}/g, "[number]").slice(0, 300);

/** Keeps what is needed to find the problem: kind, number, a safe message and the place in the code. */
export function describeError(err: unknown, depth = 0): object {
  if (!(err instanceof Error)) return { type: typeof err };
  return {
    type: err.name,
    errorCode: (err as { code?: unknown }).code, // not "code", because that name is hidden for sign-in codes
    message: QUOTES_VALUES.test(err.name) ? undefined : mask(err.message),
    stack: (err.stack ?? "").split("\n").filter((line) => /^\s+at .+:\d+:\d+\)?$/.test(line)).slice(0, 12),
    cause: err.cause && depth < 2 ? describeError(err.cause, depth + 1) : undefined,
  };
}

export const logOptions: LoggerOptions = {
  level: pickLevel(),
  base: undefined,
  redact: {
    paths: [
      "req.headers.cookie", "req.headers.authorization", "headers.cookie", "headers.authorization", "cookie", "authorization",
      "email", "phone", "to", "otp", "code", "token",
      "*.email", "*.phone", "*.to", "*.otp", "*.code", "*.token", "*.accessToken", "*.refreshToken", "*.password", "*.secret",
      "*.resumeText", "*.answer", "*.transcript",
    ],
    censor: "[redacted]",
  },
  serializers: { err: (err: unknown) => describeError(err) },
};

/** JSON logs. Never pass resume text, answers, codes or tokens here; hiding fields is only a safety net. */
export const logger = pino(logOptions);
