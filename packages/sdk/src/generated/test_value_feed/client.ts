import {Asset, PriceData, Error, ContractEvent} from './types.js';
import {Result, Spec, AssembledTransaction, Client as ContractClient, ClientOptions as ContractClientOptions, MethodOptions, ExternalExecutableRef} from '@stellar/stellar-sdk/contract';
import {Address, xdr} from '@stellar/stellar-sdk';

export interface Client {
  base(options?: MethodOptions): Promise<AssembledTransaction<Asset>>;
  /**
   * Returns the only account that can publish values.
   */
  admin(options?: MethodOptions): Promise<AssembledTransaction<string>>;
  decimals(options?: MethodOptions): Promise<AssembledTransaction<number>>;
  lastprice(args: { asset: Asset }, options?: MethodOptions): Promise<AssembledTransaction<PriceData | null>>;
  /**
   * Publishes a stand-in asset's value at the current ledger time. Admin only.
   */
  set_price(args: { asset: Asset; price: bigint }, options?: MethodOptions): Promise<AssembledTransaction<Result<null, Error>>>;
}

export class Client extends ContractClient {
  constructor(public readonly options: ContractClientOptions) {
    super(
      new Spec(["AAAABAAAAAAAAAAAAAAABUVycm9yAAAAAAAAAgAAAAAAAAALVGVzdG5ldE9ubHkAAAAAAQAAAAAAAAAMSW52YWxpZFByaWNlAAAAAg==", "AAAABQAAAAAAAAAAAAAACFByaWNlU2V0AAAAAQAAAAlwcmljZV9zZXQAAAAAAAACAAAAAAAAAAVhc3NldAAAAAAAB9AAAAAFQXNzZXQAAAAAAAAAAAAAAAAAAAVwcmljZQAAAAAAAAsAAAAAAAAAAg==", "AAAAAAAAAAAAAAAEYmFzZQAAAAAAAAABAAAH0AAAAAVBc3NldAAAAA==", "AAAAAAAAADFSZXR1cm5zIHRoZSBvbmx5IGFjY291bnQgdGhhdCBjYW4gcHVibGlzaCB2YWx1ZXMuAAAAAAAABWFkbWluAAAAAAAAAAAAAAEAAAAT", "AAAAAAAAAAAAAAAIZGVjaW1hbHMAAAAAAAAAAQAAAAQ=", "AAAAAAAAAAAAAAAJbGFzdHByaWNlAAAAAAAAAQAAAAAAAAAFYXNzZXQAAAAAAAfQAAAABUFzc2V0AAAAAAAAAQAAA+gAAAfQAAAACVByaWNlRGF0YQAAAA==", "AAAAAAAAAEpQdWJsaXNoZXMgYSBzdGFuZC1pbiBhc3NldCdzIHZhbHVlIGF0IHRoZSBjdXJyZW50IGxlZGdlciB0aW1lLiBBZG1pbiBvbmx5LgAAAAAACXNldF9wcmljZQAAAAAAAAIAAAAAAAAABWFzc2V0AAAAAAAH0AAAAAVBc3NldAAAAAAAAAAAAAAFcHJpY2UAAAAAAAALAAAAAQAAA+kAAAACAAAH0AAAAAVFcnJvcgAAAA==", "AAAAAAAAAAAAAAANX19jb25zdHJ1Y3RvcgAAAAAAAAMAAAAAAAAABWFkbWluAAAAAAAAEwAAAAAAAAAEYmFzZQAAB9AAAAAFQXNzZXQAAAAAAAAAAAAACGRlY2ltYWxzAAAABAAAAAA=", "AAAAAgAAAAAAAAAAAAAABUFzc2V0AAAAAAAAAgAAAAEAAAAAAAAAB1N0ZWxsYXIAAAAAAQAAABMAAAABAAAAAAAAAAVPdGhlcgAAAAAAAAEAAAAR", "AAAAAQAAAAAAAAAAAAAACVByaWNlRGF0YQAAAAAAAAIAAAAAAAAABXByaWNlAAAAAAAACwAAAAAAAAAJdGltZXN0YW1wAAAAAAAABg=="]),
      options
    );
  }

   static deploy<T = Client>(args: { admin: string | Address; base: Asset; decimals: number }, options: MethodOptions & Omit<ContractClientOptions, 'contractId'> & { salt?: Uint8Array; address?: string; } & ({ wasmHash: Uint8Array | string; format?: "hex" | "base64"; externalRef?: never; } | { externalRef: ExternalExecutableRef; wasmHash?: never; format?: never; })): Promise<AssembledTransaction<T>> {
    return ContractClient.deploy(args, options);
  }
  public readonly fromJson = {
    base : this.txFromJson<Asset>,  admin : this.txFromJson<string>,  decimals : this.txFromJson<number>,  lastprice : this.txFromJson<PriceData | null>,  set_price : this.txFromJson<Result<null, Error>>
  };

  /** @deprecated Use fromJson instead. */
  public readonly fromJSON = this.fromJson;

  /**
   * Parse a raw contract event (topics + data) into a typed {@link ContractEvent}.
   */
  parseEvent(topics: xdr.ScVal[] | string[], data: xdr.ScVal | string): ContractEvent | undefined {
    return this.spec.parseEvent(topics, data) as ContractEvent | undefined;
  }
  /**
   * Build a topics filter row for the "PriceSet" event, for use in `Api.EventFilter.topics` when calling `server.getEvents`. Omitted fields match any value.
   */
  priceSetEventFilter(): string[] {
    return this.spec.eventTopicFilter("PriceSet");
  }
}