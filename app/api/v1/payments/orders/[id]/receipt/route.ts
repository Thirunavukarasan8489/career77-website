import { NextResponse } from "next/server";
import { getReceiptUrl } from "@/modules/payment/payment.controller";
import { siteUrl } from "@/modules/auth/session";
import { apiRoute } from "@/middleware/api-route";

export const GET = apiRoute({ auth: "required" }, async ({ session, params }) => NextResponse.redirect(siteUrl(await getReceiptUrl(session.candidateId, params.id ?? "")), 303));
