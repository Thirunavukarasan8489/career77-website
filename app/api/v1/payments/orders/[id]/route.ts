import { getPayment } from "@/server/payment/service";
import { route } from "@/server/shared/route";

/** Polled by the return page. It only reports what the verified webhook has already recorded. */
export const GET = route({ auth: "required" }, ({ session, params }) => getPayment(session.userId, params.id ?? ""));
