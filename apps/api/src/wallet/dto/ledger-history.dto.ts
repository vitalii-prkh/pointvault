import { ApiProperty } from '@nestjs/swagger';
import { LedgerEntryResponseDto } from './ledger-entry-response.dto.js';

export class LedgerHistoryItemDto extends LedgerEntryResponseDto {
  /**
   * The earn reason or the redeemed reward id
   * */
  description!: string;
}
export class LedgerHistoryPageDto {
  items!: LedgerHistoryItemDto[];

  /**
   * Pass as `cursor` to get the next page; null on the last page
   * */
  @ApiProperty({ type: String, nullable: true })
  nextCursor!: string | null;
}
