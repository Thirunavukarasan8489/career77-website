import { describe, expect, it } from "vitest";
import { checkResumeFile, readResumeText } from "@/modules/resume/resume-file";
import { makeDocx, makePdfBomb } from "@/tests/sample-files";

const LINES = ["Priya Kumar", "Frontend developer with 2 years building data-heavy web apps.", "Skills", "React, TypeScript, CSS, Jest, REST APIs"];
const problem = (p: Promise<unknown>) => p.then(() => "opened", (e: { publicMessage?: string }) => e.publicMessage ?? String(e));

describe("resume files", () => {
  it("reads a normal DOCX", async () => {
    const file = makeDocx(LINES);
    expect(() => checkResumeFile(file, "docx")).not.toThrow();
    expect(await readResumeText(file, "docx")).toContain("React, TypeScript");
  }, 30_000);

  it("refuses a DOCX that is larger than it says", () => {
    const bomb = makeDocx(LINES, [{ name: "word/styles.xml", data: Buffer.alloc(80 * 1024 * 1024), claims: 1000 }]);
    expect(bomb.length).toBeLessThan(200_000);
    expect(() => checkResumeFile(bomb, "docx")).toThrow();
  });
  it("refuses a DOCX that says it is too large", () => {
    expect(() => checkResumeFile(makeDocx(LINES, [{ name: "word/styles.xml", data: Buffer.alloc(10), claims: 70 * 1024 * 1024 }]), "docx")).toThrow();
  });
  it("refuses a DOCX with something between its directory and its end, which other readers would see differently", () => {
    const file = makeDocx(LINES);
    const end = file.length - 22;
    expect(() => checkResumeFile(Buffer.concat([file.subarray(0, end), Buffer.alloc(8), file.subarray(end)]), "docx")).toThrow();
  });

  it("stops a PDF that unpacks to far more than its size, and keeps working", async () => {
    const bomb = makePdfBomb(300);
    expect(bomb.length).toBeLessThan(50_000);
    expect(() => checkResumeFile(bomb, "pdf")).not.toThrow();
    expect(await problem(readResumeText(bomb, "pdf"))).toMatch(/too large to open/);
    expect(await readResumeText(makeDocx(LINES), "docx")).toContain("Priya Kumar");
  }, 60_000);

  it("stops a file that takes too long", async () => {
    expect(await problem(readResumeText(makeDocx(Array.from({ length: 20_000 }, () => "line")), "docx", 1))).toMatch(/took too long/);
  }, 30_000);
});
