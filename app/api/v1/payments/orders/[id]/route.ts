import { getPayment } from "@/modules/payment/payment.controller";
import { apiRoute } from "@/middleware/api-route";

/** Polled by the return page. It only reports what the verified webhook has already recorded. */
export const GET = apiRoute({ auth: "required" }, ({ session, params }) => getPayment(session.candidateId, params.id ?? ""));
