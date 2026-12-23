import React from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Bell,
  Calendar,
  Clock,
  MessageSquare,
} from 'lucide-react';
import { STATUS_META } from '../lib/constants';
import {
  formatReadableDate,
  formatRelativeTime,
  formatTimeRemaining,
  parseSessionDateTime,
} from '../lib/dates';
import { getTimestampMs } from '../services/firestoreService';
import type {
  AppView,
  CounselingSession,
  DirectoryEntry,
  NotificationItem,
  UserProfile,
} from '../types';
import { Avatar } from './Avatar';

interface OverviewViewProps {
  user: UserProfile;
  sessions: CounselingSession[];
  counselors: DirectoryEntry[];
  notifications: NotificationItem[];
  onNavigate: (view: AppView) => void;
  onSelectSession: (session: CounselingSession) => void;
  onStartChat: (counselor: DirectoryEntry) => void;
  onBookWithCounselor: (counselorId: string) => void;
}

export function OverviewView({
  user,
  sessions,
  counselors,
  notifications,
  onNavigate,
  onSelectSession,
  onStartChat,
  onBookWithCounselor,
}: OverviewViewProps) {
  const activeSessions = sessions.filter(
    (s) => s.status === 'pending' || s.status === 'confirmed' || s.status === 'rescheduled',
  );
  const confirmedUpcoming = sessions
    .filter((s) => s.status === 'confirmed' || s.status === 'rescheduled')
    .filter((s) => parseSessionDateTime(s.date, s.startTime).getTime() > Date.now())
    .sort(
      (a, b) =>
        parseSessionDateTime(a.date, a.startTime).getTime() -
        parseSessionDateTime(b.date, b.startTime).getTime(),
    );

  const urgentPending = activeSessions.filter((s) => s.isUrgent);
  const pendingCount = sessions.filter((s) => s.status === 'pending').length;
  const unreadNotifs = notifications.filter((n) => !n.isRead);
  const nextSession = confirmedUpcoming[0] ?? null;

  const firstName = user.displayName.split(/\s+/)[0] || user.displayName;
  const isStaff = user.role !== 'student';

  return (
    <div className="space-y-8">
      {/* Greeting header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs text-[var(--color-ink-muted)] mb-1">
            {new Date().toLocaleDateString('en-US', {
              weekday: 'long',
              month: 'long',
              day: 'numeric',
            })}
            {' · '}
            {user.gradeOrTitle || (isStaff ? 'Counselor / Teacher' : 'Global Mandiri Jakarta Student')}
          </p>
          <h2 className="font-display text-3xl font-normal text-[var(--color-ink)] text-balance">
            Good to see you, {firstName}.
          </h2>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          {user.role === 'student' ? (
            <button
              type="button"
              onClick={() => onNavigate('book')}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[var(--color-sanctuary)] hover:bg-[var(--color-sanctuary-hover)] text-white text-sm font-medium transition-colors whitespace-nowrap cursor-pointer"
            >
              <Calendar className="w-4 h-4" />
              Book session
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onNavigate('sessions')}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[var(--color-sanctuary)] hover:bg-[var(--color-sanctuary-hover)] text-white text-sm font-medium transition-colors whitespace-nowrap cursor-pointer"
            >
              Review queue
              <ArrowRight className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Urgent triage banner for staff */}
      {isStaff && urgentPending.length > 0 && (
        <div className="bg-[var(--color-urgent-bg)] border border-[var(--color-border-stone)] rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-[var(--color-urgent)] shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-semibold text-[var(--color-urgent)]">
                {urgentPending.length} urgent counseling request
                {urgentPending.length === 1 ? '' : 's'} needing priority triage
              </p>
              <p className="text-xs text-[var(--color-ink-secondary)] mt-0.5">
                {urgentPending[0].studentName} · {urgentPending[0].focusArea} ·{' '}
                {urgentPending[0].date} at {urgentPending[0].startTime}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onSelectSession(urgentPending[0])}
            className="px-4 py-2 rounded-lg bg-[var(--color-urgent)] text-white text-xs font-medium hover:opacity-90 transition-opacity whitespace-nowrap shrink-0 cursor-pointer"
          >
            Open urgent request
          </button>
        </div>
      )}

      {/* Calm flat 3-column metrics row */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
        <div className="bg-[var(--color-surface)] border border-[var(--color-border-stone)] rounded-2xl p-5">
          <p className="text-xs text-[var(--color-ink-muted)] mb-2">
            {isStaff ? 'Pending requests' : 'Active requests'}
          </p>
          <p className="font-mono text-2xl font-medium text-[var(--color-ink)] tabular-nums">
            {isStaff ? pendingCount : activeSessions.length}
          </p>
          <p className="text-xs text-[var(--color-ink-muted)] mt-1">
            {isStaff ? `${urgentPending.length} marked urgent` : 'Awaiting or confirmed'}
          </p>
        </div>

        <div className="bg-[var(--color-surface)] border border-[var(--color-border-stone)] rounded-2xl p-5">
          <p className="text-xs text-[var(--color-ink-muted)] mb-2">Confirmed upcoming</p>
          <p className="font-mono text-2xl font-medium text-[var(--color-ink)] tabular-nums">
            {confirmedUpcoming.length}
          </p>
          <p className="text-xs text-[var(--color-ink-muted)] mt-1">
            {nextSession
              ? formatTimeRemaining(parseSessionDateTime(nextSession.date, nextSession.startTime))
              : 'No sessions scheduled yet'}
          </p>
        </div>

        <div className="bg-[var(--color-surface)] border border-[var(--color-border-stone)] rounded-2xl p-5">
          <p className="text-xs text-[var(--color-ink-muted)] mb-2">Unread reminders</p>
          <p className="font-mono text-2xl font-medium text-[var(--color-ink)] tabular-nums">
            {unreadNotifs.length}
          </p>
          <p className="text-xs text-[var(--color-ink-muted)] mt-1">
            Lead time: {user.reminderLeadMinutes === 1440 ? '24h' : user.reminderLeadMinutes === 60 ? '1h' : '15m'} before
          </p>
        </div>
      </div>

      {/* Main 2-column content split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Next Session + Active Sessions List */}
        <div className="lg:col-span-7 space-y-6">
          <section className="bg-[var(--color-surface)] border border-[var(--color-border-stone)] rounded-2xl p-6">
            <div className="flex items-center justify-between mb-5">
              <h3 className="font-display text-xl font-normal text-[var(--color-ink)]">
                {isStaff ? 'Upcoming schedule' : 'Your next session'}
              </h3>
              <button
                type="button"
                onClick={() => onNavigate('sessions')}
                className="text-xs font-medium text-[var(--color-sanctuary)] hover:underline underline-offset-4 cursor-pointer"
              >
                View all
              </button>
            </div>

            {activeSessions.length === 0 ? (
              <div className="py-8 text-center">
                <Clock className="w-6 h-6 text-[var(--color-ink-muted)] mx-auto mb-3" />
                <p className="text-sm font-medium text-[var(--color-ink)] mb-1">
                  {isStaff ? 'No active sessions queued' : 'No counseling sessions yet'}
                </p>
                <p className="text-xs text-[var(--color-ink-muted)] mb-5 max-w-xs mx-auto">
                  {isStaff
                    ? 'New student requests and urgent triage flags will appear here automatically.'
                    : 'Choose a counselor and pick an open weekly time slot whenever you are ready to talk.'}
                </p>
                {user.role === 'student' && (
                  <button
                    type="button"
                    onClick={() => onNavigate('book')}
                    className="px-4 py-2 rounded-lg bg-[var(--color-sanctuary)] hover:bg-[var(--color-sanctuary-hover)] text-white text-xs font-medium transition-colors cursor-pointer"
                  >
                    Browse open slots
                  </button>
                )}
              </div>
            ) : (
              <div className="divide-y divide-[var(--color-border-stone)]">
                {activeSessions.slice(0, 4).map((s) => {
                  const meta = STATUS_META[s.status] || STATUS_META.pending;
                  return (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => onSelectSession(s)}
                      className="w-full py-3.5 first:pt-0 last:pb-0 flex items-center justify-between gap-4 text-left hover:opacity-80 transition-opacity cursor-pointer"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 text-sm font-medium text-[var(--color-ink)]">
                          <span className="truncate">
                            {isStaff ? s.studentName : s.counselorName}
                          </span>
                          {s.isUrgent && (
                            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--color-urgent)] shrink-0">
                              <AlertTriangle className="w-3 h-3" />
                              Urgent
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-[var(--color-ink-muted)] mt-0.5 truncate">
                          {s.focusArea} · Jakarta ·{' '}
                          <span className="font-mono tabular-nums">
                            {formatReadableDate(s.date)} at {s.startTime}
                          </span>
                        </p>
                      </div>
                      <span className={`text-xs font-medium whitespace-nowrap shrink-0 ${meta.className}`}>
                        {meta.label}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </section>

          {/* Student Counselor quick-access cards */}
          {user.role === 'student' && (
            <section className="bg-[var(--color-surface)] border border-[var(--color-border-stone)] rounded-2xl p-6">
              <div className="flex items-center justify-between mb-5">
                <h3 className="font-display text-xl font-normal text-[var(--color-ink)]">
                  Guidance team
                </h3>
                <button
                  type="button"
                  onClick={() => onNavigate('book')}
                  className="text-xs font-medium text-[var(--color-sanctuary)] hover:underline underline-offset-4 cursor-pointer"
                >
                  Open calendar
                </button>
              </div>
              <div className="divide-y divide-[var(--color-border-stone)]">
                {counselors
                  .filter((c) => c.role === 'counselor')
                  .slice(0, 3)
                  .map((c) => (
                    <div
                      key={c.uid}
                      className="py-4 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3.5 min-w-0">
                        <Avatar name={c.displayName} src={c.photoURL} size="md" />
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-[var(--color-ink)] truncate">
                            {c.displayName}
                          </p>
                          <p className="text-xs text-[var(--color-ink-muted)] truncate">
                            {c.specialty || c.gradeOrTitle}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => onStartChat(c)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--color-border-stone)] text-xs font-medium text-[var(--color-ink-secondary)] hover:bg-[var(--color-surface-warm)] transition-colors whitespace-nowrap cursor-pointer"
                        >
                          <MessageSquare className="w-3.5 h-3.5" />
                          Chat
                        </button>
                        <button
                          type="button"
                          onClick={() => onBookWithCounselor(c.uid)}
                          className="px-3 py-1.5 rounded-lg bg-[var(--color-sanctuary-soft)] text-[var(--color-sanctuary)] text-xs font-medium hover:bg-[var(--color-surface-sage)] transition-colors whitespace-nowrap cursor-pointer"
                        >
                          Book
                        </button>
                      </div>
                    </div>
                  ))}
              </div>
            </section>
          )}
        </div>

        {/* Right: Recent Reminders & Alerts */}
        <section className="lg:col-span-5 bg-[var(--color-surface)] border border-[var(--color-border-stone)] rounded-2xl p-6">
          <div className="flex items-center justify-between mb-5">
            <h3 className="font-display text-xl font-normal text-[var(--color-ink)]">
              Recent reminders
            </h3>
            <button
              type="button"
              onClick={() => onNavigate('notifications')}
              className="text-xs font-medium text-[var(--color-sanctuary)] hover:underline underline-offset-4 cursor-pointer"
            >
              Open inbox
            </button>
          </div>

          {notifications.length === 0 ? (
            <div className="py-8 text-center">
              <Bell className="w-5 h-5 text-[var(--color-ink-muted)] mx-auto mb-2.5" />
              <p className="text-sm font-medium text-[var(--color-ink)] mb-1">All caught up</p>
              <p className="text-xs text-[var(--color-ink-muted)]">
                Automated reminders and booking updates will appear here.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-[var(--color-border-stone)]">
              {notifications.slice(0, 5).map((n) => (
                <button
                  key={n.id}
                  type="button"
                  onClick={() => onNavigate('notifications')}
                  className="w-full py-3.5 first:pt-0 last:pb-0 text-left hover:opacity-80 transition-opacity cursor-pointer"
                >
                  <div className="flex items-start justify-between gap-2">
                    <p
                      className={`text-sm leading-snug ${
                        n.isRead
                          ? 'text-[var(--color-ink-secondary)] font-normal'
                          : 'text-[var(--color-ink)] font-semibold'
                      }`}
                    >
                      {n.title}
                    </p>
                    <span className="font-mono text-[11px] text-[var(--color-ink-muted)] whitespace-nowrap shrink-0 tabular-nums">
                      {formatRelativeTime(getTimestampMs(n.createdAt))}
                    </span>
                  </div>
                  <p className="text-xs text-[var(--color-ink-muted)] mt-1 line-clamp-2">
                    {n.body}
                  </p>
                </button>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
