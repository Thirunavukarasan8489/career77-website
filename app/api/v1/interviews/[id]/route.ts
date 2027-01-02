import { getInterview } from "@/modules/interview/interview.controller";
import { apiRoute } from "@/middleware/api-route";

export const GET = apiRoute({ auth: "required", allowOnHold: true }, ({ session, params }) => getInterview(session.candidateId, params.id ?? ""));
