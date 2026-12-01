export function Logo({ className, size = 32 }: { className?: string; size?: number }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src="/brand/sazon-icon.svg" alt="Sazón" width={size} height={size} className={className} style={{ flexShrink: 0 }} />
  );
}
