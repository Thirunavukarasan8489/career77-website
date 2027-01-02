import { controlSchema } from "@/modules/interview/interview.schema";
import { controlInterview } from "@/modules/interview/interview.controller";
import { apiRoute } from "@/middleware/api-route";

export const POST = apiRoute({ auth: "required", allowOnHold: true, body: controlSchema }, ({ session, params, body }) => controlInterview(session.candidateId, params.id ?? "", body.action));
