import Link from "next/link";
import { Container } from "@/components/ui/Container";
import { Lockup } from "@/components/ui/Lockup";
import { Tag } from "@/components/ui/Tag";
import { ThemeToggle } from "./ThemeToggle";

const NAV = [{ href: "/status", label: "Status" }] as const;

export function Header() {
  return (
    <header className="sticky top-0 z-40 border-b border-rule bg-ground">
      <Container className="flex h-[72px] items-center gap-8">
        <Link href="/" aria-label="Usance home" className="shrink-0 text-ink">
          <Lockup className="h-7 w-auto" />
        </Link>
        <nav aria-label="Main" className="ml-auto flex items-center gap-6">
          {NAV.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="stretch-100 text-small font-medium text-ink-2 transition-colors duration-[var(--duration-quick)] hover:text-ink"
            >
              {item.label}
            </Link>
          ))}
        </nav>
        <div className="flex items-center gap-3">
          <span className="hidden sm:inline-flex">
            <Tag tone="warn">Testnet</Tag>
          </span>
          <ThemeToggle />
        </div>
      </Container>
    </header>
  );
}
