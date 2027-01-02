import { getInterview } from "@/modules/interview/interview.controller";
import { route } from "@/middleware/request-wrapper";

export const GET = route({ auth: "required" }, ({ session, params }) => getInterview(session.userId, params.id ?? ""));
