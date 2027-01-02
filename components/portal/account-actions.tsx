"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { TextField } from "@/components/ui/field";
import { Notice } from "@/components/ui/notice";
import { api, errorText } from "@/lib/api-client";
import { useApiForm } from "@/lib/use-api-form";
import { deleteSchema } from "@/modules/candidate/candidate.schema";

export function LogOutButton({ variant = "ink" }: { variant?: "ink" | "outline" }) {
  const [isPending, setIsPending] = useState(false);
  return (
    <Button
      variant={variant}
      pending={isPending}
      onClick={async () => {
        setIsPending(true);
        await api("/auth/logout", { method: "POST" }).catch(() => undefined);
        window.location.assign("/");
      }}
    >
      Log out
    </Button>
  );
}

export function SignOutButtons() {
  const [error, setError] = useState("");
  const [isPending, setIsPending] = useState(false);
  return (
    <>
      <div className="flex flex-wrap gap-2">
        <LogOutButton />
        <Button
          variant="outline"
          pending={isPending}
          onClick={async () => {
            setIsPending(true);
            setError("");
            try {
              await api("/auth/logout-everywhere", { method: "POST" });
              window.location.assign("/login?tab=login");
            } catch (err) {
              setError(errorText(err));
              setIsPending(false);
            }
          }}
        >
          Sign out everywhere
        </Button>
      </div>
      {error && <Notice kind="error" className="mt-3">{error}</Notice>}
    </>
  );
}

export function DeleteAccount() {
  const [isOpen, setIsOpen] = useState(false);
  const form = useApiForm({ path: "/me/delete", schema: deleteSchema, read: (fd) => ({ confirm: String(fd.get("confirm") ?? "") }), onDone: () => window.location.assign("/") });
  if (!isOpen) return <Button variant="outline" onClick={() => setIsOpen(true)}>Delete my account</Button>;
  return (
    <form {...form.handlers} noValidate className="grid gap-4">
      <TextField id="confirm" name="confirm" label="Type DELETE to confirm" autoComplete="off" autoFocus error={form.fields.confirm?.[0] ?? form.message?.text} />
      <div className="flex flex-wrap gap-2">
        <Button type="submit" variant="danger" pending={form.isPending}>{form.isPending ? "Deleting…" : "Delete for good"}</Button>
        <Button variant="outline" onClick={() => { form.reset(); setIsOpen(false); }}>Keep my account</Button>
      </div>
    </form>
  );
}
