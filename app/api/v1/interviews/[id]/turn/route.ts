import { turnSchema } from "@/modules/interview/interview.schema";
import { answerTurn, continueInterview } from "@/modules/interview/interview.controller";
import { logger } from "@/config/logger";
import { route } from "@/middleware/request-wrapper";

/** Saves the answer, then streams the next question as server-sent events. */
export const POST = route({ auth: "required", allowOnHold: true, body: turnSchema, limit: { key: "turn", max: 20, windowSec: 60, by: "candidate" } }, async ({ session, params, body, requestId }) => {
  const { doc, step } = await answerTurn(session.candidateId, params.id ?? "", body);
  const encoder = new TextEncoder();
  let open = true;
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (event: string, data: unknown) => {
        if (open) controller.enqueue(encoder.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`));
      };
      try {
        // If the browser leaves, the question is still finished and saved, so a reload shows it.
        for await (const e of continueInterview(doc, step)) send(e.event, e.event === "state" ? e.view : { text: e.text });
      } catch (err) {
        logger.error({ err, requestId }, "interview turn failed");
        send("error", { message: "We couldn't load the next question. Your answer is saved. Try again." });
      } finally {
        if (open) controller.close();
      }
    },
    cancel() {
      open = false;
    },
  });
  return new Response(stream, { headers: { "content-type": "text/event-stream; charset=utf-8", "cache-control": "no-store, no-transform", "x-accel-buffering": "no" } });
});
