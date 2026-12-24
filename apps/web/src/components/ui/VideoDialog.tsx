"use client";

import { Play, X } from "lucide-react";
import { type ReactNode, useRef, useState } from "react";

function useVideoDialog() {
  const ref = useRef<HTMLDialogElement>(null);
  const [playing, setPlaying] = useState(false);

  function open() {
    ref.current?.showModal();
    setPlaying(true);
  }
  function close() {
    ref.current?.close();
    setPlaying(false);
  }

  return { ref, playing, open, close, stop: () => setPlaying(false) };
}

export function VideoDialog({
  videoId,
  title,
  trigger,
}: {
  videoId: string;
  title: string;
  trigger: (open: () => void) => ReactNode;
}) {
  const { ref, playing, open, close, stop } = useVideoDialog();

  return (
    <>
      {trigger(open)}
      <dialog
        ref={ref}
        onClose={stop}
        onClick={(event) => {
          if (event.target === event.currentTarget) close();
        }}
        aria-label={title}
        className="m-auto w-[min(94vw,1280px)] border border-white/10 bg-[#0d0e13] p-0 text-stone backdrop:bg-black/75"
      >
        <div className="flex items-center justify-between border-b border-white/10 px-5 py-3">
          <span className="text-small font-semibold">{title}</span>
          <button
            type="button"
            onClick={close}
            aria-label="Close"
            className="grid size-9 place-items-center border border-white/15 hover:border-white/40"
          >
            <X className="size-4" strokeLinecap="square" />
          </button>
        </div>
        <div className="aspect-video bg-black">
          {playing ? (
            <iframe
              className="size-full"
              src={`https://www.youtube-nocookie.com/embed/${videoId}?autoplay=1&cc_load_policy=1&rel=0`}
              title={title}
              allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
              referrerPolicy="strict-origin-when-cross-origin"
              allowFullScreen
            />
          ) : null}
        </div>
      </dialog>
    </>
  );
}

export function VideoLink({
  videoId,
  title,
  children,
}: {
  videoId: string;
  title: string;
  children: ReactNode;
}) {
  return (
    <VideoDialog
      videoId={videoId}
      title={title}
      trigger={(open) => (
        <button
          type="button"
          onClick={open}
          aria-haspopup="dialog"
          className="group flex w-fit items-center gap-3 text-[1.0625rem] text-ink-2 transition-colors hover:text-ink"
        >
          <span className="grid size-10 place-items-center bg-cobalt text-white transition-transform duration-300 group-hover:scale-105">
            <Play
              aria-hidden="true"
              className="size-4 translate-x-px fill-current"
              strokeLinecap="square"
            />
          </span>
          {children}
        </button>
      )}
    />
  );
}
