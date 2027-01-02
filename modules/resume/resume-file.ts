import "server-only";
import { Worker } from "node:worker_threads";
import { inflateRawSync } from "node:zlib";

export class ResumeFileError extends Error {
  constructor(public readonly publicMessage: string) {
    super("resume_file");
    this.name = "ResumeFileError";
  }
}

const MAX_TEXT = 40_000;
const MAX_UNZIPPED = 60 * 1024 * 1024;
const TIMEOUT_MS = 20_000;
const START_MS = 60_000;
/** Memory of the thread: normal values, and the large blocks that files unpack into. Node limits only the first. */
const MAX_HEAP_MB = 256;
const MAX_BLOCKS = 200 * 1024 * 1024;

const damaged = () => new ResumeFileError("That DOCX file is damaged. Try saving it again.");
const tooLarge = () => new ResumeFileError("That document is too large to open.");

type ZipEntry = { name: string; method: number; packed: number; size: number; at: number };

/** Reads the ZIP directory: names, positions and the sizes the file claims. */
function zipEntries(buf: Buffer): ZipEntry[] {
  const end = buf.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
  if (end < 0 || end + 22 > buf.length) throw damaged();
  const count = buf.readUInt16LE(end + 10);
  let at = buf.readUInt32LE(end + 16);
  // The directory must end exactly here. Otherwise the reader that opens the file later could find another one.
  if (at + buf.readUInt32LE(end + 12) !== end) throw damaged();
  if (count > 2000) throw tooLarge();
  const out: ZipEntry[] = [];
  for (let i = 0; i < count; i++) {
    if (at + 46 > buf.length || buf.readUInt32LE(at) !== 0x02014b50) throw damaged();
    const nameLen = buf.readUInt16LE(at + 28);
    out.push({ name: buf.toString("utf8", at + 46, at + 46 + nameLen), method: buf.readUInt16LE(at + 10), packed: buf.readUInt32LE(at + 20), size: buf.readUInt32LE(at + 24), at: buf.readUInt32LE(at + 42) });
    at += 46 + nameLen + buf.readUInt16LE(at + 30) + buf.readUInt16LE(at + 32);
  }
  if (at !== end) throw damaged();
  return out;
}

/** The claimed size can be a lie, so every entry is unpacked once and stopped at the size it claims. */
function checkRealSize(buf: Buffer, { method, packed, size, at }: ZipEntry): void {
  if (at + 30 > buf.length || buf.readUInt32LE(at) !== 0x04034b50) throw damaged();
  const start = at + 30 + buf.readUInt16LE(at + 26) + buf.readUInt16LE(at + 28);
  if (start + packed > buf.length) throw damaged();
  let real = packed;
  if (method === 8) {
    try {
      real = inflateRawSync(buf.subarray(start, start + packed), { maxOutputLength: Math.max(size, 1) }).length;
    } catch {
      throw damaged();
    }
  } else if (method !== 0) throw damaged();
  if (real !== size) throw damaged();
}

/** The browser's file type is only a claim, so the content is checked before any parser opens it. */
export function checkResumeFile(buf: Buffer, kind: "pdf" | "docx"): void {
  if (kind === "pdf") {
    if (!buf.subarray(0, 1024).includes("%PDF-")) throw new ResumeFileError("That file isn't a real PDF.");
    const raw = buf.toString("latin1");
    if (/\/(?:JavaScript|JS|Launch|EmbeddedFile)\b/.test(raw)) throw new ResumeFileError("That PDF contains scripts or attachments. Export it again as a plain PDF.");
    if (/\/Encrypt\b/.test(raw)) throw new ResumeFileError("That PDF is locked. Remove the password and upload it again.");
    return;
  }
  if (!buf.subarray(0, 4).equals(Buffer.from([0x50, 0x4b, 0x03, 0x04]))) throw new ResumeFileError("That file isn't a real DOCX.");
  const entries = zipEntries(buf);
  if (!entries.some((e) => e.name === "word/document.xml")) throw new ResumeFileError("That file isn't a real DOCX.");
  if (entries.some((e) => /vbaProject|\.bin$|activeX|embeddings\//i.test(e.name))) throw new ResumeFileError("That document contains macros or embedded files. Save a plain copy and try again.");
  if (entries.reduce((total, e) => total + e.size, 0) > MAX_UNZIPPED) throw tooLarge();
  for (const e of entries) checkRealSize(buf, e);
}

type Answer = { text?: string; problem?: "pages" | "unreadable" };

/** Opens the file in a separate thread, which is stopped when it takes too long or too much memory. */
function readInThread(buf: Buffer, kind: "pdf" | "docx", timeoutMs: number): Promise<Answer> {
  return new Promise((resolve, reject) => {
    const thread = new Worker(new URL("./read-file.worker.js", import.meta.url), {
      workerData: { kind, data: new Uint8Array(buf) },
      resourceLimits: { maxOldGenerationSizeMb: MAX_HEAP_MB },
      env: { NODE_ENV: process.env.NODE_ENV },
      execArgv: [],
      // Parsers print warnings that can quote the file. They must not reach the log.
      stdout: true,
      stderr: true,
    });
    thread.stdout.resume();
    thread.stderr.resume();
    const stop = (settle: () => void) => {
      clearTimeout(timer);
      clearInterval(watch);
      void thread.terminate();
      settle();
    };
    // A slow start is our problem, so the job is tried again. Only the time for the file itself counts against the file.
    let timer = setTimeout(() => stop(() => reject(new Error("the file reader did not start in time"))), START_MS);
    const watch = setInterval(() => {
      thread.getHeapStatistics().then(
        (s) => s.external_memory > MAX_BLOCKS && stop(() => reject(tooLarge())),
        () => undefined, // the thread has just ended
      );
    }, 50);
    thread.on("message", (answer: Answer | "ready") => {
      if (answer !== "ready") return stop(() => resolve(answer));
      clearTimeout(timer);
      timer = setTimeout(() => stop(() => reject(new ResumeFileError("That file took too long to open. Try exporting it again."))), timeoutMs);
    });
    thread.once("error", (err) => stop(() => reject((err as { code?: string }).code === "ERR_WORKER_OUT_OF_MEMORY" ? tooLarge() : err)));
    thread.once("exit", () => stop(() => reject(new Error("the file reader stopped without an answer"))));
  });
}

// One file at a time in each process, so that many uploads together can't use up the memory either.
let last: Promise<unknown> = Promise.resolve();

export async function readResumeText(buf: Buffer, kind: "pdf" | "docx", timeoutMs = TIMEOUT_MS): Promise<string> {
  const turn = last.then(() => readInThread(buf, kind, timeoutMs));
  last = turn.catch(() => undefined);
  const { text, problem } = await turn;
  if (problem === "pages") throw new ResumeFileError("That PDF has more than 12 pages. Upload only your resume.");
  if (text === undefined) throw new ResumeFileError("We couldn't open that file. Try exporting it again.");
  if (text.length < 80) throw new ResumeFileError("We couldn't find text in that file. If it is a scan, upload a version with selectable text.");
  if (text.length > MAX_TEXT) throw new ResumeFileError("That document is longer than a resume. Upload a shorter version.");
  return text;
}
