import { toProfile, updateProfile } from "@/modules/candidate/candidate.controller";
import { profileSchema } from "@/modules/candidate/candidate.schema";
import { getBalance } from "@/modules/credit/credit.controller";
import { route } from "@/middleware/request-wrapper";

export const GET = route({ auth: "required" }, async ({ session }) => ({ ...toProfile(session.candidate), credits: await getBalance(session.candidateId) }));

export const PATCH = route({ auth: "required", body: profileSchema }, ({ session, body }) => updateProfile(session.candidate, body));
