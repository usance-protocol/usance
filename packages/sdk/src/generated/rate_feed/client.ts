import {Index, Error, TermRate, Entry, ContractEvent} from './types.js';
import {Result, Spec, AssembledTransaction, Client as ContractClient, ClientOptions as ContractClientOptions, MethodOptions, ExternalExecutableRef} from '@stellar/stellar-sdk/contract';
import {xdr} from '@stellar/stellar-sdk';

export interface Client {
  /**
   * Returns the index this feed was set up with.
   */
  index(options?: MethodOptions): Promise<AssembledTransaction<Index>>;
  /**
   * Adds a cleared auction of this index to its term's window. Anyone may call it.
   */
  record(args: { auction_id: number }, options?: MethodOptions): Promise<AssembledTransaction<Result<null, Error>>>;
  /**
   * Returns the volume-weighted median rate of a term's recent auctions.
   */
  term_rate(args: { term_days: number }, options?: MethodOptions): Promise<AssembledTransaction<Result<TermRate, Error>>>;
  /**
   * Returns the most recent auction recorded for a term, with its reveal end.
   */
  last_auction(args: { term_days: number }, options?: MethodOptions): Promise<AssembledTransaction<Entry | null>>;
}

export class Client extends ContractClient {
  constructor(public readonly options: ContractClientOptions) {
    super(
      new Spec(["AAAAAQAAAAAAAAAAAAAABUVudHJ5AAAAAAAABAAAAAAAAAAKYXVjdGlvbl9pZAAAAAAABAAAAAAAAAAHbWF0Y2hlZAAAAAALAAAAAAAAAAlyYXRlX3RpY2sAAAAAAAAEAAAAAAAAAApyZXZlYWxfZW5kAAAAAAAG", "AAAAAQAAAAAAAAAAAAAABUluZGV4AAAAAAAABwAAAAAAAAAHYXVjdGlvbgAAAAATAAAAAAAAAAtjb2xsYXRlcmFscwAAAAPqAAAAEwAAAAAAAAAIbG9va2JhY2sAAAAGAAAAAAAAAAxtaW5fYXVjdGlvbnMAAAAEAAAAAAAAAAptaW5fdm9sdW1lAAAAAAALAAAAAAAAAA5wdXJjaGFzZV90b2tlbgAAAAAAEwAAAAAAAAAKd2VpZ2h0X2NhcAAAAAAACw==", "AAAAAQAAAAAAAAAAAAAACFRlcm1SYXRlAAAABAAAAAAAAAAIYXVjdGlvbnMAAAAEAAAAAAAAAAZsYXRlc3QAAAAAAAYAAAAAAAAACXJhdGVfdGljawAAAAAAAAQAAAAAAAAABnZvbHVtZQAAAAAACw==", "AAAABAAAAAAAAAAAAAAABUVycm9yAAAAAAAABgAAAAAAAAAMSW52YWxpZEluZGV4AAAACgAAAAAAAAAKTm90Q2xlYXJlZAAAAAAACwAAAAAAAAALV3JvbmdNYXJrZXQAAAAADAAAAAAAAAAPQWxyZWFkeVJlY29yZGVkAAAAAA0AAAAAAAAABlRvb09sZAAAAAAADgAAAAAAAAAKVGhpbldpbmRvdwAAAAAADw==", "AAAABQAAAAAAAAAAAAAACFJlY29yZGVkAAAAAQAAAAhyZWNvcmRlZAAAAAUAAAAAAAAACXRlcm1fZGF5cwAAAAAAAAQAAAABAAAAAAAAAAphdWN0aW9uX2lkAAAAAAAEAAAAAAAAAAAAAAAJcmF0ZV90aWNrAAAAAAAABAAAAAAAAAAAAAAAB21hdGNoZWQAAAAACwAAAAAAAAAAAAAACnJldmVhbF9lbmQAAAAAAAYAAAAAAAAAAg==", "AAAAAAAAACxSZXR1cm5zIHRoZSBpbmRleCB0aGlzIGZlZWQgd2FzIHNldCB1cCB3aXRoLgAAAAVpbmRleAAAAAAAAAAAAAABAAAH0AAAAAVJbmRleAAAAA==", "AAAAAAAAAE5BZGRzIGEgY2xlYXJlZCBhdWN0aW9uIG9mIHRoaXMgaW5kZXggdG8gaXRzIHRlcm0ncyB3aW5kb3cuIEFueW9uZSBtYXkgY2FsbCBpdC4AAAAAAAZyZWNvcmQAAAAAAAEAAAAAAAAACmF1Y3Rpb25faWQAAAAAAAQAAAABAAAD6QAAAAIAAAfQAAAABUVycm9yAAAA", "AAAAAAAAAERSZXR1cm5zIHRoZSB2b2x1bWUtd2VpZ2h0ZWQgbWVkaWFuIHJhdGUgb2YgYSB0ZXJtJ3MgcmVjZW50IGF1Y3Rpb25zLgAAAAl0ZXJtX3JhdGUAAAAAAAABAAAAAAAAAAl0ZXJtX2RheXMAAAAAAAAEAAAAAQAAA+kAAAfQAAAACFRlcm1SYXRlAAAH0AAAAAVFcnJvcgAAAA==", "AAAAAAAAAElSZXR1cm5zIHRoZSBtb3N0IHJlY2VudCBhdWN0aW9uIHJlY29yZGVkIGZvciBhIHRlcm0sIHdpdGggaXRzIHJldmVhbCBlbmQuAAAAAAAADGxhc3RfYXVjdGlvbgAAAAEAAAAAAAAACXRlcm1fZGF5cwAAAAAAAAQAAAABAAAD6AAAB9AAAAAFRW50cnkAAAA=", "AAAAAAAAAAAAAAANX19jb25zdHJ1Y3RvcgAAAAAAAAEAAAAAAAAABWluZGV4AAAAAAAH0AAAAAVJbmRleAAAAAAAAAA="]),
      options
    );
  }

   static deploy<T = Client>(args: { index: Index }, options: MethodOptions & Omit<ContractClientOptions, 'contractId'> & { salt?: Uint8Array; address?: string; } & ({ wasmHash: Uint8Array | string; format?: "hex" | "base64"; externalRef?: never; } | { externalRef: ExternalExecutableRef; wasmHash?: never; format?: never; })): Promise<AssembledTransaction<T>> {
    return ContractClient.deploy(args, options);
  }
  public readonly fromJson = {
    index : this.txFromJson<Index>,  record : this.txFromJson<Result<null, Error>>,  term_rate : this.txFromJson<Result<TermRate, Error>>,  last_auction : this.txFromJson<Entry | null>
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
   * Build a topics filter row for the "Recorded" event, for use in `Api.EventFilter.topics` when calling `server.getEvents`. Omitted fields match any value.
   */
  recordedEventFilter(topicValues?: { term_days?: number }): string[] {
    return this.spec.eventTopicFilter("Recorded", topicValues);
  }
}