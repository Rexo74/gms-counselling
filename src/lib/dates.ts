export function toISODate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getMondayOfWeek(referenceDate: Date): Date {
  const d = new Date(referenceDate);
  d.setHours(0, 0, 0, 0);
  const day = d.getDay(); // 0 = Sun, 1 = Mon
  const diff = day === 0 ? -6 : 1 - day;
  d.setDate(d.getDate() + diff);
  return d;
}

export function getWeekDates(weekStartMonday: Date): {
  dateStr: string;
  dateObj: Date;
  dayOfWeek: number;
  dayShort: string;
  dayNum: string;
  monthShort: string;
}[] {
  const result = [];
  for (let i = 0; i < 5; i++) {
    const d = new Date(weekStartMonday);
    d.setDate(weekStartMonday.getDate() + i);
    result.push({
      dateStr: toISODate(d),
      dateObj: d,
      dayOfWeek: i + 1,
      dayShort: d.toLocaleDateString('en-US', { weekday: 'short' }),
      dayNum: String(d.getDate()),
      monthShort: d.toLocaleDateString('en-US', { month: 'short' }),
    });
  }
  return result;
}

export function formatReadableDate(dateStr: string): string {
  if (!dateStr) return '—';
  const [y, m, d] = dateStr.split('-').map(Number);
  const dateObj = new Date(y, (m || 1) - 1, d || 1);
  return dateObj.toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function formatShortDate(dateStr: string): string {
  if (!dateStr) return '—';
  const [y, m, d] = dateStr.split('-').map(Number);
  const dateObj = new Date(y, (m || 1) - 1, d || 1);
  return dateObj.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
  });
}

export function buildSlotKey(counselorId: string, dateStr: string, startTime: string): string {
  const cleanTime = startTime.replace(':', '');
  return `${counselorId}_${dateStr}_${cleanTime}`;
}

export function parseSessionDateTime(dateStr: string, startTime: string): Date {
  const [y, m, d] = dateStr.split('-').map(Number);
  const [hh, mm] = startTime.split(':').map(Number);
  return new Date(y, (m || 1) - 1, d || 1, hh || 0, mm || 0, 0, 0);
}

export function isSlotInPast(dateStr: string, startTime: string): boolean {
  return parseSessionDateTime(dateStr, startTime).getTime() <= Date.now();
}

export function formatRelativeTime(timestampMs: number): string {
  const diffSec = Math.round((Date.now() - timestampMs) / 1000);
  if (diffSec < 60) return 'Just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay < 7) return `${diffDay}d ago`;
  return new Date(timestampMs).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

export function formatTimeRemaining(targetDate: Date): string {
  const diffMs = targetDate.getTime() - Date.now();
  if (diffMs <= 0) return 'Now';
  const diffMin = Math.floor(diffMs / 60000);
  if (diffMin < 60) return `In ${diffMin} min`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `In ${diffHr} hr${diffHr === 1 ? '' : 's'}`;
  const diffDay = Math.floor(diffHr / 24);
  return `In ${diffDay} day${diffDay === 1 ? '' : 's'}`;
}

export function sanitizeId(raw: string): string {
  return raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120);
}
