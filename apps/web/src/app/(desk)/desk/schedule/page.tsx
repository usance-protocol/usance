import type { Metadata } from "next";
import { PageHead, ScheduleScreen } from "@/features/desk";

export const metadata: Metadata = { title: "Schedule" };

export default function DeskSchedule() {
  return (
    <div className="flex flex-col gap-6 sm:gap-8">
      <PageHead
        learn="/docs/concepts/auction"
        title="Schedule"
        lead="When every market's auctions take orders, reveal and clear, in your time zone and in UTC. Read from the auction contract's calendars on Stellar Testnet."
      />
      <ScheduleScreen />
    </div>
  );
}
