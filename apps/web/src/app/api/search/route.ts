import { createFromSource } from "fumadocs-core/search/server";
import { source } from "@/features/docs";

export const { staticGET: GET } = createFromSource(source);
