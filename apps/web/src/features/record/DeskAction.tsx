import { ButtonLink } from "@/components/ui/Button";

export function DeskAction({
  href,
  label,
  tone = "primary",
}: {
  href: string;
  label: string;
  tone?: "primary" | "outline";
}) {
  return (
    <ButtonLink href={href} size="md" tone={tone} arrow>
      {label}
    </ButtonLink>
  );
}
