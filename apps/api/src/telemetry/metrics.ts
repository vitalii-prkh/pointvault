import { metrics } from '@opentelemetry/api';

/**
 * Business metrics, exported to Application Insights as customMetrics. The meter comes from the global
 * provider that instrumentation.ts registers before the app loads; without it, these counters are no-ops.
 */
const meter = metrics.getMeter('pointvault');

export const rewardRedeemed = meter.createCounter('RewardRedeemed', {
  description: 'Points redeemed for rewards',
  unit: '{point}',
});

export const bonusAwarded = meter.createCounter('BonusAwarded', {
  description: 'Bonus points awarded for purchases',
  unit: '{point}',
});
