import "server-only";

export const MAX_BODY_BYTES = 100 * 1024;

/**
 * Reads the body of a request and stops at the limit. The length header is only a claim and can be missing,
 * so the bytes are counted while they arrive. Returns null when there are too many.
 */
export async function readBody(req: Request, max = MAX_BODY_BYTES): Promise<string | null> {
  if (Number(req.headers.get("content-length") ?? 0) > max) return null;
  if (!req.body) return "";
  const reader = req.body.getReader();
  const parts: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) return Buffer.concat(parts).toString("utf8");
    size += value.byteLength;
    if (size > max) {
      await reader.cancel().catch(() => undefined);
      return null;
    }
    parts.push(value);
  }
}
