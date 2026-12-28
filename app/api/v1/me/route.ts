import { toProfile } from "@/server/candidate/service";
import { getBalance } from "@/server/credits/service";
import { route } from "@/server/shared/route";

export const GET = route({ auth: "required" }, async ({ session }) => ({ ...toProfile(session.user), credits: await getBalance(session.userId) }));
