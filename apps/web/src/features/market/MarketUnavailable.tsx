export function MarketUnavailable() {
  return (
    <div
      role="status"
      className="flex flex-col items-start gap-2 border border-dashed border-rule-strong/60 p-6"
    >
      <span className="font-semibold">Market data could not be read just now</span>
      <span className="max-w-lg text-small text-ink-2">
        These figures come straight from the Usance contracts on Stellar Testnet, and the network
        did not answer. Try again in a minute.
      </span>
    </div>
  );
}
