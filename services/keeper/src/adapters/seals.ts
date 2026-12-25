import { openSeal, relaySource, type BeaconSource } from "@usance/sdk";

import type { OpenedSeal, SealOpener } from "../ports/vault.js";

export class DrandSeals implements SealOpener {
  readonly #source: BeaconSource;

  constructor(relays: string[], agreement: number) {
    this.#source = relaySource(relays, agreement);
  }

  open(sealed: Uint8Array): Promise<OpenedSeal> {
    return openSeal(sealed, this.#source);
  }
}
