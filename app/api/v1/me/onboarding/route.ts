import { finishOnboarding } from "@/modules/candidate/candidate.controller";
import { onboardingSchema } from "@/modules/candidate/candidate.schema";
import { route } from "@/middleware/request-wrapper";

export const POST = route({ auth: "required", body: onboardingSchema }, ({ session, body }) => finishOnboarding(session.candidate, body));
