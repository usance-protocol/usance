import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { QueryProvider } from "@/components/providers/QueryProvider";
import { Toaster } from "@/components/ui/Toaster";
import { serverEnv } from "@/config/env";
import { themeScript } from "@/features/shell";
import "./globals.css";

const mona = localFont({
  src: "../../../../brand/fonts/MonaSans[wdth,wght].woff2",
  variable: "--font-mona",
  weight: "200 900",
  display: "swap",
  declarations: [{ prop: "font-stretch", value: "75% 125%" }],
});

const martian = localFont({
  src: "../../../../brand/fonts/MartianMono[wdth,wght].woff2",
  variable: "--font-martian",
  weight: "100 800",
  display: "swap",
  declarations: [{ prop: "font-stretch", value: "75% 112.5%" }],
});

const DESCRIPTION =
  "Usance is a DeFi protocol on Stellar. Borrow or lend USDC for a fixed term at one fixed rate, set by a sealed-bid auction. Live on Stellar Testnet.";

export const metadata: Metadata = {
  metadataBase: new URL(serverEnv().USANCE_SITE_URL),
  title: { default: "Usance · Fixed-rate repo auctions on Stellar", template: "%s · Usance" },
  description: DESCRIPTION,
  applicationName: "Usance",
  openGraph: { type: "website", siteName: "Usance", locale: "en_GB", description: DESCRIPTION },
  twitter: { card: "summary_large_image" },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ECEBE6" },
    { media: "(prefers-color-scheme: dark)", color: "#1F212B" },
  ],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" suppressHydrationWarning className={`${mona.variable} ${martian.variable}`}>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="flex min-h-dvh flex-col">
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:bg-accent focus:px-4 focus:py-2 focus:text-on-accent"
        >
          Skip to content
        </a>
        <QueryProvider>{children}</QueryProvider>
        <Toaster />
      </body>
    </html>
  );
}
