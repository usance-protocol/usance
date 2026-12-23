import type { Metadata } from "next";
import { DeskShell } from "@/features/desk";

export const metadata: Metadata = { robots: { index: false, follow: false } };

export default function DeskLayout({ children }: LayoutProps<"/desk">) {
  return <DeskShell>{children}</DeskShell>;
}
