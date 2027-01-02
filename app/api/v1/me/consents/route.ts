import { consentSchema } from "@/modules/candidate/candidate.schema";
import { recordConsent } from "@/modules/candidate/consent";
import { route } from "@/middleware/request-wrapper";

export const POST = route({ auth: "required", body: consentSchema }, ({ session, body }) => recordConsent(session.candidateId, body.type, body.isGranted, "settings"));
