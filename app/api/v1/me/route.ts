import { toProfile } from "@/modules/candidate/candidate.controller";
import { getBalance } from "@/modules/credit/credit.controller";
import { route } from "@/middleware/request-wrapper";

export const GET = route({ auth: "required" }, async ({ session }) => ({ ...toProfile(session.user), credits: await getBalance(session.userId) }));
