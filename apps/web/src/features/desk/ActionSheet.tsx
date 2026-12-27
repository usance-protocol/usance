"use client";

import { X } from "lucide-react";
import { useEffect, useRef, type ReactNode } from "react";
import { ICON } from "./ui";

export function ActionSheet({
  open,
  title,
  lead,
  onClose,
  children,
}: {
  open: boolean;
  title: string;
  lead?: ReactNode;
  onClose: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    if (dialog === null) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);
  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onCancel={onClose}
      aria-labelledby="sheet-title"
      className="m-0 mt-auto max-h-[92dvh] w-full max-w-none overflow-y-auto border-t border-rule-strong bg-ground p-0 text-ink backdrop:bg-black/40 sm:mt-0 sm:ml-auto sm:h-dvh sm:max-h-none sm:w-[min(32rem,100vw)] sm:border-t-0 sm:border-l"
    >
      {open ? (
        <div className="flex min-h-full flex-col gap-6 p-5 sm:p-6">
          <div className="flex items-start justify-between gap-4">
            <div className="flex flex-col gap-1.5">
              <h2
                id="sheet-title"
                className="text-[1.375rem] font-[480] tracking-[-0.02em] [font-stretch:112%]"
              >
                {title}
              </h2>
              {lead ? <p className="text-small leading-[1.55] text-ink-2">{lead}</p> : null}
            </div>
            <button
              type="button"
              onClick={onClose}
              className="grid size-11 shrink-0 place-items-center border border-rule-strong hover:bg-sunken"
            >
              <X aria-hidden="true" className="size-4" {...ICON} />
              <span className="sr-only">Close</span>
            </button>
          </div>
          {children}
        </div>
      ) : null}
    </dialog>
  );
}
