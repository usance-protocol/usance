export interface OpenedSeal {
  rateTick: number;
  salt: Uint8Array;
}

export interface SealOpener {
  open(sealed: Uint8Array): Promise<OpenedSeal>;
}

export interface VaultHistory {
  queued(scheduleId: number, slot: number): Promise<string[]>;
  holders(seriesId: number): Promise<string[]>;
}
