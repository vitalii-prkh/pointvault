import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  Query,
} from '@nestjs/common';
import {
  ApiAcceptedResponse,
  ApiBadRequestResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiTags,
} from '@nestjs/swagger';
import { ActivityService } from './activity.service.js';
import { CheckInDto } from './dto/check-in.dto.js';
import { PurchaseDto } from './dto/purchase.dto.js';
import { ActivityAcceptedResponseDto } from './dto/activity-accepted-response.dto.js';
import { ActivityEventResponseDto } from './dto/activity-event-response.dto.js';
import { ListActivityQueryDto } from './dto/list-activity-query.dto.js';

@ApiTags('activity')
@Controller('activity')
export class ActivityController {
  constructor(private readonly activity: ActivityService) {}

  @Get()
  @ApiOkResponse({ type: ActivityEventResponseDto, isArray: true })
  @ApiBadRequestResponse({ description: 'memberId is missing or not a UUID' })
  latest(
    @Query() query: ListActivityQueryDto,
  ): Promise<ActivityEventResponseDto[]> {
    return this.activity.latest(query);
  }

  @Post('check-in')
  @HttpCode(HttpStatus.ACCEPTED)
  @ApiAcceptedResponse({ type: ActivityAcceptedResponseDto })
  @ApiBadRequestResponse({ description: 'Validation failed' })
  checkIn(@Body() dto: CheckInDto): Promise<ActivityAcceptedResponseDto> {
    return this.activity.checkIn(dto);
  }

  @Post('purchase')
  @HttpCode(HttpStatus.ACCEPTED)
  @ApiAcceptedResponse({ type: ActivityAcceptedResponseDto })
  @ApiBadRequestResponse({ description: 'Validation failed' })
  @ApiNotFoundResponse({ description: 'Member has no wallet' })
  purchase(@Body() dto: PurchaseDto): Promise<ActivityAcceptedResponseDto> {
    return this.activity.purchase(dto);
  }
}
