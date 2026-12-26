import { AssetMark, type CollateralTerms } from "@/features/market";

export function TermSheet({ rows }: { rows: CollateralTerms[] }) {
  return (
    <figure className="flex flex-col border border-rule bg-raised">
      <figcaption className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b border-rule px-5 py-4">
        <span className="mono-87 font-mono text-label tracking-[0.08em] text-ink-2 uppercase">
          Term sheet · USDC loans
        </span>
        <span className="inline-flex items-center gap-2 text-small text-ink-2">
          <span aria-hidden="true" className="size-1.5 bg-gain" />
          Read from Stellar Testnet
        </span>
      </figcaption>
      {rows.length === 0 ? (
        <p className="px-5 py-10 text-center text-small text-ink-2">
          The markets could not be read just now. Each one is listed on the status page.
        </p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-small">
            <thead>
              <tr className="mono-87 border-b border-rule font-mono text-label tracking-[0.08em] text-ink-2 uppercase">
                <th scope="col" className="px-5 py-3 font-normal">
                  Collateral
                </th>
                <th scope="col" className="px-3 py-3 font-normal max-sm:hidden">
                  Days
                </th>
                <th
                  scope="col"
                  className="px-3 py-3 text-right font-normal whitespace-nowrap max-sm:pr-5"
                >
                  Borrow up to
                </th>
                <th
                  scope="col"
                  className="px-5 py-3 text-right font-normal whitespace-nowrap max-sm:hidden"
                >
                  Fee a year
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.code} className="border-b border-rule last:border-b-0">
                  <th scope="row" className="px-5 py-3.5 font-normal">
                    <span className="flex items-center gap-3">
                      <AssetMark code={row.code} size={28} />
                      <span className="flex flex-col leading-tight">
                        <span className="font-semibold text-ink">{row.code}</span>
                        <span className="text-[0.75rem] text-ink-2">
                          {row.paused
                            ? "Paused"
                            : row.standIn
                              ? "Testnet stand-in"
                              : "Issuer's Testnet token"}
                        </span>
                        <span className="tabular text-[0.75rem] whitespace-nowrap text-ink-2 sm:hidden">
                          {row.termDays.join(" · ")} days · fee {row.fee}
                        </span>
                      </span>
                    </span>
                  </th>
                  <td className="tabular px-3 py-3.5 whitespace-nowrap text-ink-2 max-sm:hidden">
                    {row.termDays.join(" · ")}
                  </td>
                  <td className="tabular px-3 py-3.5 text-right font-semibold text-ink max-sm:pr-5">
                    {row.borrowUpTo}
                  </td>
                  <td className="tabular px-5 py-3.5 text-right text-ink-2 max-sm:hidden">
                    {row.fee}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p className="border-t border-rule px-5 py-3.5 text-[0.75rem] leading-relaxed text-ink-2">
        Borrow up to is the share of the collateral&apos;s value lent against it. The rate is set by
        each auction.
      </p>
    </figure>
  );
}
