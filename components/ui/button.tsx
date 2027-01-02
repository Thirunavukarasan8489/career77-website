import Link from "next/link";
import type { ButtonHTMLAttributes, ComponentProps } from "react";
import { cn } from "@/lib/class-names";

type Variant = "primary" | "ink" | "paper" | "outline" | "outline-light" | "ghost" | "accent" | "danger" | "on-panel" | "on-ink";
type Size = "sm" | "md" | "lg" | "xl";

const variants: Record<Variant, string> = {
  primary: "bg-primary text-on-primary hover:bg-primary-hover",
  ink: "bg-btn-ink text-on-btn-ink hover:bg-btn-ink-hover",
  paper: "bg-paper text-on-paper hover:bg-teal-soft",
  outline: "border-[1.5px] border-outline text-text-soft hover:border-primary hover:text-primary",
  "outline-light": "border-[1.5px] border-on-panel text-on-panel hover:bg-panel-deep",
  ghost: "text-text-soft hover:text-primary",
  accent: "bg-accent text-on-accent hover:opacity-90",
  danger: "bg-error text-on-error hover:opacity-90",
  "on-panel": "bg-ink text-on-ink hover:bg-ink-raised",
  "on-ink": "bg-black text-white hover:bg-ink-raised",
};

const sizes: Record<Size, string> = {
  sm: "min-h-11 px-4 text-[15px]",
  md: "min-h-[46px] px-5 text-[15px]",
  lg: "min-h-14 px-7 text-[17px]",
  xl: "min-h-[58px] px-8 text-[17px]",
};

export function buttonClass(variant: Variant = "primary", size: Size = "md", className?: string): string {
  return cn(
    "inline-flex items-center justify-center gap-2.5 rounded-chip text-center leading-tight transition-colors",
    "disabled:cursor-not-allowed disabled:opacity-60",
    variant === "outline" || variant === "ghost" ? "font-semibold" : "font-bold",
    variants[variant],
    sizes[size],
    className,
  );
}

export function Button({
  variant,
  size,
  className,
  type = "button",
  pending,
  children,
  disabled,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: Size; pending?: boolean }) {
  return (
    <button
      type={type}
      className={buttonClass(variant, size, className)}
      disabled={disabled || pending}
      aria-busy={pending || undefined}
      {...rest}
    >
      {children}
    </button>
  );
}

export function ButtonLink({
  variant,
  size,
  className,
  ...rest
}: ComponentProps<typeof Link> & { variant?: Variant; size?: Size }) {
  return <Link className={buttonClass(variant, size, className)} {...rest} />;
}
