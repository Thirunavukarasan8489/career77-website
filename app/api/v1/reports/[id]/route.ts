import { getReport } from "@/modules/report/report.controller";
import { route } from "@/middleware/request-wrapper";

export const GET = route({ auth: "required" }, ({ session, params }) => getReport(session.candidateId, params.id ?? ""));
