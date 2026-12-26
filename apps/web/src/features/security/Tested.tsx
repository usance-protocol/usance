import { Section } from "@/components/ui/Section";

const ATTACKS = [
  {
    title: "Forged or replayed bids",
    body: "A sealed bid is bound to one network, contract, auction, account and side. Tests replay and alter commitments and check each is refused.",
  },
  {
    title: "Blocking an auction",
    body: "Bids never opened are left out of clearing and lose their deposit, so they cannot stop an auction from clearing.",
  },
  {
    title: "Rounding in your favour",
    body: "Every division rounds against the account that receives the amount. Randomised tests on the lend vault check that no lender takes out more than they put in.",
  },
  {
    title: "Calls without permission",
    body: "Each restricted function is called by the wrong account in a test, and each call must fail.",
  },
  {
    title: "A sudden price jump",
    body: "Prices pass a guard with a ceiling or a band, so a spike cannot inflate what can be borrowed.",
  },
  {
    title: "Re-entering a contract",
    body: "Stellar's contract host refuses a call back into a contract that is still running.",
  },
];

const FINDINGS = [
  {
    id: "V-1",
    level: "High",
    what: "A failed BLND reward claim could block a lender's withdrawal from the vault.",
    fix: "Withdrawals no longer depend on rewards.",
  },
  {
    id: "V-2",
    level: "Medium",
    what: "Funds could be sent to the vault itself, where they would belong to no one.",
    fix: "The vault refuses itself as a recipient.",
  },
  {
    id: "V-5",
    level: "Medium",
    what: "Copying another lender's queued sealed rate could block their order.",
    fix: "A queued commitment is reserved for its lender.",
  },
  {
    id: "V-3",
    level: "Low",
    what: "An idle vault's settings could expire from storage.",
    fix: "Every call now extends their lifetime.",
  },
  {
    id: "V-4",
    level: "Low",
    what: "Some counters relied on a build setting to stop overflow.",
    fix: "Each step is checked in the code itself.",
  },
];

export function Tested() {
  return (
    <Section
      id="tested"
      tone="raised"
      label="Tested to break"
      title="Every contract is attacked by its own tests."
      lead="Each contract has unit, property and security tests that try to break it. Every bug fix starts with a test that fails for the reason found. An end-to-end run takes a whole market on Testnet from deposit to redemption."
    >
      <ul className="grid grid-cols-1 gap-x-10 border-t border-rule sm:grid-cols-2 lg:grid-cols-3">
        {ATTACKS.map((attack) => (
          <li key={attack.title} className="flex flex-col gap-2 border-b border-rule py-6">
            <h3 className="font-semibold">{attack.title}</h3>
            <p className="text-[0.9375rem] leading-relaxed text-ink-2">{attack.body}</p>
          </li>
        ))}
      </ul>

      <div className="flex flex-col gap-5">
        <div className="flex flex-col gap-1">
          <h3 className="text-[1.25rem] font-semibold tracking-[-0.01em]">
            Found in internal review, and fixed
          </h3>
          <p className="max-w-[44rem] text-ink-2">
            The latest review, of the lend vault and its neighbours, found five issues. Each has a
            test that failed before the fix and passes after it.
          </p>
        </div>
        <table className="w-full border-collapse text-left">
          <thead>
            <tr className="border-b border-rule-strong text-small text-ink-2">
              <th scope="col" className="py-3 pr-4 font-semibold">
                Issue
              </th>
              <th scope="col" className="py-3 pr-4 font-semibold max-md:hidden">
                Fix
              </th>
              <th scope="col" className="py-3 font-semibold">
                Status
              </th>
            </tr>
          </thead>
          <tbody>
            {FINDINGS.map((finding) => (
              <tr key={finding.id} className="border-b border-rule align-top">
                <td className="py-4 pr-4">
                  <span className="flex flex-col gap-1.5">
                    <span className="mono-87 font-mono text-[11px] tracking-[0.08em] text-ink-2 uppercase">
                      {finding.id} · {finding.level}
                    </span>
                    <span>{finding.what}</span>
                    <span className="text-small text-ink-2 md:hidden">{finding.fix}</span>
                  </span>
                </td>
                <td className="py-4 pr-4 text-ink-2 max-md:hidden">{finding.fix}</td>
                <td className="py-4">
                  <span className="mono-87 border border-gain px-2 py-0.5 font-mono text-label tracking-[0.08em] text-gain uppercase">
                    Fixed
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Section>
  );
}
