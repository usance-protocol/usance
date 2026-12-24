import { FAQ } from "./questions";

export function LandingJsonLd({ site }: { site: string }) {
  const data = [
    {
      "@context": "https://schema.org",
      "@type": "Organization",
      name: "Usance",
      url: site,
      logo: new URL("/icon.svg", site).toString(),
      sameAs: ["https://github.com/usance-protocol/usance"],
    },
    { "@context": "https://schema.org", "@type": "WebSite", name: "Usance", url: site },
    {
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: FAQ.map((item) => ({
        "@type": "Question",
        name: item.q,
        acceptedAnswer: { "@type": "Answer", text: item.a },
      })),
    },
    {
      "@context": "https://schema.org",
      "@type": "VideoObject",
      name: "How Usance works: one fixed rate, one fixed term",
      description:
        "Mr A borrows and Mr B lends at one fixed rate, set by a sealed-bid auction on Stellar.",
      thumbnailUrl: "https://i.ytimg.com/vi/qqXx-rpBMJA/maxresdefault.jpg",
      uploadDate: "2026-12-23",
      duration: "PT2M41S",
      embedUrl: "https://www.youtube-nocookie.com/embed/qqXx-rpBMJA",
    },
  ];
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }}
    />
  );
}
