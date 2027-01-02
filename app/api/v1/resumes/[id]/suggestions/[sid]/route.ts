import { suggestionSchema } from "@/modules/resume/resume.schema";
import { decideSuggestion } from "@/modules/resume/resume.controller";
import { apiRoute } from "@/middleware/api-route";

/** Here `id` is a resume version. */
export const POST = apiRoute({ auth: "required", body: suggestionSchema }, ({ session, params, body }) =>
  decideSuggestion(session.candidateId, params.id ?? "", params.sid ?? "", body),
);
