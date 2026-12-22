import type {
  Account,
  AuctionDetail,
  AuctionStatus,
  AuctionSummary,
  Calendar,
  Market,
  Page,
  Rate,
  Sale,
  Series,
  Status,
} from "../domain/schemas.js";

export interface PageRequest {
  limit: number;
  cursor?: string | undefined;
}

export interface Reads {
  auctions(
    request: PageRequest & { status?: AuctionStatus | undefined }
  ): Promise<Page<AuctionSummary>>;
  auction(id: number): Promise<AuctionDetail | null>;
  rates(termDays: number, request: PageRequest): Promise<Page<Rate>>;
  account(address: string): Promise<Account>;
  series(id: number): Promise<Series | null>;
  sales(request: PageRequest & { open?: boolean | undefined }): Promise<Page<Sale>>;
  calendars(): Promise<Calendar[]>;
  markets(): Promise<Market[]>;
  status(): Promise<Status>;
  alive(): Promise<boolean>;
}
