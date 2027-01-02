import { NextResponse } from "next/server";
import { receiptUrl } from "@/modules/payment/payment.controller";
import { siteUrl } from "@/modules/auth/session";
import { route } from "@/middleware/request-wrapper";

export const GET = route({ auth: "required" }, async ({ session, params }) => NextResponse.redirect(siteUrl(await receiptUrl(session.userId, params.id ?? "")), 303));
