import { suggestionSchema } from "@/modules/resume/resume.schema";
import { decideSuggestion } from "@/modules/resume/resume.controller";
import { route } from "@/middleware/request-wrapper";

/** Here `id` is a resume version. */
export const POST = route({ auth: "required", body: suggestionSchema }, ({ session, params, body }) =>
  decideSuggestion(session.candidateId, params.id ?? "", params.sid ?? "", body),
);
