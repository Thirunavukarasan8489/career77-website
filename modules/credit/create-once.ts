import "server-only";
import { Types, type ClientSession } from "mongoose";
import { withTransaction } from "@/config/database";
import type { Id } from "@/utils/define-model";
import { IdempotencyKey } from "./idempotency-key.model";

/**
 * Creates one record for each key of a candidate, in a transaction. Pressing a button twice, or sending the request again
 * after a lost answer, gives the ID of the first record. When `create` fails, the key stays free.
 */
export async function createOnce(candidateId: string, key: string, create: (id: Id, session: ClientSession) => Promise<void>): Promise<string> {
  return withTransaction(async (session) => {
    const earlier = await IdempotencyKey.findOne({ key, candidateId }).session(session).lean();
    if (earlier) return earlier.recordId;
    const id = new Types.ObjectId();
    // First, so that the same request at the same moment waits here.
    await IdempotencyKey.create([{ key, candidateId, recordId: String(id) }], { session });
    await create(id, session);
    return String(id);
  });
}
