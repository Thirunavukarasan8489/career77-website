import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

/** A tiny stand-in for S3 that answers lists in pages of two, like S3 does in pages of 1000. */
const files = new Set<string>();
let connections = 0;
let server: Server;

beforeAll(async () => {
  server = createServer((req, res) => {
    const url = new URL(req.url ?? "", "http://s3");
    let body = "";
    req.on("data", (d: Buffer) => (body += d.toString())).on("end", () => {
      const key = decodeURIComponent(url.pathname.split("/").slice(2).join("/"));
      res.setHeader("content-type", "application/xml");
      if (req.method === "GET" && url.searchParams.get("list-type") === "2") {
        const found = [...files].filter((f) => f.startsWith(url.searchParams.get("prefix") ?? "")).sort().filter((f) => f > (url.searchParams.get("continuation-token") ?? ""));
        const page = found.slice(0, 2);
        const more = found.length > 2;
        return res.end(`<ListBucketResult><IsTruncated>${more}</IsTruncated>${more ? `<NextContinuationToken>${page[1]}</NextContinuationToken>` : ""}${page.map((k) => `<Contents><Key>${k}</Key></Contents>`).join("")}</ListBucketResult>`);
      }
      if (req.method === "POST" && url.searchParams.has("delete")) {
        for (const [, k] of body.matchAll(/<Key>(.*?)<\/Key>/g)) if (k) files.delete(k);
        return res.end("<DeleteResult></DeleteResult>");
      }
      if (req.method === "DELETE") files.delete(key);
      if (req.method === "HEAD") res.setHeader("content-length", "5");
      res.end();
    });
  }).on("connection", () => void connections++);
  await new Promise<void>((done) => void server.listen(0, "127.0.0.1", done));
  vi.stubEnv("S3_RESUME_BUCKET", "resumes-test");
  vi.stubEnv("S3_ENDPOINT", `http://127.0.0.1:${(server.address() as AddressInfo).port}`);
  vi.stubEnv("AWS_ACCESS_KEY_ID", "test");
  vi.stubEnv("AWS_SECRET_ACCESS_KEY", "test");
  vi.resetModules();
});
afterAll(() => {
  vi.unstubAllEnvs();
  server.closeAllConnections();
  server.close();
});

describe("S3", () => {
  it("uses one connection for calls that follow each other", async () => {
    const { objectSize } = await import("@/server/storage/service");
    connections = 0;
    for (let i = 0; i < 5; i++) expect(await objectSize("exports/a/1.pdf")).toBe(5);
    expect(connections).toBe(1);
  }, 30_000);

  it("deletes a whole folder, page by page, and nothing beside it", async () => {
    const { deleteFolder } = await import("@/server/storage/service");
    for (const f of ["exports/a/1.pdf", "exports/a/2.pdf", "exports/a/3.pdf", "exports/a/4.pdf", "exports/a/5.pdf", "exports/ab/1.pdf", "invoices/a/1.pdf"]) files.add(f);
    await deleteFolder("exports/a");
    expect([...files].sort()).toEqual(["exports/ab/1.pdf", "invoices/a/1.pdf"]);
  }, 30_000);

  it("refuses a folder name that would delete too much", async () => {
    const { deleteFolder } = await import("@/server/storage/service");
    for (const bad of ["", "exports", "exports/", "/", "exports/../invoices"]) await expect(deleteFolder(bad), bad).rejects.toThrow();
  });
});
