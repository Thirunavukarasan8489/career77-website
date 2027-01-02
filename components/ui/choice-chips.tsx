import { cn } from "@/lib/class-names";
import { Notice } from "./notice";

export function ChoiceChips({ name, legend, options, value, onChange, error }: { name: string; legend: string; options: readonly { value: string; label: string; disabled?: boolean }[]; value: string; onChange: (v: string) => void; error?: string }) {
  return (
    <fieldset>
      <legend className="mb-2 text-[14px] font-semibold leading-5 text-text-soft">{legend}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map((o) => (
          <label
            key={o.value}
            className={cn(
              "flex min-h-11 items-center rounded-chip border-[1.5px] px-4 text-[15px] font-semibold has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-primary",
              o.disabled ? "cursor-not-allowed border-dashed border-outline text-text-var" : "cursor-pointer",
              !o.disabled && (value === o.value ? "border-teal bg-teal text-on-teal" : "border-outline text-text-soft hover:border-primary"),
            )}
          >
            <input type="radio" name={name} value={o.value} checked={value === o.value} disabled={o.disabled} onChange={() => onChange(o.value)} className="sr-only" />
            {o.label}
          </label>
        ))}
      </div>
      {error && <Notice kind="error" className="mt-2 text-[14px]">{error}</Notice>}
    </fieldset>
  );
}
