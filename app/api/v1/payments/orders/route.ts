import { createOrderSchema } from "@/server/payment/schemas";
import { startOrder } from "@/server/payment/service";
import { route } from "@/server/shared/route";

export const POST = route({ auth: "required", body: createOrderSchema, limit: { key: "order", max: 10, windowSec: 3600, by: "user" } }, ({ session, body }) =>
  startOrder(session.user, body.planCode, body.phone),
);
