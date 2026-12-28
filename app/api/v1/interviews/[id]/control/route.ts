import { controlSchema } from "@/server/interview/schemas";
import { controlInterview } from "@/server/interview/service";
import { route } from "@/server/shared/route";

export const POST = route({ auth: "required", body: controlSchema }, ({ session, params, body }) => controlInterview(session.userId, params.id ?? "", body.action));
