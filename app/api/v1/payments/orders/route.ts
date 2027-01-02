import { createOrderSchema } from "@/modules/payment/payment.schema";
import { startOrder } from "@/modules/payment/payment.controller";
import { route } from "@/middleware/request-wrapper";

export const POST = route({ auth: "required", body: createOrderSchema, limit: { key: "order", max: 10, windowSec: 3600, by: "user" } }, ({ session, body }) =>
  startOrder(session.user, body.planCode, body.phone),
);
