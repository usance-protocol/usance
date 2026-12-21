import { expectTypeOf } from "vitest";

import type { auction, oracleGuard } from "../src/index.js";

expectTypeOf<"AuctionNotFound">().toExtend<auction.Error["message"]>();
expectTypeOf<string>().not.toExtend<auction.Error["message"]>();
expectTypeOf<oracleGuard.OracleError>().toEqualTypeOf<
  | { readonly message: "Unavailable" }
  | { readonly message: "Deviated" }
  | { readonly message: "Paused" }
>();
