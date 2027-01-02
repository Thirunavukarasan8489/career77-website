import { finishOnboarding } from "@/modules/candidate/candidate.controller";
import { onboardingSchema } from "@/modules/candidate/candidate.schema";
import { apiRoute } from "@/middleware/api-route";

export const POST = apiRoute({ auth: "required", body: onboardingSchema }, ({ session, body }) => finishOnboarding(session.candidate, body));
