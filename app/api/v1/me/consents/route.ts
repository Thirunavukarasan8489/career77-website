import { consentSchema } from "@/modules/candidate/candidate.schema";
import { recordConsent } from "@/modules/candidate/candidate-consent";
import { apiRoute } from "@/middleware/api-route";

export const POST = apiRoute({ auth: "required", body: consentSchema }, ({ session, body }) => recordConsent(session.candidateId, body.type, body.isGranted, "settings"));
