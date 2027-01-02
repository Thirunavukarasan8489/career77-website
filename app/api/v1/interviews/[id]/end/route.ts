import { endInterview } from "@/modules/interview/interview.controller";
import { route } from "@/middleware/request-wrapper";

export const POST = route({ auth: "required" }, ({ session, params }) => endInterview(session.userId, params.id ?? ""));
