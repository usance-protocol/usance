import type { Metadata } from "next";
import { ActivityScreen, PageHead } from "@/features/desk";

export const metadata: Metadata = { title: "Activity" };

export default function DeskActivity() {
  return (
    <div className="flex flex-col gap-6 sm:gap-8">
      <PageHead
        title="Activity"
        lead="Every transaction sent from this browser for the connected account, step by step from signature to record."
      />
      <ActivityScreen />
    </div>
  );
}
