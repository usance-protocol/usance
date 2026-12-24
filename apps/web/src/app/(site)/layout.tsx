import { SmoothScroll } from "@/features/motion";
import { AnnouncementBar, Footer, Header } from "@/features/shell";

export default function SiteLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <SmoothScroll />
      <AnnouncementBar />
      <Header />
      <main id="main" className="flex-1">
        {children}
      </main>
      <Footer />
    </>
  );
}
