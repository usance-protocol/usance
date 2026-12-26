import {
  BookText,
  ChartNoAxesColumn,
  CircleHelp,
  Droplet,
  FileText,
  Landmark,
  Layers,
  Play,
  Shield,
  Activity,
  ListChecks,
  Palette,
  Gavel,
  TrendingDown,
} from "lucide-react";
import { BrandIcon } from "@/components/ui/BrandIcon";
import type { NavIcon } from "./nav";

const LUCIDE = {
  steps: Layers,
  markets: ChartNoAxesColumn,
  rate: Activity,
  shield: Shield,
  play: Play,
  faucet: Droplet,
  questions: CircleHelp,
  paper: FileText,
  docs: BookText,
  institutions: Landmark,
  live: ListChecks,
  brand: Palette,
  auctions: Gavel,
  liquidations: TrendingDown,
} as const;

export function NavGlyph({ icon, className }: { icon: NavIcon; className?: string }) {
  if (icon === "github") return <BrandIcon brand="github" className={className} />;
  const Glyph = LUCIDE[icon];
  return (
    <Glyph className={className} strokeWidth={1.75} strokeLinecap="square" strokeLinejoin="miter" />
  );
}
