import "server-only";

/** An expected failure with a message that is safe to show to the candidate. */
export class AppError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    public readonly publicMessage: string,
    public readonly retryAfterSec?: number,
  ) {
    super(code);
    this.name = "AppError";
  }
}

export const notFound = () => new AppError(404, "NOT_FOUND", "We couldn't find that.");
