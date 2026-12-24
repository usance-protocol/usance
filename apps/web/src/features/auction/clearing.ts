export interface Order {
  tick: number;
  amount: number;
}

export interface Marginal {
  tick: number;
  fill: number;
  total: number;
}

export type Outcome =
  | { kind: "failed"; matched: number }
  | {
      kind: "cleared";
      rateTick: number;
      matched: number;
      offerMarginal: Marginal;
      bidMarginal: Marginal;
    };

const sumWhere = (orders: Order[], keep: (tick: number) => boolean) =>
  orders.reduce((sum, order) => (keep(order.tick) ? sum + order.amount : sum), 0);

const supply = (offers: Order[], tick: number) => sumWhere(offers, (t) => t <= tick);
const demand = (bids: Order[], tick: number) => sumWhere(bids, (t) => t >= tick);

export function clear(offers: Order[], bids: Order[], minFunding: number): Outcome {
  if (offers.length === 0 || bids.length === 0) return { kind: "failed", matched: 0 };
  const ticks = [...new Set([...offers, ...bids].map((order) => order.tick))].sort((a, b) => a - b);
  const matched = Math.max(
    ...ticks.map((tick) => Math.min(supply(offers, tick), demand(bids, tick)))
  );
  if (matched === 0 || matched < minFunding) return { kind: "failed", matched };

  const offerTick = ticks.find((tick) => supply(offers, tick) >= matched);
  const bidTick = [...ticks].reverse().find((tick) => demand(bids, tick) >= matched);
  if (offerTick === undefined || bidTick === undefined || offerTick > bidTick) {
    throw new Error("clearing found no consistent margin");
  }
  const offersBelow = sumWhere(offers, (t) => t < offerTick);
  const bidsAbove = sumWhere(bids, (t) => t > bidTick);
  return {
    kind: "cleared",
    rateTick: Math.floor((offerTick + bidTick) / 2),
    matched,
    offerMarginal: {
      tick: offerTick,
      fill: matched - offersBelow,
      total: sumWhere(offers, (t) => t === offerTick),
    },
    bidMarginal: {
      tick: bidTick,
      fill: matched - bidsAbove,
      total: sumWhere(bids, (t) => t === bidTick),
    },
  };
}
