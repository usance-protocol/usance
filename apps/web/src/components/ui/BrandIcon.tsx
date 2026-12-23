import { siGithub, siOpenzeppelin, siRust, siStellar, siX, siYoutube } from "simple-icons";

const ICONS = {
  github: siGithub,
  x: siX,
  youtube: siYoutube,
  stellar: siStellar,
  openzeppelin: siOpenzeppelin,
  rust: siRust,
} as const;

export type Brand = keyof typeof ICONS;

export function BrandIcon({ brand, className = "size-4" }: { brand: Brand; className?: string }) {
  const icon = ICONS[brand];
  return (
    <svg
      viewBox="0 0 24 24"
      className={className}
      fill="currentColor"
      role="img"
      aria-label={icon.title}
    >
      <path d={icon.path} />
    </svg>
  );
}
