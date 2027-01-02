import { z } from "zod";
import { getBalance, listLedger } from "@/modules/credit/credit.controller";
import { route } from "@/middleware/request-wrapper";

export const GET = route({ auth: "required" }, async ({ req, session }) => {
  const page = z.coerce.number().int().min(1).max(500).catch(1).parse(req.nextUrl.searchParams.get("page") ?? 1);
  const [balance, ledger] = await Promise.all([getBalance(session.candidateId), listLedger(session.candidateId, page)]);
  return { balance, page, ...ledger };
});
