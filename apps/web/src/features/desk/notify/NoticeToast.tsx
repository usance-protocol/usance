"use client";

import { Bell, X } from "lucide-react";
import Link from "next/link";
import { toast } from "sonner";
import type { Notice } from "./events";

function NoticeCard({ notice }: { notice: Notice }) {
  return (
    <div className="relative flex w-[min(24rem,calc(100vw-2rem))] flex-col gap-2 border border-rule-strong bg-raised py-4 pr-12 pl-5 text-ink">
      <span aria-hidden="true" className="absolute inset-y-[-1px] left-[-1px] w-0.5 bg-accent" />
      <span className="mono-87 inline-flex w-fit items-center gap-1.5 border border-rule-strong px-2 py-0.5 font-mono text-label tracking-[0.08em] text-ink-2 uppercase">
        <Bell aria-hidden="true" className="size-3" strokeLinecap="square" strokeLinejoin="miter" />
        Update
      </span>
      <p className="text-[0.9375rem] font-semibold tracking-[-0.005em]">{notice.title}</p>
      <p className="text-small leading-[1.5] text-ink-2">{notice.body}</p>
      <Link
        href={notice.href}
        onClick={() => toast.dismiss(notice.key)}
        className="w-fit text-small font-semibold text-link underline-offset-4 hover:underline"
      >
        Open
      </Link>
      <button
        type="button"
        onClick={() => toast.dismiss(notice.key)}
        className="absolute top-1 right-1 grid size-11 place-items-center text-ink-2 hover:text-ink"
      >
        <X aria-hidden="true" className="size-4" strokeLinecap="square" strokeLinejoin="miter" />
        <span className="sr-only">Close</span>
      </button>
    </div>
  );
}

export function showNoticeToast(notice: Notice) {
  toast.custom(() => <NoticeCard notice={notice} />, { id: notice.key, duration: 15_000 });
}
