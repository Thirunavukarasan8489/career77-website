import { NextResponse } from "next/server";
import { deleteAccount } from "@/modules/candidate/candidate.controller";
import { deleteSchema } from "@/modules/candidate/candidate.schema";
import { clearAuthCookies } from "@/modules/auth/session";
import { route } from "@/middleware/request-wrapper";

export const POST = route({ auth: "required", body: deleteSchema, limit: { key: "delete", max: 5, windowSec: 3600, by: "candidate" } }, async ({ session }) => {
  await deleteAccount(session.candidateId);
  const res = NextResponse.json({ data: null });
  clearAuthCookies(res);
  return res;
});
