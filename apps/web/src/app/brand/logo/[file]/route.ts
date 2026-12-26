import { COLOURWAYS, LOGO_KINDS, logoFile, logoSvg } from "@/components/ui/logo";

const FILES = new Map(
  LOGO_KINDS.flatMap((kind) => COLOURWAYS.map((way) => [logoFile(kind, way), logoSvg(kind, way)]))
);

export function generateStaticParams() {
  return [...FILES.keys()].map((file) => ({ file }));
}

export async function GET(_request: Request, { params }: { params: Promise<{ file: string }> }) {
  const { file } = await params;
  const svg = FILES.get(file);
  if (svg === undefined) return new Response("Not found", { status: 404 });
  return new Response(svg, {
    headers: {
      "Content-Type": "image/svg+xml",
      "Content-Disposition": `attachment; filename="${file}"`,
      "Cache-Control": "public, max-age=31536000, immutable",
    },
  });
}
