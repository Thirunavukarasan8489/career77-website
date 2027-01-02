import { getPayment } from "@/modules/payment/payment.controller";
import { route } from "@/middleware/request-wrapper";

/** Polled by the return page. It only reports what the verified webhook has already recorded. */
export const GET = route({ auth: "required" }, ({ session, params }) => getPayment(session.candidateId, params.id ?? ""));
