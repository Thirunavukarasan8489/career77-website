"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, type DragEvent } from "react";
import { Notice } from "@/components/ui/notice";
import { Button } from "@/components/ui/button";
import { UploadIcon } from "@/components/ui/icons";
import { api, errorText } from "@/lib/api-client";
import { cn } from "@/lib/class-names";
import { WaitForResume } from "./wait-for-resume";

const DOCX =
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
/** Some systems report no type for DOCX, so the name decides. The worker checks the real content later. */
const typeOf = (name: string) =>
  /\.pdf$/i.test(name)
    ? "application/pdf"
    : /\.docx$/i.test(name)
      ? DOCX
      : null;

export function UploadResume({
  maxMb,
  cost,
}: {
  maxMb: number;
  cost: number | null;
}) {
  const input = useRef<HTMLInputElement>(null);
  const router = useRouter();
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [over, setOver] = useState(false);
  const [waiting, setWaiting] = useState<string | null>(null);

  async function upload(file: File | undefined) {
    if (!file || busy || cost === null) return;
    setError("");
    const contentType = typeOf(file.name);
    if (!contentType) return setError("Choose a PDF or DOCX file.");
    if (file.size > maxMb * 1024 * 1024)
      return setError(`Your file is over ${maxMb} MB. Try a smaller one.`);
    if (file.size === 0) return setError("That file is empty.");
    setBusy("Uploading…");
    try {
      const { resumeId, url } = await api<{ resumeId: string; url: string }>(
        "/resumes/upload-url",
        {
          method: "POST",
          body: {
            fileName: file.name.slice(-160),
            contentType,
            size: file.size,
          },
        },
      );
      const put = await fetch(url, {
        method: "PUT",
        headers: { "content-type": contentType },
        body: file,
      }).catch(() => null);
      if (!put?.ok) throw new Error("upload");
      setBusy("Starting the review…");
      await api(`/resumes/${resumeId}`, { method: "POST" });
      setWaiting(resumeId);
      router.refresh();
    } catch (err) {
      setError(
        err instanceof Error && err.message === "upload"
          ? "The upload didn't finish. Check your connection and try again."
          : errorText(err),
      );
    } finally {
      setBusy("");
      if (input.current) input.current.value = "";
    }
  }

  if (waiting)
    return (
      <WaitForResume
        id={waiting}
        onFailed={(m) => {
          setWaiting(null);
          setError(m);
        }}
      />
    );
  return (
    <div>
      <div
        onDragOver={(e: DragEvent) => {
          e.preventDefault();
          setOver(true);
        }}
        onDragLeave={() => setOver(false)}
        onDrop={(e: DragEvent) => {
          e.preventDefault();
          setOver(false);
          void upload(e.dataTransfer.files[0]);
        }}
        className={cn(
          "rounded-hero border-2 border-dashed px-6 py-12 text-center",
          over ? "border-primary bg-muted" : "border-outline bg-card",
        )}
      >
        <UploadIcon size={36} className="mx-auto text-primary" />
        <p className="title mt-4 text-[24px]">Add your resume</p>
        <p className="mx-auto mt-2 max-w-[44ch] text-text-var">
          PDF or DOCX, up to {maxMb} MB.{" "}
          {cost === null
            ? "The review isn’t open yet. Please check back soon. "
            : `The review uses ${cost} credits. `}
          We only use what you wrote.
        </p>
        <input
          ref={input}
          type="file"
          accept={`.pdf,.docx,application/pdf,${DOCX}`}
          aria-label="Resume file"
          className="sr-only"
          tabIndex={-1}
          onChange={(e) => void upload(e.target.files?.[0])}
        />
        <Button
          size="lg"
          className="mt-6"
          pending={!!busy}
          disabled={cost === null}
          onClick={() => input.current?.click()}
        >
          {busy || "Choose a file"}
        </Button>
      </div>
      <div aria-live="polite">
        {error && (
          <Notice kind="error" className="mt-3">
            {error}
          </Notice>
        )}
      </div>
    </div>
  );
}
