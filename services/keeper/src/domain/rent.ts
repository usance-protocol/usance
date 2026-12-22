export const DAY_LEDGERS = 17_280;
export const KEEP_ABOVE_LEDGERS = 60 * DAY_LEDGERS;
export const EXTEND_TO_LEDGERS = 120 * DAY_LEDGERS;

export type Part =
  { u32: number } | { address: string } | { symbol: string } | { map: [string, Part][] };

export interface Record {
  owner: string;
  parts: Part[];
}

export interface Roles {
  owner: string;
  role: string;
  accounts: string[];
}

export interface Holdings {
  auction: string;
  locker: string;
  rateFeed: string;
  oracleGuard: string;
  timelock: string;
  purchaseTokens: string[];
  collateralTokens: string[];
  terms: number[];
  auctions: { id: number; cleared: boolean }[];
  series: { id: number; claimToken: string }[];
  sales: { series: number; sale: number }[];
  recorded: number[];
  roles: Roles[];
  markets: { purchase: string; collateral: string; termDays: number }[];
  calendars: { id: number; openedBefore: number }[];
}

const u32 = (value: number): Part => ({ u32: value });
const address = (value: string): Part => ({ address: value });
const name = (value: string): Part => ({ symbol: value });

function roleRecords(roles: Roles[], owner: string): Record[] {
  const own = roles.filter((entry) => entry.owner === owner);
  const records: Record[] = [{ owner, parts: [name("ExistingRoles")] }];
  for (const { role, accounts } of own) {
    records.push({ owner, parts: [name("RoleAccountsCount"), name(role)] });
    accounts.forEach((account, index) => {
      records.push({
        owner,
        parts: [
          name("RoleAccounts"),
          {
            map: [
              ["index", u32(index)],
              ["role", name(role)],
            ],
          },
        ],
      });
      records.push({ owner, parts: [name("HasRole"), address(account), name(role)] });
    });
  }
  return records;
}

export function instances(holdings: Holdings): string[] {
  return [
    holdings.auction,
    holdings.locker,
    holdings.rateFeed,
    holdings.oracleGuard,
    holdings.timelock,
    ...holdings.series.map((entry) => entry.claimToken),
  ];
}

export function sharedRecords(holdings: Holdings): Record[] {
  const { auction, locker, rateFeed, oracleGuard, timelock } = holdings;
  const tokens = [...new Set([...holdings.purchaseTokens, ...holdings.collateralTokens])];
  const records: Record[] = [];
  const add = (owner: string, ...parts: Part[]) => records.push({ owner, parts });

  for (const token of tokens) {
    add(auction, name("Role"), address(token));
    add(auction, name("Reserve"), address(token));
    add(oracleGuard, name("Record"), address(token));
    add(oracleGuard, name("Paused"), address(token));
  }
  for (const token of holdings.purchaseTokens) {
    add(locker, name("Reserve"), address(token));
  }
  for (const token of holdings.collateralTokens) {
    add(locker, name("Recorded"), address(token));
  }
  for (const { id, cleared } of holdings.auctions) {
    add(auction, name("Auction"), u32(id));
    if (cleared) {
      add(auction, name("Result"), u32(id));
    }
  }
  for (const { id, claimToken } of holdings.series) {
    add(locker, name("Series"), u32(id));
    add(claimToken, name("TotalSupply"));
  }
  for (const { series, sale } of holdings.sales) {
    add(locker, name("Sale"), u32(series), u32(sale));
  }
  for (const { purchase, collateral, termDays } of holdings.markets) {
    add(auction, name("Market"), address(purchase), address(collateral), u32(termDays));
  }
  for (const { id, openedBefore } of holdings.calendars) {
    add(auction, name("Schedule"), u32(id));
    for (let slot = 0; slot < openedBefore; slot += 1) {
      add(auction, name("Opened"), u32(id), u32(slot));
    }
  }
  for (const term of holdings.terms) {
    add(rateFeed, name("Entries"), u32(term));
  }
  for (const id of holdings.recorded) {
    add(rateFeed, name("Recorded"), u32(id));
  }
  for (const owner of [auction, locker, oracleGuard, timelock]) {
    records.push(...roleRecords(holdings.roles, owner));
  }
  return records;
}

export function affordable(
  liveFor: number,
  target: number,
  fee: bigint,
  ceiling: number
): number | null {
  if (fee <= BigInt(ceiling)) {
    return target;
  }
  const reach = Number((BigInt(target - liveFor) * BigInt(ceiling)) / fee);
  return reach > 0 ? liveFor + reach : null;
}
