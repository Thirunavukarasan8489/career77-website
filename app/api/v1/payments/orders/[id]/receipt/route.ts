import { NextResponse } from "next/server";
import { receiptUrl } from "@/server/payment/service";
import { siteUrl } from "@/server/auth/session";
import { route } from "@/server/shared/route";

export const GET = route({ auth: "required" }, async ({ session, params }) => NextResponse.redirect(siteUrl(await receiptUrl(session.userId, params.id ?? "")), 303));
