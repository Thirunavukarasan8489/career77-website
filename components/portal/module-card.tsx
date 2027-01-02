import { ButtonLink } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/class-names";
import { candidatePath } from "@/lib/site";

export function ModuleCard({ slug, title, text, meta, lessons, done, complete }: { slug: string; title: string; text: string; meta: string; lessons: number; done: number; complete: boolean }) {
  return (
    <Card as="li" className="flex flex-col rounded-hero p-7">
      <h2 className="title text-[24px] leading-[1.1]">{title}</h2>
      <p className="mt-2 text-[15px] leading-6 text-text-var">{text}</p>
      <p className="mt-4 text-[14px] leading-5 text-text-soft">{meta}</p>
      <div role="img" aria-label={`${done} of ${lessons} lessons done`} className="mt-2.5 flex gap-1">
        {Array.from({ length: lessons }, (_, i) => <span key={i} className={cn("h-1.5 flex-1 rounded-chip", i < done ? "bg-bar-good" : "bg-muted")} />)}
      </div>
      <div className="mt-auto pt-6"><ButtonLink href={candidatePath(`/training/${slug}`)} variant={complete ? "outline" : "primary"}>{complete ? "Review" : done ? "Continue" : "Start"}<span className="sr-only">: {title}</span></ButtonLink></div>
    </Card>
  );
}
