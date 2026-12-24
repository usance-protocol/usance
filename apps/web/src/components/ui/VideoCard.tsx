"use client";

import { Play } from "lucide-react";
import Image from "next/image";
import { VideoDialog } from "./VideoDialog";

export function VideoCard({
  videoId,
  kind,
  title,
  summary,
  length,
}: {
  videoId: string;
  kind: string;
  title: string;
  summary: string;
  length: string;
}) {
  return (
    <VideoDialog
      videoId={videoId}
      title={title}
      trigger={(open) => (
        <button
          type="button"
          onClick={open}
          className="group flex flex-col border border-rule bg-raised text-left transition-colors hover:border-ink/40"
        >
          <span className="relative block aspect-video overflow-hidden bg-graphite">
            <Image
              src={`https://i.ytimg.com/vi/${videoId}/maxresdefault.jpg`}
              alt=""
              fill
              sizes="(min-width: 1024px) 640px, 100vw"
              className="object-cover transition-transform duration-700 ease-out group-hover:scale-[1.03]"
            />
            <span className="absolute inset-0 bg-graphite/10 transition-colors group-hover:bg-graphite/0" />
            <span className="absolute bottom-5 left-5 flex items-center gap-3">
              <span className="grid size-14 place-items-center bg-cobalt text-white transition-transform duration-300 group-hover:scale-105">
                <Play className="size-5 translate-x-px fill-current" strokeLinecap="square" />
              </span>
              <span className="mono-87 bg-graphite/85 px-2 py-1 font-mono text-[11px] tracking-[0.08em] text-stone">
                {length}
              </span>
            </span>
          </span>
          <span className="flex flex-col gap-2 p-6">
            <span className="mono-87 font-mono text-[10px] tracking-[0.12em] text-ink-2 uppercase">
              {kind}
            </span>
            <span className="stretch-108 text-[1.375rem] font-semibold tracking-[-0.01em]">
              {title}
            </span>
            <span className="text-[0.9375rem] text-ink-2">{summary}</span>
          </span>
        </button>
      )}
    />
  );
}
