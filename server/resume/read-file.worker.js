import { parentPort, workerData } from "node:worker_threads";

/**
 * Opens one resume file in a thread of its own. The file comes from a stranger, so this thread gets no settings
 * and no secrets, and file.ts stops it when it takes too long or too much memory. It is plain JavaScript
 * because Node starts it directly, in the web app, in the worker and in the tests.
 */
const MAX_PAGES = 12;
const MAX_ANSWER = 1_000_000;

async function readPdf(data, { getDocumentProxy }) {
  const pdf = await getDocumentProxy(data);
  if (pdf.numPages > MAX_PAGES) return { problem: "pages" };
  const pages = [];
  for (let i = 1; i <= pdf.numPages; i++) {
    const content = await (await pdf.getPage(i)).getTextContent();
    let page = "";
    let lastY = null;
    for (const item of content.items) {
      if (!("str" in item)) continue;
      const y = item.transform[5] ?? 0;
      if (lastY !== null && Math.abs(y - lastY) > 2 && !page.endsWith("\n")) page += "\n";
      page += item.str + (item.hasEOL ? "\n" : "");
      lastY = y;
    }
    pages.push(page);
  }
  return { text: pages.join("\n") };
}

async function read({ kind, data }) {
  // Loaded outside the try block: a problem on our side must not be reported as a bad file.
  const reader = kind === "pdf" ? await import("unpdf") : (await import("mammoth")).default;
  parentPort.postMessage("ready"); // the time limit for the file starts here
  try {
    const found = kind === "pdf" ? await readPdf(data, reader) : { text: (await reader.extractRawText({ buffer: Buffer.from(data) })).value };
    if (found.text === undefined) return found;
    const text = found.text.replace(/\r/g, "").replace(/[ \t]+/g, " ").replace(/\n{3,}/g, "\n\n").trim();
    return { text: text.slice(0, MAX_ANSWER) };
  } catch {
    return { problem: "unreadable" };
  }
}

void (async () => parentPort.postMessage(await read(workerData)))();
