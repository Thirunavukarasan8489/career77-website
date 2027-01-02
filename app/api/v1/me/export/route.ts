import { exportData } from "@/modules/candidate/candidate.controller";
import { apiRoute } from "@/middleware/api-route";

export const GET = apiRoute({ auth: "required", limit: { key: "export", max: 5, windowSec: 3600, by: "candidate" } }, async ({ session }) =>
  new Response(JSON.stringify(await exportData(session.candidateId), null, 2), {
    headers: { "content-type": "application/json; charset=utf-8", "content-disposition": 'attachment; filename="career77-my-data.json"' },
  }),
);
