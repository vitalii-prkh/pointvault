import { ApiProperty } from '@nestjs/swagger';
import type { ActivityEventType } from '../schemas/activity-event.schema.js';

export class ActivityEventResponseDto {
  eventId!: string;

  @ApiProperty({
    enum: ['check-in', 'purchase'],
    enumName: 'ActivityEventType',
  })
  type!: ActivityEventType;
  memberId!: string;

  /**
   * Event-specific fields, e.g. `orderId`, `amountMinor` and `currency` for a purchase
   * */
  @ApiProperty({ type: 'object', additionalProperties: true })
  payload!: Record<string, unknown>;

  /**
   * Points awarded for this event, if any
   * */
  bonusPoints?: number;

  /**
   * ISO-8601 timestamp
   * */
  receivedAt!: string;
}
