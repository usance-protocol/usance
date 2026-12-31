import { FAQ, HOME_QUESTIONS } from "./questions";

function faqPage(only: readonly string[]) {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: only.flatMap((name) =>
      FAQ.filter((item) => item.q === name).map((item) => ({
        "@type": "Question",
        name: item.q,
        acceptedAnswer: { "@type": "Answer", text: item.a },
      }))
    ),
  };
}

function JsonLdScript({ data }: { data: object[] }) {
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }}
    />
  );
}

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
    faqPage(HOME_QUESTIONS),
    {
      "@context": "https://schema.org",
      "@type": "VideoObject",
      name: "How Usance works: one fixed rate, one fixed term",
      description:
        "Mr A borrows and Mr B lends at one fixed rate, set by a sealed-bid auction on Stellar.",
      thumbnailUrl: "https://i.ytimg.com/vi/zIJgMmz6_nE/maxresdefault.jpg",
      uploadDate: "2026-12-31",
      duration: "PT3M35S",
      embedUrl: "https://www.youtube-nocookie.com/embed/zIJgMmz6_nE",
    },
  ];
  return <JsonLdScript data={data} />;
}

export function PageJsonLd({
  site,
  path,
  name,
  questions,
  extra = [],
}: {
  site: string;
  path: string;
  name: string;
  questions?: readonly string[];
  extra?: readonly object[];
}) {
  const data = [
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Usance", item: site },
        { "@type": "ListItem", position: 2, name, item: new URL(path, site).toString() },
      ],
    },
    ...(questions && questions.length > 0 ? [faqPage(questions)] : []),
    ...extra,
  ];
  return <JsonLdScript data={data} />;
}
