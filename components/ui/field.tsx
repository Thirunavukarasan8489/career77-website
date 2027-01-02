import type { InputHTMLAttributes, ReactNode, TextareaHTMLAttributes } from "react";
import { cn } from "@/lib/class-names";
import { Notice } from "@/components/ui/notice";

const inputClass =
  "block w-full rounded-input border-[1.5px] border-outline bg-surface px-[18px] text-[16px] text-text placeholder:text-text-var aria-[invalid=true]:border-error";

function Wrap({ id, label, hint, error, children, className }: { id: string; label: string; hint?: ReactNode; error?: string; children: ReactNode; className?: string }) {
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-2 block text-[14px] font-semibold leading-5 text-text-soft">
        {label}
      </label>
      {children}
      {hint && <p id={`${id}-hint`} className="mt-2 text-[13px] leading-5 text-text-var">{hint}</p>}
      {error && <Notice kind="error" id={`${id}-error`} className="mt-2 text-[14px]">{error}</Notice>}
    </div>
  );
}

function describedBy(id: string, hint?: ReactNode, error?: string): string | undefined {
  return cn(hint ? `${id}-hint` : null, error ? `${id}-error` : null) || undefined;
}

type Common = { id: string; label: string; hint?: ReactNode; error?: string; wrapClass?: string };

export function TextField({ id, label, hint, error, wrapClass, className, ...rest }: Common & InputHTMLAttributes<HTMLInputElement>) {
  return (
    <Wrap id={id} label={label} hint={hint} error={error} className={wrapClass}>
      <input id={id} className={cn(inputClass, "h-14", className)} aria-invalid={!!error} aria-describedby={describedBy(id, hint, error)} {...rest} />
    </Wrap>
  );
}

export function TextArea({ id, label, hint, error, wrapClass, className, ...rest }: Common & TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <Wrap id={id} label={label} hint={hint} error={error} className={wrapClass}>
      <textarea id={id} className={cn(inputClass, "py-3.5 leading-6", className)} aria-invalid={!!error} aria-describedby={describedBy(id, hint, error)} {...rest} />
    </Wrap>
  );
}

/** A switch built on a real checkbox, so it works with forms, keyboards and screen readers. */
export function Toggle({ id, label, hint, ...rest }: { id: string; label: string; hint: string } & Omit<InputHTMLAttributes<HTMLInputElement>, "type">) {
  return (
    <label htmlFor={id} className="flex min-h-11 cursor-pointer items-start gap-3.5">
      <span className="relative mt-0.5 inline-flex shrink-0">
        <input id={id} type="checkbox" role="switch" aria-describedby={`${id}-hint`} className="peer sr-only" {...rest} />
        <span aria-hidden="true" className="h-7 w-12 rounded-chip bg-outline transition-colors peer-checked:bg-panel peer-focus-visible:outline-3 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-teal dark:peer-checked:bg-primary" />
        <span aria-hidden="true" className="absolute left-[3px] top-[3px] size-[22px] rounded-full bg-paper shadow-card transition-transform peer-checked:translate-x-5" />
      </span>
      <span>
        <span className="block text-[16px] font-semibold leading-6 text-text">{label}</span>
        <span id={`${id}-hint`} className="block text-[13px] leading-[18px] text-text-var">{hint}</span>
      </span>
    </label>
  );
}
