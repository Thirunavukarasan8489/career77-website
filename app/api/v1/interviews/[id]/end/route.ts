import { endInterview } from "@/modules/interview/interview.controller";
import { apiRoute } from "@/middleware/api-route";

export const POST = apiRoute({ auth: "required", allowOnHold: true }, ({ session, params }) => endInterview(session.candidateId, params.id ?? ""));
