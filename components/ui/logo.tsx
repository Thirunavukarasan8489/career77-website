import Link from "next/link";

export function Logo({ href = "/" }: { href?: string }) {
  return (
    <Link href={href} className="inline-flex min-h-11 items-center gap-2 rounded-xl" aria-label="Career77 home">
      <span aria-hidden="true" className="grid size-[30px] place-items-center rounded-[9px] bg-panel font-heading text-[14px] font-extrabold text-on-panel">
        77
      </span>
      <span className="font-heading text-[22px] font-extrabold tracking-[-0.02em] text-text">Career77</span>
    </Link>
  );
}
