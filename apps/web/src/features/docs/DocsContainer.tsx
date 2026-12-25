"use client";

import { useDocsPage } from "fumadocs-ui/layouts/docs/page";
import type { ComponentProps } from "react";

export function DocsContainer({ className, children, ...props }: ComponentProps<"article">) {
  const { full } = useDocsPage();
  const width = full ? "max-w-[1168px]" : "max-w-[900px]";
  return (
    <main
      id="main"
      tabIndex={-1}
      className="grid [grid-area:main] justify-items-center"
      data-layout-main=""
    >
      <article
        data-layout-content=""
        data-full={full}
        {...props}
        id="nd-page"
        className={`flex w-full min-w-0 flex-col gap-4 px-4 py-6 md:px-6 md:pt-8 md:in-data-[sidebar-collapsed=true]:pt-16 xl:px-8 xl:pt-14 xl:in-data-[sidebar-collapsed=true]:pt-14 ${width} ${className ?? ""}`}
      >
        {children}
      </article>
    </main>
  );
}
