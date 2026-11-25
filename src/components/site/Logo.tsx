import { cn } from "@/lib/utils";

export function Logo({ className }: { className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <svg viewBox="0 0 32 32" className="size-7 text-primary" aria-hidden="true">
        <circle cx="16" cy="16" r="13" fill="none" stroke="currentColor" strokeWidth="1.5" opacity="0.35" />
        <path d="M16 3a13 13 0 0 1 11.26 19.5" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
        <circle cx="16" cy="16" r="3.5" fill="currentColor" />
      </svg>
      <span className="font-display text-2xl leading-none tracking-tight text-foreground">
        Integra<span className="text-primary">360</span>
      </span>
    </span>
  );
}
