import { getInterview } from "@/server/interview/service";
import { route } from "@/server/shared/route";

export const GET = route({ auth: "required" }, ({ session, params }) => getInterview(session.userId, params.id ?? ""));
