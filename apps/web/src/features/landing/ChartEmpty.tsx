export function ChartEmpty({ termDays }: { termDays: number }) {
  return (
    <div className="flex min-h-56 flex-1 flex-col items-start justify-center gap-2 border border-dashed border-rule-strong/60 p-6">
      <span className="font-semibold">No {termDays}-day auction has cleared yet</span>
      <span className="max-w-md text-small text-ink-2">
        This deployment on Stellar Testnet is new. Each rate appears here once its auction clears,
        read straight from the auction contract.
      </span>
    </div>
  );
}
