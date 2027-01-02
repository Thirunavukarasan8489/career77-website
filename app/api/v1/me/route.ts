import { toProfile, updateProfile } from "@/modules/candidate/candidate.controller";
import { profileSchema } from "@/modules/candidate/candidate.schema";
import { getCreditBalance } from "@/modules/credit/credit.controller";
import { apiRoute } from "@/middleware/api-route";

export const GET = apiRoute({ auth: "required" }, async ({ session }) => ({ ...toProfile(session.candidate), credits: (await getCreditBalance(session.candidateId)).available }));

export const PATCH = apiRoute({ auth: "required", body: profileSchema }, ({ session, body }) => updateProfile(session.candidate, body));
