import {
  BookOpen,
  ChartNoAxesColumn,
  CircleHelp,
  Droplet,
  FileText,
  Layers,
  Play,
  Shield,
  Activity,
} from "lucide-react";
import { BrandIcon } from "@/components/ui/BrandIcon";
import type { NavIcon } from "./nav";

const LUCIDE = {
  steps: Layers,
  markets: ChartNoAxesColumn,
  rate: Activity,
  shield: Shield,
  status: BookOpen,
  play: Play,
  faucet: Droplet,
  questions: CircleHelp,
  paper: FileText,
} as const;

export function NavGlyph({ icon, className }: { icon: NavIcon; className?: string }) {
  if (icon === "github") return <BrandIcon brand="github" className={className} />;
  const Glyph = LUCIDE[icon];
  return (
    <Glyph className={className} strokeWidth={1.75} strokeLinecap="square" strokeLinejoin="miter" />
  );
}
