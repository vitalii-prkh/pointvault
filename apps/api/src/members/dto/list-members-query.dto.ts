import { IsOptional, IsString, Length } from 'class-validator';
import { PageQueryDto } from '../../common/dto/page-query.dto.js';

export class ListMembersQueryDto extends PageQueryDto {
  /**
   * Case-insensitive match on email or display name
   * */
  @IsOptional()
  @IsString()
  @Length(1, 100)
  search?: string;
}
