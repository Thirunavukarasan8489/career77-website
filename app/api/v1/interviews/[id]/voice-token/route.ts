import { getInterview } from "@/server/interview/service";
import { AppError } from "@/server/shared/errors";
import { route } from "@/server/shared/route";

/**
 * Where the chosen voice provider's short-lived token will be issued (spec 4.2). No provider has been chosen,
 * so this checks ownership and then says that voice is not open.
 */
export const POST = route({ auth: "required", limit: { key: "voice", max: 10, windowSec: 60, by: "user" } }, async ({ session, params }) => {
  await getInterview(session.userId, params.id ?? "");
  throw new AppError(503, "VOICE_UNAVAILABLE", "Voice interviews aren't open yet. Continue in text.");
});
