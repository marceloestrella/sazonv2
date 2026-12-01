import { cn } from "@/lib/utils";

export function Logo({ className, size = 32 }: { className?: string; size?: number }) {
  return (
    <span
      role="img"
      aria-label="Sazón"
      className={cn("inline-flex shrink-0 items-center justify-center rounded-lg bg-primary font-bold leading-none text-primary-foreground", className)}
      style={{ width: size, height: size, fontSize: size * 0.55 }}
    >
      S
    </span>
  );
}
