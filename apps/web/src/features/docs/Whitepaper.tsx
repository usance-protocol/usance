import defaultMdxComponents from "fumadocs-ui/mdx";
import { notFound } from "next/navigation";
import { Container } from "@/components/ui/Container";
import { whitepaper } from "./source";

const DATE = new Intl.DateTimeFormat("en-GB", { dateStyle: "long", timeZone: "UTC" });

export function whitepaperPage() {
  const page = whitepaper.getPage([]);
  if (page === undefined) {
    notFound();
  }
  return page;
}

export async function Whitepaper() {
  const page = whitepaperPage();
  const { body: Body, toc } = await page.data.load();
  const contents = toc.filter((item) => item.depth === 2);
  return (
    <Container className="flex flex-col gap-14 pt-20 pb-28 md:pt-28">
      <header className="flex max-w-4xl flex-col gap-6">
        <p className="mono-87 inline-flex w-fit items-center border border-rule px-3 py-1.5 font-mono text-label tracking-[0.08em] text-ink-2 uppercase">
          Whitepaper, {page.data.version}
        </p>
        <h1 className="stretch-108 max-w-4xl text-h1 text-balance">{page.data.title}</h1>
        <p className="max-w-2xl text-[1.1875rem] text-ink-2">{page.data.description}</p>
        <p className="text-small text-ink-2">
          Last updated{" "}
          <time dateTime={page.data.updated}>{DATE.format(new Date(page.data.updated))}</time>
        </p>
      </header>
      <div className="grid gap-12 lg:grid-cols-[15rem_minmax(0,1fr)] lg:gap-16">
        <nav aria-label="Contents" className="lg:sticky lg:top-28 lg:self-start">
          <details className="border border-rule lg:border-0" open>
            <summary className="flex min-h-11 cursor-pointer items-center px-4 font-mono text-label tracking-[0.08em] text-ink-2 uppercase lg:pointer-events-none lg:px-0">
              Contents
            </summary>
            <ol className="flex flex-col border-t border-rule px-4 py-2 lg:border-0 lg:px-0">
              {contents.map((item) => (
                <li key={item.url}>
                  <a
                    href={item.url}
                    className="flex min-h-11 items-center text-small text-ink-2 underline-offset-4 hover:text-ink hover:underline lg:min-h-9"
                  >
                    {item.title}
                  </a>
                </li>
              ))}
            </ol>
          </details>
        </nav>
        <article className="prose max-w-3xl min-w-0 [&_:is(h2,h3)]:scroll-mt-28">
          <Body components={defaultMdxComponents} />
        </article>
      </div>
    </Container>
  );
}
