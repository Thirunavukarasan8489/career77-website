import { getReport } from "@/server/interview/reports";
import { route } from "@/server/shared/route";

export const GET = route({ auth: "required" }, ({ session, params }) => getReport(session.userId, params.id ?? ""));
