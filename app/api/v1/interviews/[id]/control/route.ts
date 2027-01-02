import { controlSchema } from "@/modules/interview/interview.schema";
import { controlInterview } from "@/modules/interview/interview.controller";
import { route } from "@/middleware/request-wrapper";

export const POST = route({ auth: "required", allowOnHold: true, body: controlSchema }, ({ session, params, body }) => controlInterview(session.candidateId, params.id ?? "", body.action));
