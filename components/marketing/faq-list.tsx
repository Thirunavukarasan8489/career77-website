"use client";

import { useState } from "react";
import { SearchIcon } from "@/components/ui/icons";

type Item = { id: string; topic: string; q: string; a: string };

export function FaqList({ items }: { items: Item[] }) {
  const [query, setQuery] = useState("");
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  const shown = items.filter((i) => {
    const text = `${i.topic} ${i.q} ${i.a}`.toLowerCase();
    return words.every((w) => text.includes(w));
  });

  return (
    <>
      <div className="mx-auto max-w-[640px]">
        <label className="relative block">
          <span className="sr-only">Search questions</span>
          <SearchIcon className="absolute left-6 top-1/2 -translate-y-1/2 text-text-var" />
          <input
            type="search"
            value={query}
            maxLength={80}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search: credits, voice, privacy…"
            className="h-[62px] w-full rounded-chip border-[1.5px] border-outline bg-card pl-14 pr-6 text-[18px] text-text placeholder:text-text-var"
          />
        </label>
        <p role="status" className="mt-6 text-center text-[14px] leading-6 text-text-var">
          {shown.length} question{shown.length === 1 ? "" : "s"}
        </p>
      </div>
      <div className="mt-10 grid items-start gap-3 text-left lg:grid-cols-2">
        {shown.map((i) => (
          <details key={i.id} open={i.id === items[0]?.id} className="group rounded-card bg-card shadow-card">
            <summary className="flex list-none items-center justify-between gap-4 rounded-card px-6 py-6 [&::-webkit-details-marker]:hidden">
              <span>
                <span className="eyebrow block text-[12px] text-primary">{i.topic}</span>
                <span className="title mt-1 block text-[20px] leading-[26px] tracking-[-0.01em]">{i.q}</span>
              </span>
              <span aria-hidden="true" className="grid size-9 shrink-0 place-items-center rounded-full bg-ink text-[22px] font-bold leading-none text-on-ink group-open:bg-teal group-open:text-on-teal">
                <span className="group-open:hidden">+</span>
                <span className="hidden group-open:inline">–</span>
              </span>
            </summary>
            <p className="px-6 pb-6 text-[16px] leading-[25px] text-text-var">{i.a}</p>
          </details>
        ))}
        {shown.length === 0 && (
          <p className="col-span-full py-8 text-center text-text-var">Nothing matches “{query}”. Try a shorter word, or send us a message.</p>
        )}
      </div>
    </>
  );
}
