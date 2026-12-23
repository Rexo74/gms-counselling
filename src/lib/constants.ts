import type { Campus, DirectoryEntry, FocusArea, ReminderLeadMinutes } from '../types';

export const ADMIN_EMAIL = 'rizkyraidensaputra@gmail.com';
export const SCHOOL_CAMPUS: Campus = 'Jakarta';
export const SCHOOL_NAME = 'Global Mandiri School Jakarta';
export const HERO_IMAGE = '/src/assets/images/hero_counseling_sanctuary_1798033901241.jpg';

export const FOCUS_AREAS: FocusArea[] = [
  'Academic',
  'Career & University',
  'Personal Wellbeing',
  'Peer & Family',
  'Special Needs Support',
];

export const REMINDER_OPTIONS: { value: ReminderLeadMinutes; label: string; short: string }[] = [
  { value: 1440, label: '24 hours before session', short: '24h before' },
  { value: 60, label: '1 hour before session', short: '1h before' },
  { value: 15, label: '15 minutes before session', short: '15m before' },
];

export const DEFAULT_TIME_SLOTS: { startTime: string; endTime: string }[] = [
  { startTime: '08:30', endTime: '09:15' },
  { startTime: '09:30', endTime: '10:15' },
  { startTime: '10:45', endTime: '11:30' },
  { startTime: '13:00', endTime: '13:45' },
  { startTime: '14:00', endTime: '14:45' },
  { startTime: '15:00', endTime: '15:45' },
];

export const WEEKDAYS: { dayOfWeek: number; short: string; label: string }[] = [
  { dayOfWeek: 1, short: 'Mon', label: 'Monday' },
  { dayOfWeek: 2, short: 'Tue', label: 'Tuesday' },
  { dayOfWeek: 3, short: 'Wed', label: 'Wednesday' },
  { dayOfWeek: 4, short: 'Thu', label: 'Thursday' },
  { dayOfWeek: 5, short: 'Fri', label: 'Friday' },
];

export const GMS_COUNSELOR_ROSTER: Omit<DirectoryEntry, 'updatedAt'>[] = [
  {
    uid: 'counselor_nadia',
    displayName: 'Nadia Pratama, M.Psi.',
    role: 'counselor',
    campus: 'Jakarta',
    gradeOrTitle: 'Teacher & Lead Counselor',
    specialty: 'Personal Wellbeing & Peer Support',
    bio: 'Homeroom teacher and school counselor supporting Junior and Senior High students at our Jakarta campus through stress, friendships, and emotional balance.',
    room: 'Sanctuary Room 2A · Jakarta Campus',
    photoURL: '/src/assets/images/counselor_nadia_1798033907044.jpg',
    isTeamDesk: true,
  },
  {
    uid: 'counselor_bagas',
    displayName: 'Bagas Mahendra, S.Pd.',
    role: 'counselor',
    campus: 'Jakarta',
    gradeOrTitle: 'Teacher & Career Advisor',
    specialty: 'University Pathways & Study Skills',
    bio: 'Faculty mentor and counselor guiding Global Mandiri Jakarta students through Kurikulum Merdeka subjects, university applications, and study routines.',
    room: 'Guidance Suite 104 · Jakarta Campus',
    photoURL: '/src/assets/images/counselor_bagas_1798033902058.jpg',
    isTeamDesk: true,
  },
  {
    uid: 'counselor_clara',
    displayName: 'Clara Wijaya, M.Ed.',
    role: 'counselor',
    campus: 'Jakarta',
    gradeOrTitle: 'SNC Teacher & Specialist',
    specialty: 'Special Needs & Family Care',
    bio: 'Educator and inclusive support counselor at Global Mandiri Jakarta’s Special Needs Center, partnering with students and families on tailored learning plans.',
    room: 'SNC Reflection Room · Jakarta Campus',
    photoURL: '/src/assets/images/counselor_clara_1798033902944.jpg',
    isTeamDesk: true,
  },
];

export const MAX_LIMITS = {
  displayName: 100,
  gradeOrTitle: 80,
  specialty: 100,
  bio: 400,
  room: 80,
  urgentReason: 400,
  studentNote: 800,
  counselorResponse: 600,
  noteSummary: 2000,
  followUpPlan: 1000,
  chatSubject: 140,
  chatMessage: 2000,
};

export const STATUS_META: Record<
  string,
  { label: string; className: string; dotColor: string }
> = {
  pending: {
    label: 'Pending review',
    className: 'text-[var(--color-pending)]',
    dotColor: 'bg-[var(--color-pending)]',
  },
  confirmed: {
    label: 'Confirmed',
    className: 'text-[var(--color-confirmed)]',
    dotColor: 'bg-[var(--color-confirmed)]',
  },
  rescheduled: {
    label: 'Rescheduled',
    className: 'text-[var(--color-pending)]',
    dotColor: 'bg-[var(--color-pending)]',
  },
  completed: {
    label: 'Completed',
    className: 'text-[var(--color-ink-muted)]',
    dotColor: 'bg-[var(--color-ink-muted)]',
  },
  cancelled: {
    label: 'Cancelled',
    className: 'text-[var(--color-urgent)]',
    dotColor: 'bg-[var(--color-urgent)]',
  },
};

export function getRoleLabel(role: string): string {
  if (role === 'admin') return 'Admin';
  if (role === 'counselor' || role === 'teacher') return 'Counselor / Teacher';
  return 'Student';
}
