import type { CaseStatus } from '@/types/domain';

export function outcomeToStatus(outcome: 'accepted' | 'rejected' | 'failed' | 'quarantined'): CaseStatus {
  if (outcome === 'accepted') return 'completed';
  if (outcome === 'quarantined') return 'quarantined';
  if (outcome === 'failed') return 'failed';
  return 'rejected';
}
