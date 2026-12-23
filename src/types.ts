import type { Timestamp } from 'firebase/firestore';

export type UserRole = 'student' | 'counselor' | 'admin';
export type Campus = 'Jakarta';
export type FocusArea =
  | 'Academic'
  | 'Career & University'
  | 'Personal Wellbeing'
  | 'Peer & Family'
  | 'Special Needs Support';
export type SessionStatus =
  | 'pending'
  | 'confirmed'
  | 'rescheduled'
  | 'completed'
  | 'cancelled';
export type ReminderLeadMinutes = 15 | 60 | 1440;
export type NotificationType =
  | 'reminder'
  | 'urgent_request'
  | 'booking_created'
  | 'status_update'
  | 'message';

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  role: UserRole;
  campus: Campus;
  gradeOrTitle: string;
  specialty: string;
  bio: string;
  photoURL: string;
  reminderLeadMinutes: ReminderLeadMinutes;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface DirectoryEntry {
  uid: string;
  displayName: string;
  role: UserRole;
  campus: Campus;
  gradeOrTitle: string;
  specialty: string;
  bio: string;
  room: string;
  photoURL: string;
  isTeamDesk: boolean;
  updatedAt?: Timestamp;
}

export interface AvailabilitySlot {
  id: string;
  counselorId: string;
  dayOfWeek: number; // 1 = Mon ... 5 = Fri
  startTime: string; // HH:mm
  endTime: string; // HH:mm
  campus: Campus;
  active: boolean;
  updatedAt?: Timestamp;
}

export interface BookedSlot {
  id: string;
  counselorId: string;
  date: string; // YYYY-MM-DD
  startTime: string;
  endTime: string;
  sessionId: string;
  bookedByUid: string;
  createdAt?: Timestamp;
}

export interface CounselingSession {
  id: string;
  studentId: string;
  studentName: string;
  studentGrade: string;
  counselorId: string;
  counselorName: string;
  campus: Campus;
  room: string;
  focusArea: FocusArea;
  date: string; // YYYY-MM-DD
  startTime: string;
  endTime: string;
  status: SessionStatus;
  isUrgent: boolean;
  urgentReason: string;
  studentNote: string;
  counselorResponse: string;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface SessionNote {
  id: string;
  sessionId: string;
  studentId: string;
  authorId: string;
  authorName: string;
  authorRole: 'counselor' | 'admin';
  summary: string;
  followUpPlan: string;
  nextCheckInDate: string;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface Conversation {
  id: string;
  studentId: string;
  studentName: string;
  counselorId: string;
  counselorName: string;
  sessionId: string;
  subject: string;
  isTeamDesk: boolean;
  lastMessage: string;
  lastMessageAt?: Timestamp;
  unreadByStudent: number;
  unreadByCounselor: number;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface ChatMessage {
  id: string;
  senderId: string;
  senderName: string;
  senderRole: UserRole;
  body: string;
  createdAt: Timestamp;
}

export interface NotificationItem {
  id: string;
  recipientId: string;
  targetScope: 'user' | 'counselors';
  type: NotificationType;
  title: string;
  body: string;
  relatedSessionId: string;
  relatedConversationId: string;
  isRead: boolean;
  scheduledFor: string;
  createdAt: Timestamp;
}

export type AppView =
  | 'overview'
  | 'book'
  | 'sessions'
  | 'messages'
  | 'availability'
  | 'notifications'
  | 'admin'
  | 'settings';
