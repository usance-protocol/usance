export function Mark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
      <path d="M0 0H48V48H0V21H33V15H0Z" fill="currentColor" />
      <rect x="33" y="15" width="6" height="6" fill="var(--color-cobalt)" />
    </svg>
  );
}
