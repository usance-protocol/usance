import { DocsBody, DocsDescription, DocsPage, DocsTitle } from "fumadocs-ui/layouts/docs/page";
import defaultMdxComponents from "fumadocs-ui/mdx";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { DocsContainer, source } from "@/features/docs";

async function Doc({ params }: { params: PageProps<"/docs/[[...slug]]">["params"] }) {
  const { slug } = await params;
  const page = source.getPage(slug);
  if (page === undefined) {
    notFound();
  }
  const { body: Body, toc } = await page.data.load();
  return (
    <DocsPage toc={toc} slots={{ container: DocsContainer }}>
      <DocsTitle>{page.data.title}</DocsTitle>
      <DocsDescription>{page.data.description}</DocsDescription>
      <DocsBody>
        <Body components={defaultMdxComponents} />
      </DocsBody>
    </DocsPage>
  );
}

export default function Page({ params }: PageProps<"/docs/[[...slug]]">) {
  return (
    <Suspense fallback={<div className="min-h-dvh" />}>
      <Doc params={params} />
    </Suspense>
  );
}

export function generateStaticParams() {
  return source.generateParams();
}
