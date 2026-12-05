import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsOptional, IsUUID, Max, Min } from 'class-validator';

/**
 * Cursor pagination: pass the previous page's `nextCursor` to get the next page.
 */
export class PageQueryDto {
  /**
   * Page size
   * */
  @ApiPropertyOptional({ type: 'integer', default: 20 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit: number = 20;

  /**
   * `nextCursor` from the previous page
   * */
  @IsOptional()
  @IsUUID()
  cursor?: string;
}
