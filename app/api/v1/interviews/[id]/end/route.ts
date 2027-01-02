import { endInterview } from "@/modules/interview/interview.controller";
import { route } from "@/middleware/request-wrapper";

export const POST = route({ auth: "required", allowOnHold: true }, ({ session, params }) => endInterview(session.candidateId, params.id ?? ""));
