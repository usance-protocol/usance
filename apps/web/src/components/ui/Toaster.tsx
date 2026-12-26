"use client";

import { X } from "lucide-react";
import Link from "next/link";
import { Toaster as SonnerToaster, toast } from "sonner";

export function Toaster() {
  return <SonnerToaster position="bottom-right" offset={24} mobileOffset={16} gap={10} />;
}

type Notice = { tag: string; title: string; body: string; link?: { href: string; label: string } };

function NoticeCard({ id, notice }: { id: string | number; notice: Notice }) {
  return (
    <div className="relative flex w-[min(24rem,calc(100vw-2rem))] flex-col gap-2.5 border border-rule-strong bg-raised py-5 pr-14 pl-6 text-ink">
      <span aria-hidden="true" className="absolute inset-y-[-1px] left-[-1px] w-0.5 bg-accent" />
      <span className="mono-87 inline-flex w-fit border border-rule-strong px-2 py-0.5 font-mono text-label tracking-[0.08em] text-ink-2 uppercase">
        {notice.tag}
      </span>
      <p className="text-[0.9375rem] font-semibold tracking-[-0.005em]">{notice.title}</p>
      <p className="text-small leading-[1.55] text-ink-2">{notice.body}</p>
      {notice.link ? (
        <Link
          href={notice.link.href}
          onClick={() => toast.dismiss(id)}
          className="w-fit text-small font-medium text-link underline-offset-4 hover:underline focus-visible:underline"
        >
          {notice.link.label}
        </Link>
      ) : null}
      <button
        type="button"
        onClick={() => toast.dismiss(id)}
        className="absolute top-1 right-1 grid size-11 place-items-center text-ink-2 hover:text-ink"
      >
        <X aria-hidden="true" className="size-4" strokeLinecap="square" strokeLinejoin="miter" />
        <span className="sr-only">Close</span>
      </button>
    </div>
  );
}

export function notify(notice: Notice) {
  toast.custom((id) => <NoticeCard id={id} notice={notice} />, { duration: 9000 });
}
