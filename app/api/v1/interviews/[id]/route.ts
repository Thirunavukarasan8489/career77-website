import { getInterview } from "@/modules/interview/interview.controller";
import { route } from "@/middleware/request-wrapper";

export const GET = route({ auth: "required", allowOnHold: true }, ({ session, params }) => getInterview(session.candidateId, params.id ?? ""));
