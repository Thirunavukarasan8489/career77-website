import "server-only";
import type { ClientSession } from "mongoose";
import { env } from "@/config/env";
import { FREE_PLAN_KEY } from "@/modules/subscription/subscription.types";
import { SubscriptionPlan } from "@/modules/subscription/subscription-plan.model";
import type { Id } from "@/utils/define-model";
import { hmac } from "@/utils/ids";
import { giveCredits } from "./credit-ledger";
import { SignUpCredit } from "./sign-up-credit.model";

const KEPT_MONTHS = 12;

/** `p.r.i.y.a+1@gmail.com` and `priya@gmail.com` are the same inbox. Other providers ignore only the part after the plus. */
export function getInboxAddress(email: string): string {
  const [name = "", domain = ""] = email.trim().toLowerCase().split("@");
  const inbox = name.split("+")[0] ?? "";
  const isGmail = domain === "gmail.com" || domain === "googlemail.com";
  return isGmail ? `${inbox.replaceAll(".", "")}@gmail.com` : `${inbox}@${domain}`;
}

/** Gives the credits of the Free plan to a new account, once for each person. Runs in the transaction that creates the account. */
export async function giveSignUpCredits(candidate: { _id: Id; email: string }, session: ClientSession): Promise<void> {
  const plan = await SubscriptionPlan.findOne({ key: FREE_PLAN_KEY, status: "active" }).select("creditsOnSignUp").session(session).lean();
  if (!plan?.creditsOnSignUp) return;

  const _id = hmac(env.OTP_PEPPER, `sign-up-credits:${getInboxAddress(candidate.email)}`);
  if (await SignUpCredit.exists({ _id }).session(session)) return;
  await SignUpCredit.create([{ _id, candidateId: candidate._id }], { session });
  await giveCredits(
    { candidateId: candidate._id, credits: plan.creditsOnSignUp, source: "sign_up", description: "Free credits for signing up", idempotencyKey: `sign_up_${String(candidate._id)}` },
    session,
  );
}

/** For a deleted account. The row stays for some months without a link to it, or free credits could be taken again and again. */
export async function forgetSignUpCredits(candidateId: string, session: ClientSession): Promise<void> {
  const deleteAt = new Date();
  deleteAt.setUTCMonth(deleteAt.getUTCMonth() + KEPT_MONTHS);
  await SignUpCredit.updateOne({ candidateId }, { $set: { deleteAt }, $unset: { candidateId: 1 } }, { session });
}
