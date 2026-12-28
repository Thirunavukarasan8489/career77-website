import { endInterview } from "@/server/interview/service";
import { route } from "@/server/shared/route";

export const POST = route({ auth: "required" }, ({ session, params }) => endInterview(session.userId, params.id ?? ""));
