"use client";

import { RootProvider } from "fumadocs-ui/provider/next";
import { SearchDialog } from "./SearchDialog";

export function DocsProvider({ children }: { children: React.ReactNode }) {
  return (
    <RootProvider theme={{ enabled: false }} search={{ SearchDialog }}>
      {children}
    </RootProvider>
  );
}
