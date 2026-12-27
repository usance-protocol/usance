"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Check, LoaderCircle, Plus } from "lucide-react";
import { toast } from "sonner";
import { explain } from "./tx/errors";
import { ICON } from "./ui";
import { signTransaction } from "./wallet/session";
import { addTrustlines } from "./wallet/trustline";

export function AddAsset({
  address,
  code,
  issuer,
  size = "md",
}: {
  address: string;
  code: string;
  issuer: string;
  size?: "sm" | "md";
}) {
  const queries = useQueryClient();
  const add = useMutation({
    mutationFn: () =>
      addTrustlines(address, [{ code, issuer }], (xdr) => signTransaction(xdr, address)),
    onSuccess: async () => {
      toast.success(`${code} added to your wallet`);
      await queries.invalidateQueries({ queryKey: ["desk", address] });
    },
    onError: (error) => {
      console.error(`adding ${code} failed`, error);
      toast.error(`${code} was not added`, { description: explain(error, null) });
    },
  });
  const box = size === "sm" ? "h-7 px-2 text-[12px]" : "h-9 px-3 text-small";
  return (
    <button
      type="button"
      disabled={add.isPending || add.isSuccess}
      onClick={() => add.mutate()}
      className={`inline-flex shrink-0 items-center gap-1.5 border border-rule-strong font-semibold transition-colors hover:bg-sunken disabled:cursor-not-allowed disabled:opacity-70 ${box}`}
    >
      {add.isPending ? (
        <LoaderCircle className="size-3.5 motion-safe:animate-spin" {...ICON} />
      ) : add.isSuccess ? (
        <Check className="size-3.5 text-gain" {...ICON} />
      ) : (
        <Plus className="size-3.5" {...ICON} />
      )}
      {add.isPending ? "Confirm in wallet" : add.isSuccess ? "Added" : `Add ${code}`}
    </button>
  );
}
