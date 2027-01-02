"use client";

import { useState, type FormEvent } from "react";
import { z } from "zod";
import { api, ApiError, errorText } from "./api-client";

type FieldErrors = Partial<Record<string, string[]>>;
type Options<T> = {
  path: string;
  method?: "POST" | "PATCH";
  /** The schema that the API uses too. */
  schema: z.ZodType;
  /** Turns the form into the body of the request. */
  read: (form: FormData) => unknown;
  onDone?: (data: T) => void;
  onError?: () => void;
  doneMessage?: string;
};

/** One way for every form: checks the fields, sends them once, and keeps what was typed when something is wrong. */
export function useApiForm<T = unknown>(o: Options<T>) {
  const [fields, setFields] = useState<FieldErrors>({});
  const [message, setMessage] = useState<{ kind: "error" | "success"; text: string } | null>(null);
  const [isPending, setIsPending] = useState(false);

  function reset() {
    setFields({});
    setMessage(null);
  }

  /** An error goes away as soon as its field is changed. */
  function onChange(e: FormEvent<HTMLFormElement>) {
    const { name } = e.target as HTMLInputElement;
    if (fields[name]) setFields((all) => ({ ...all, [name]: undefined }));
  }

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (isPending) return;
    const form = e.currentTarget;
    const showFields = (errors: FieldErrors) => {
      setFields(errors);
      const first = [...form.elements].find((el) => errors[(el as HTMLInputElement).name]?.length);
      (first as HTMLElement | undefined)?.focus();
    };
    reset();
    const body = o.read(new FormData(form));
    const check = o.schema.safeParse(body);
    if (!check.success) return showFields(z.flattenError(check.error).fieldErrors as FieldErrors);
    setIsPending(true);
    try {
      const data = await api<T>(o.path, { method: o.method ?? "POST", body });
      if (o.doneMessage) setMessage({ kind: "success", text: o.doneMessage });
      o.onDone?.(data);
      if (o.doneMessage) setIsPending(false); // without a message the next page opens, and the button stays busy until then
    } catch (err) {
      if (err instanceof ApiError) showFields(err.fields);
      setMessage({ kind: "error", text: errorText(err) });
      setIsPending(false);
      o.onError?.();
    }
  }

  return { handlers: { onSubmit, onChange }, fields, message, isPending, reset };
}
