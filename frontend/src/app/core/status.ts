import { AttendanceStatus } from '../models/rto.models';

export interface StatusMeta {
  label: string;
  short: string;
  icon: string;
  /** CSS custom-property prefix: --office, --event, --leave */
  tone: 'office' | 'event' | 'leave';
  describe: (isRtoDay: boolean) => string;
}

export const STATUS_META: Record<AttendanceStatus, StatusMeta> = {
  IN_OFFICE: {
    label: 'In Office', short: 'Office', icon: '🏢', tone: 'office',
    describe: rto => (rto ? 'Counts toward your RTO days' : 'Bonus day, counts toward RTO'),
  },
  BUSINESS_EVENT: {
    label: 'Business Event', short: 'Event', icon: '💼', tone: 'event',
    describe: () => 'Offsite, client visit or company event, counts like office',
  },
  APPROVED_ABSENCE: {
    label: 'Approved Leave', short: 'Leave', icon: '🌴', tone: 'leave',
    describe: rto => (rto ? 'Excused, removed from expected days' : 'Recorded, no RTO impact on Mon/Fri'),
  },
};

export const STATUS_ORDER: AttendanceStatus[] = ['IN_OFFICE', 'BUSINESS_EVENT', 'APPROVED_ABSENCE'];

export type ComplianceTier = { label: string; color: string };

/** Company bands: 85%+ on track, 80–84% needs attention, below 80% at risk. */
export function complianceTier(pct: number | null): ComplianceTier {
  if (pct === null) return { label: 'Not started', color: 'var(--muted)' };
  if (pct >= 85) return { label: 'On track', color: 'var(--ok)' };
  if (pct >= 80) return { label: 'Needs attention', color: 'var(--warn)' };
  return { label: 'At risk', color: 'var(--risk)' };
}
