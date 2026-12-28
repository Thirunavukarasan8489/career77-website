import { suggestionSchema } from "@/server/resume/schemas";
import { decideSuggestion } from "@/server/resume/service";
import { route } from "@/server/shared/route";

/** Here `id` is a resume version. */
export const POST = route({ auth: "required", body: suggestionSchema }, ({ session, params, body }) =>
  decideSuggestion(session.userId, params.id ?? "", params.sid ?? "", body),
);
