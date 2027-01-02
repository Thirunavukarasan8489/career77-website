import { getInterview } from "@/modules/interview/interview.controller";
import { AppError } from "@/utils/errors";
import { route } from "@/middleware/request-wrapper";

/**
 * Where the chosen voice provider's short-lived token will be issued (spec 4.2). No provider has been chosen,
 * so this checks ownership and then says that voice is not open.
 */
export const POST = route({ auth: "required", allowOnHold: true, limit: { key: "voice", max: 10, windowSec: 60, by: "candidate" } }, async ({ session, params }) => {
  await getInterview(session.candidateId, params.id ?? "");
  throw new AppError(503, "VOICE_UNAVAILABLE", "Voice interviews aren't open yet. Continue in text.");
});
