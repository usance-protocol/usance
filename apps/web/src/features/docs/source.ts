import { pageSchema } from "fumadocs-core/source/schema";
import { loader } from "fumadocs-core/source";
import { defineDocs } from "fumadocs-mdx/macro";
import { z } from "zod";

const docs = defineDocs({ dir: "content/docs" });

const paper = defineDocs({
  dir: "content/whitepaper",
  docs: { schema: pageSchema.extend({ updated: z.iso.date(), version: z.string() }) },
});

export const source = loader(docs.toFumadocsSource(), { baseUrl: "/docs" });

export const whitepaper = loader(paper.toFumadocsSource(), { baseUrl: "/whitepaper" });
