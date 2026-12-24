import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Usance",
    short_name: "Usance",
    description: "A DeFi protocol for fixed-rate USDC loans on Stellar.",
    start_url: "/",
    display: "standalone",
    background_color: "#ECEBE6",
    theme_color: "#2A2D3A",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      {
        src: "/icons/icon-maskable-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
