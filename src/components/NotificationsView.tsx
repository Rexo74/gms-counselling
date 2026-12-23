import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  Calendar,
  CheckCheck,
  Clock,
  MessageSquare,
} from 'lucide-react';
import { REMINDER_OPTIONS } from '../lib/constants';
import { formatRelativeTime } from '../lib/dates';
import {
  getTimestampMs,
  markAllNotificationsRead,
  markNotificationRead,
} from '../services/firestoreService';
import type {
  NotificationItem,
  ReminderLeadMinutes,
  UserProfile,
} from '../types';

type NotifTab = 'all' | 'unread' | 'reminders' | 'alerts';

interface NotificationsViewProps {
  user: UserProfile;
  notifications: NotificationItem[];
  onOpenSession: (sessionId: string) => void;
  onOpenConversation: (conversationId: string) => void;
  onUpdateLeadTime: (lead: ReminderLeadMinutes) => Promise<void>;
  onToast: (tone: 'success' | 'error' | 'info', text: string) => void;
}

export function NotificationsView({
  user,
  notifications,
  onOpenSession,
  onOpenConversation,
  onUpdateLeadTime,
  onToast,
}: NotificationsViewProps) {
  const [tab, setTab] = useState<NotifTab>('all');
  const [savingLead, setSavingLead] = useState(false);

  const filtered = useMemo(() => {
    return notifications.filter((n) => {
      if (tab === 'unread') return !n.isRead;
      if (tab === 'reminders') return n.type === 'reminder';
      if (tab === 'alerts')
        return (
          n.type === 'urgent_request' ||
          n.type === 'booking_created' ||
          n.type === 'status_update'
        );
      return true;
    });
  }, [notifications, tab]);

  const unreadIds = notifications.filter((n) => !n.isRead).map((n) => n.id);

  async function handleMarkAll() {
    try {
      await markAllNotificationsRead(unreadIds);
      onToast('success', 'All notifications marked as read.');
    } catch {
      onToast('error', 'Could not update notifications.');
    }
  }

  async function handleClickItem(n: NotificationItem) {
    if (!n.isRead) {
      await markNotificationRead(n.id);
    }
    if (n.relatedConversationId) {
      onOpenConversation(n.relatedConversationId);
    } else if (n.relatedSessionId) {
      onOpenSession(n.relatedSessionId);
    }
  }

  async function handleLeadChange(val: ReminderLeadMinutes) {
    setSavingLead(true);
    try {
      await onUpdateLeadTime(val);
      onToast('success', 'Automated reminder lead time updated.');
    } catch {
      onToast('error', 'Could not save reminder preference.');
    } finally {
      setSavingLead(false);
    }
  }

  function renderIcon(type: NotificationItem['type']) {
    if (type === 'urgent_request') {
      return <AlertTriangle className="w-4 h-4 text-[var(--color-urgent)] shrink-0 mt-0.5" />;
    }
    if (type === 'reminder') {
      return <Clock className="w-4 h-4 text-[var(--color-pending)] shrink-0 mt-0.5" />;
    }
    if (type === 'message') {
      return <MessageSquare className="w-4 h-4 text-[var(--color-sanctuary)] shrink-0 mt-0.5" />;
    }
    return <Calendar className="w-4 h-4 text-[var(--color-sanctuary)] shrink-0 mt-0.5" />;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h2 className="font-display text-3xl font-normal text-[var(--color-ink)] mb-1">
            Reminders & notification center
          </h2>
          <p className="text-sm text-[var(--color-ink-muted)]">
            Automated in-app session reminders, booking updates, urgent triage alerts, and chat
            notifications.
          </p>
        </div>

        {unreadIds.length > 0 && (
          <button
            type="button"
            onClick={handleMarkAll}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[var(--color-border-stone)] bg-[var(--color-surface)] text-xs font-medium text-[var(--color-ink-secondary)] hover:bg-[var(--color-surface-warm)] cursor-pointer whitespace-nowrap shrink-0"
          >
            <CheckCheck className="w-3.5 h-3.5" />
            Mark all read ({unreadIds.length})
          </button>
        )}
      </div>

      {/* Inline Automated Reminder Timing Selector */}
      <div className="bg-[var(--color-surface-sage)] border border-[var(--color-border-stone)] rounded-2xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <p className="text-sm font-semibold text-[var(--color-ink)]">
            Automated reminder timing
          </p>
          <p className="text-xs text-[var(--color-ink-secondary)] mt-0.5">
            In-app reminders are automatically triggered before every confirmed or rescheduled
            session.
          </p>
        </div>
        <div className="inline-flex items-center gap-1 p-1 bg-[var(--color-surface)] border border-[var(--color-border-stone)] rounded-lg shrink-0">
          {REMINDER_OPTIONS.map((opt) => {
            const active = user.reminderLeadMinutes === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                disabled={savingLead}
                onClick={() => handleLeadChange(opt.value)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  active
                    ? 'bg-[var(--color-sanctuary)] text-white'
                    : 'text-[var(--color-ink-secondary)] hover:text-[var(--color-ink)]'
                }`}
              >
                {opt.short}
              </button>
            );
          })}
        </div>
      </div>

      {/* Filter tabs */}
      <div className="inline-flex items-center gap-1 p-1 bg-[var(--color-surface-warm)] rounded-lg">
        {(
          [
            { id: 'all', label: 'All' },
            { id: 'unread', label: `Unread (${unreadIds.length})` },
            { id: 'reminders', label: 'Reminders' },
            { id: 'alerts', label: 'Bookings & triage' },
          ] as { id: NotifTab; label: string }[]
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
              tab === t.id
                ? 'bg-[var(--color-surface)] text-[var(--color-ink)] shadow-xs'
                : 'text-[var(--color-ink-muted)] hover:text-[var(--color-ink)]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Notification Feed */}
      <div className="bg-[var(--color-surface)] border border-[var(--color-border-stone)] rounded-2xl overflow-hidden">
        {filtered.length === 0 ? (
          <div className="py-12 px-6 text-center">
            <Bell className="w-6 h-6 text-[var(--color-ink-muted)] mx-auto mb-3" />
            <p className="text-sm font-medium text-[var(--color-ink)] mb-1">
              No notifications in this view
            </p>
            <p className="text-xs text-[var(--color-ink-muted)]">
              You will see reminders and status updates right here as sessions progress.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-[var(--color-border-stone)]">
            {filtered.map((n) => (
              <div
                key={n.id}
                onClick={() => handleClickItem(n)}
                className={`px-5 py-4 flex items-start gap-3.5 transition-colors cursor-pointer ${
                  n.isRead
                    ? 'hover:bg-[var(--color-canvas)]'
                    : 'bg-[var(--color-sanctuary-soft)]/45 hover:bg-[var(--color-sanctuary-soft)]/70'
                }`}
              >
                {renderIcon(n.type)}
                <div className="min-w-0 flex-1">
                  <div className="flex items-start justify-between gap-3">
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
                  <p className="text-xs text-[var(--color-ink-muted)] mt-1 leading-relaxed">
                    {n.body}
                  </p>
                  <p className="text-[11px] text-[var(--color-sanctuary)] mt-1.5 font-medium">
                    {n.type === 'reminder'
                      ? 'Automated reminder'
                      : n.type === 'urgent_request'
                        ? 'Priority triage alert'
                        : n.relatedConversationId
                          ? 'Open private chat'
                          : 'View session'}
                    {!n.isRead ? ' · Unread' : ''}
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
