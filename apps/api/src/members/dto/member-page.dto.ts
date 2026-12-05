import { ApiProperty } from '@nestjs/swagger';
import { MemberResponseDto } from './member-response.dto.js';

export class MemberSummaryDto extends MemberResponseDto {
  /**
   * Current wallet balance in points
   * */
  balance!: number;
}

export class MemberPageDto {
  items!: MemberSummaryDto[];

  /**
   * Pass as `cursor` to get the next page; null on the last page
   * */
  @ApiProperty({ type: String, nullable: true })
  nextCursor!: string | null;
}
