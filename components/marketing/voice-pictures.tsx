import { MicIcon } from "@/components/ui/icons";
import { cn } from "@/lib/class-names";

/** Decorative microphone orb used on the Home hero card. */
export function MicrophonePicture() {
  return (
    <div aria-hidden="true" className="grid size-[132px] place-items-center rounded-full bg-panel text-on-panel sm:shadow-[0_0_0_22px_rgb(15_82_87/0.2)] dark:sm:shadow-[0_0_0_22px_rgb(111_201_196/0.2)]">
      <MicIcon size={44} strokeWidth={1.6} />
    </div>
  );
}

export function CaptionBadge({ className }: { className?: string }) {
  return (
    <span className={cn("inline-block rounded-[5px] bg-panel px-1.5 py-0.5 text-[11px] font-extrabold leading-[14px] text-on-panel", className)}>
      <span aria-hidden="true">CC</span>
      <span className="sr-only">Caption</span>
    </span>
  );
}
