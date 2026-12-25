import { DocsLayout } from "fumadocs-ui/layouts/docs";
import { Lockup } from "@/components/ui/Lockup";
import { DocsProvider, source } from "@/features/docs";
import { ThemeToggle } from "@/features/shell";

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <DocsProvider>
      <DocsLayout
        tree={source.getPageTree()}
        nav={{
          title: <Lockup className="h-[22px] w-auto text-ink" title="Usance home" />,
          url: "/",
        }}
        githubUrl="https://github.com/usance-protocol/usance"
        links={[
          { text: "Whitepaper", url: "/whitepaper" },
          { text: "Launch app", url: "/desk" },
        ]}
        slots={{ themeSwitch: ThemeToggle }}
      >
        {children}
      </DocsLayout>
    </DocsProvider>
  );
}
