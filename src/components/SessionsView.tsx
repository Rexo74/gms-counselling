import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Lock,
  MessageSquare,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { DEFAULT_TIME_SLOTS, MAX_LIMITS, STATUS_META } from '../lib/constants';
import { formatReadableDate, formatRelativeTime } from '../lib/dates';
import {
  cancelSessionAsStudent,
  deleteSessionNote,
  fetchSessionNotes,
  getTimestampMs,
  saveSessionNote,
  updateSessionAsCounselor,
} from '../services/firestoreService';
import type {
  CounselingSession,
  DirectoryEntry,
  SessionNote,
  SessionStatus,
  UserProfile,
} from '../types';

type FilterTab = 'all' | 'urgent' | 'pending' | 'confirmed' | 'completed';

interface SessionsViewProps {
  user: UserProfile;
  sessions: CounselingSession[];
  counselors: DirectoryEntry[];
  selectedSessionId: string | null;
  onSelectSessionId: (id: string | null) => void;
  onOpenChatWithCounselor: (counselor: DirectoryEntry, session?: CounselingSession) => void;
  onToast: (tone: 'success' | 'error' | 'info', text: string) => void;
}

export function SessionsView({
  user,
  sessions,
  counselors,
  selectedSessionId,
  onSelectSessionId,
  onOpenChatWithCounselor,
  onToast,
}: SessionsViewProps) {
  const isStaff = user.role === 'counselor' || user.role === 'admin';
  const isCounselor = isStaff;
  const isAdmin = user.role === 'admin';

  const [filter, setFilter] = useState<FilterTab>(isStaff ? 'all' : 'all');
  const [searchQuery, setSearchQuery] = useState('');

  const selectedSession = useMemo(
    () => sessions.find((s) => s.id === selectedSessionId) || null,
    [sessions, selectedSessionId],
  );

  // Staff triage editor state
  const [responseNote, setResponseNote] = useState('');
  const [reschedDate, setReschedDate] = useState('');
  const [reschedSlot, setReschedSlot] = useState('');
  const [showReschedule, setShowReschedule] = useState(false);
  const [actionBusy, setActionBusy] = useState(false);

  // Confidential Staff-Only Session Notes state (never loaded for students)
  const [notes, setNotes] = useState<SessionNote[]>([]);
  const [notesLoading, setNotesLoading] = useState(false);
  const [noteSummary, setNoteSummary] = useState('');
  const [noteFollowUp, setNoteFollowUp] = useState('');
  const [noteNextCheckIn, setNoteNextCheckIn] = useState('');
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [noteSaving, setNoteSaving] = useState(false);

  useEffect(() => {
    if (!selectedSession) return;
    setResponseNote(selectedSession.counselorResponse || '');
    setReschedDate(selectedSession.date);
    setReschedSlot(`${selectedSession.startTime}|${selectedSession.endTime}`);
    setShowReschedule(false);
    setNoteSummary('');
    setNoteFollowUp('');
    setNoteNextCheckIn('');
    setEditingNoteId(null);

    if (isStaff) {
      setNotesLoading(true);
      fetchSessionNotes(selectedSession.id)
        .then((res) => setNotes(res))
        .catch(() => onToast('error', 'Unable to load private session notes.'))
        .finally(() => setNotesLoading(false));
    } else {
      setNotes([]);
    }
  }, [selectedSession?.id, isStaff]);

  const filteredSessions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return sessions
      .filter((s) => {
        if (filter === 'urgent') return s.isUrgent && s.status !== 'cancelled' && s.status !== 'completed';
        if (filter === 'pending') return s.status === 'pending';
        if (filter === 'confirmed') return s.status === 'confirmed' || s.status === 'rescheduled';
        if (filter === 'completed') return s.status === 'completed' || s.status === 'cancelled';
        return true;
      })
      .filter((s) => {
        if (!q) return true;
        return (
          s.studentName.toLowerCase().includes(q) ||
          s.counselorName.toLowerCase().includes(q) ||
          s.focusArea.toLowerCase().includes(q) ||
          (s.room || '').toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        // Always prioritize urgent active items first for staff
        if (isStaff) {
          const aUrg = a.isUrgent && (a.status === 'pending' || a.status === 'confirmed');
          const bUrg = b.isUrgent && (b.status === 'pending' || b.status === 'confirmed');
          if (aUrg !== bUrg) return aUrg ? -1 : 1;
        }
        return `${a.date} ${a.startTime}`.localeCompare(`${b.date} ${b.startTime}`);
      });
  }, [sessions, filter, searchQuery, isStaff]);

  async function handleCounselorStatus(nextStatus: SessionStatus) {
    if (!selectedSession || !isCounselor) return;
    setActionBusy(true);
    try {
      const [startTime, endTime] = reschedSlot.split('|');
      await updateSessionAsCounselor({
        session: selectedSession,
        status: nextStatus,
        counselorResponse: responseNote,
        ...(nextStatus === 'rescheduled'
          ? { date: reschedDate, startTime, endTime }
          : {}),
      });
      setShowReschedule(false);
      onToast('success', `Session marked as ${nextStatus}. Student has been notified.`);
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Update failed.');
    } finally {
      setActionBusy(false);
    }
  }

  async function handleStudentCancel() {
    if (!selectedSession) return;
    setActionBusy(true);
    try {
      await cancelSessionAsStudent(selectedSession);
      onToast('info', 'Session cancelled and slot released.');
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Could not cancel session.');
    } finally {
      setActionBusy(false);
    }
  }

  async function handleSaveNote(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedSession || !isStaff || !noteSummary.trim()) return;
    setNoteSaving(true);
    try {
      await saveSessionNote({
        existingNoteId: editingNoteId || undefined,
        session: selectedSession,
        author: user,
        summary: noteSummary,
        followUpPlan: noteFollowUp,
        nextCheckInDate: noteNextCheckIn,
      });
      const updated = await fetchSessionNotes(selectedSession.id);
      setNotes(updated);
      setNoteSummary('');
      setNoteFollowUp('');
      setNoteNextCheckIn('');
      setEditingNoteId(null);
      onToast('success', 'Private staff note saved.');
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Could not save private note.');
    } finally {
      setNoteSaving(false);
    }
  }

  async function handleDeleteNote(noteId: string) {
    if (!selectedSession) return;
    try {
      await deleteSessionNote(noteId);
      setNotes((prev) => prev.filter((n) => n.id !== noteId));
      onToast('info', 'Staff note removed.');
    } catch {
      onToast('error', 'Unable to remove note.');
    }
  }

  const tabs: { id: FilterTab; label: string; count: number }[] = [
    { id: 'all', label: 'All', count: sessions.length },
    {
      id: 'urgent',
      label: 'Urgent',
      count: sessions.filter((s) => s.isUrgent && s.status !== 'cancelled' && s.status !== 'completed').length,
    },
    { id: 'pending', label: 'Pending', count: sessions.filter((s) => s.status === 'pending').length },
    {
      id: 'confirmed',
      label: 'Confirmed',
      count: sessions.filter((s) => s.status === 'confirmed' || s.status === 'rescheduled').length,
    },
    {
      id: 'completed',
      label: 'Past',
      count: sessions.filter((s) => s.status === 'completed' || s.status === 'cancelled').length,
    },
  ];

  const isTerminal =
    selectedSession?.status === 'completed' || selectedSession?.status === 'cancelled';

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h2 className="font-display text-3xl font-normal text-[var(--color-ink)] mb-1">
            {isStaff ? 'Sessions & priority triage' : 'My counseling sessions'}
          </h2>
          <p className="text-sm text-[var(--color-ink-muted)]">
            {isStaff
              ? 'Review incoming student requests, prioritize urgent flags, and keep confidential staff notes.'
              : 'Track your pending, confirmed, and past counseling appointments.'}
          </p>
        </div>
      </div>

      {/* Filter bar + Search */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="inline-flex flex-wrap items-center gap-1 p-1 bg-[var(--color-surface-warm)] rounded-lg self-start">
          {tabs.map((tab) => {
            const active = filter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  active
                    ? 'bg-[var(--color-surface)] text-[var(--color-ink)] shadow-xs'
                    : 'text-[var(--color-ink-muted)] hover:text-[var(--color-ink)]'
                }`}
              >
                {tab.label}
                <span className="ml-1.5 font-mono tabular-nums text-[11px] opacity-75">
                  {tab.count}
                </span>
              </button>
            );
          })}
        </div>

        <div className="relative w-full md:w-64">
          <Search className="w-4 h-4 text-[var(--color-ink-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search name, focus, room..."
            className="w-full pl-9 pr-3 py-2 rounded-lg border border-[var(--color-border-stone)] bg-[var(--color-surface)] text-xs text-[var(--color-ink)] focus:outline-none focus:border-[var(--color-sanctuary)]"
          />
        </div>
      </div>

      {/* Clean single-elevation tabular schedule list */}
      <div className="bg-[var(--color-surface)] border border-[var(--color-border-stone)] rounded-2xl overflow-hidden">
        {filteredSessions.length === 0 ? (
          <div className="py-12 px-6 text-center">
            <p className="text-sm font-medium text-[var(--color-ink)] mb-1">
              No matching sessions
            </p>
            <p className="text-xs text-[var(--color-ink-muted)]">
              Try changing your filter tab or clearing the search field.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[var(--color-border-stone)] bg-[var(--color-canvas)]/60 text-xs font-medium text-[var(--color-ink-muted)]">
                  <th className="py-3 px-5">{isStaff ? 'Student' : 'Counselor'}</th>
                  <th className="py-3 px-4">Focus area</th>
                  <th className="py-3 px-4">Date & time</th>
                  <th className="py-3 px-4">Room</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--color-border-stone)] text-sm">
                {filteredSessions.map((s) => {
                  const meta = STATUS_META[s.status] || STATUS_META.pending;
                  return (
                    <tr
                      key={s.id}
                      onClick={() => onSelectSessionId(s.id)}
                      className="hover:bg-[var(--color-canvas)] transition-colors cursor-pointer"
                    >
                      <td className="py-3.5 px-5">
                        <div className="flex items-center gap-2">
                          <span className="font-medium text-[var(--color-ink)] whitespace-nowrap">
                            {isStaff ? s.studentName : s.counselorName}
                          </span>
                          {s.isUrgent && (
                            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--color-urgent)] whitespace-nowrap">
                              <AlertTriangle className="w-3 h-3" />
                              Urgent
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-[var(--color-ink-muted)] mt-0.5">
                          {isStaff ? s.studentGrade || 'Student' : s.room || s.campus}
                        </p>
                      </td>
                      <td className="py-3.5 px-4 text-xs text-[var(--color-ink-secondary)] whitespace-nowrap">
                        {s.focusArea}
                      </td>
                      <td className="py-3.5 px-4 font-mono text-xs text-[var(--color-ink)] tabular-nums whitespace-nowrap">
                        {s.date} · {s.startTime}
                      </td>
                      <td className="py-3.5 px-4 text-xs text-[var(--color-ink-muted)] whitespace-nowrap">
                        {(s.room || 'Guidance Suite').split('·')[0].trim()}
                      </td>
                      <td className="py-3.5 px-4 text-xs font-medium whitespace-nowrap">
                        <span className={meta.className}>{meta.label}</span>
                      </td>
                      <td className="py-3.5 px-5 text-right whitespace-nowrap">
                        <span className="text-xs font-medium text-[var(--color-sanctuary)] hover:underline underline-offset-4">
                          {isStaff ? 'Manage' : 'Details'}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Session Detail Slide-Over Drawer */}
      {selectedSession && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <div
            className="fixed inset-0 bg-[#1F2A24]/30"
            onClick={() => onSelectSessionId(null)}
          />
          <aside
            role="dialog"
            aria-label="Session details"
            className="relative z-10 w-full max-w-lg bg-[var(--color-surface)] border-l border-[var(--color-border-stone)] h-full overflow-y-auto flex flex-col"
          >
            <div className="px-6 py-5 border-b border-[var(--color-border-stone)] flex items-start justify-between gap-4 sticky top-0 bg-[var(--color-surface)] z-10">
              <div>
                <div className="flex items-center gap-2">
                  <span
                    className={`text-xs font-semibold ${
                      STATUS_META[selectedSession.status]?.className || ''
                    }`}
                  >
                    {STATUS_META[selectedSession.status]?.label}
                  </span>
                  {selectedSession.isUrgent && (
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--color-urgent)]">
                      · <AlertTriangle className="w-3.5 h-3.5" /> Urgent priority
                    </span>
                  )}
                </div>
                <h3 className="font-display text-2xl font-normal text-[var(--color-ink)] mt-1">
                  {isStaff ? selectedSession.studentName : selectedSession.counselorName}
                </h3>
                <p className="text-xs text-[var(--color-ink-muted)] mt-0.5 font-mono tabular-nums">
                  {formatReadableDate(selectedSession.date)} · {selectedSession.startTime}–
                  {selectedSession.endTime} WIB
                </p>
              </div>
              <button
                type="button"
                onClick={() => onSelectSessionId(null)}
                aria-label="Close session details"
                className="p-2 rounded-lg text-[var(--color-ink-muted)] hover:bg-[var(--color-surface-warm)] hover:text-[var(--color-ink)] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 space-y-6 flex-1">
              {/* Session overview metadata */}
              <div className="grid grid-cols-2 gap-4 text-xs pb-5 border-b border-[var(--color-border-stone)]">
                <div>
                  <span className="text-[var(--color-ink-muted)] block mb-0.5">Focus area</span>
                  <span className="text-[var(--color-ink)] font-medium">
                    {selectedSession.focusArea}
                  </span>
                </div>
                <div>
                  <span className="text-[var(--color-ink-muted)] block mb-0.5">Campus & room</span>
                  <span className="text-[var(--color-ink)] font-medium">
                    {selectedSession.campus} · {selectedSession.room || 'Guidance Room'}
                  </span>
                </div>
                <div>
                  <span className="text-[var(--color-ink-muted)] block mb-0.5">Student</span>
                  <span className="text-[var(--color-ink)] font-medium">
                    {selectedSession.studentName}
                  </span>
                </div>
                <div>
                  <span className="text-[var(--color-ink-muted)] block mb-0.5">Counselor</span>
                  <span className="text-[var(--color-ink)] font-medium">
                    {selectedSession.counselorName}
                  </span>
                </div>
              </div>

              {/* Urgent context */}
              {selectedSession.isUrgent && selectedSession.urgentReason && (
                <div className="bg-[var(--color-urgent-bg)] border border-[var(--color-border-stone)] rounded-xl p-4">
                  <p className="text-xs font-semibold text-[var(--color-urgent)] mb-1 flex items-center gap-1.5">
                    <AlertTriangle className="w-3.5 h-3.5" />
                    Urgent triage context
                  </p>
                  <p className="text-sm text-[var(--color-ink)] leading-relaxed">
                    {selectedSession.urgentReason}
                  </p>
                </div>
              )}

              {/* Student note */}
              {selectedSession.studentNote && (
                <div>
                  <p className="text-xs font-semibold text-[var(--color-ink-secondary)] mb-1.5">
                    Student note
                  </p>
                  <p className="text-sm text-[var(--color-ink-secondary)] leading-relaxed bg-[var(--color-canvas)] border border-[var(--color-border-stone)] rounded-xl p-4">
                    {selectedSession.studentNote}
                  </p>
                </div>
              )}

              {/* Counselor response visible to student & staff */}
              {!isCounselor && selectedSession.counselorResponse && (
                <div>
                  <p className="text-xs font-semibold text-[var(--color-sanctuary)] mb-1.5">
                    Message from counselor
                  </p>
                  <p className="text-sm text-[var(--color-ink)] leading-relaxed bg-[var(--color-sanctuary-soft)] rounded-xl p-4">
                    {selectedSession.counselorResponse}
                  </p>
                </div>
              )}

              {/* Counselor triage actions */}
              {isCounselor && !isTerminal && (
                <div className="pt-5 border-t border-[var(--color-border-stone)] space-y-4">
                  <h4 className="text-xs font-semibold text-[var(--color-ink-secondary)]">
                    Manage request & reply
                  </h4>
                  <textarea
                    rows={2}
                    maxLength={MAX_LIMITS.counselorResponse}
                    value={responseNote}
                    onChange={(e) => setResponseNote(e.target.value)}
                    placeholder="Optional message sent to the student with this update..."
                    className="w-full px-3.5 py-2.5 rounded-lg border border-[var(--color-border-stone)] bg-[var(--color-canvas)] text-sm text-[var(--color-ink)] focus:outline-none focus:border-[var(--color-sanctuary)] resize-none"
                  />

                  {showReschedule && (
                    <div className="grid grid-cols-2 gap-3 p-3.5 bg-[var(--color-canvas)] rounded-xl border border-[var(--color-border-stone)]">
                      <div>
                        <label className="block text-[11px] font-medium text-[var(--color-ink-muted)] mb-1">
                          New date
                        </label>
                        <input
                          type="date"
                          value={reschedDate}
                          onChange={(e) => setReschedDate(e.target.value)}
                          className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--color-border-stone)] bg-[var(--color-surface)] text-xs font-mono"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-medium text-[var(--color-ink-muted)] mb-1">
                          New time
                        </label>
                        <select
                          value={reschedSlot}
                          onChange={(e) => setReschedSlot(e.target.value)}
                          className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--color-border-stone)] bg-[var(--color-surface)] text-xs font-mono"
                        >
                          {DEFAULT_TIME_SLOTS.map((sl) => (
                            <option key={sl.startTime} value={`${sl.startTime}|${sl.endTime}`}>
                              {sl.startTime}–{sl.endTime}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                  )}

                  <div className="flex flex-wrap items-center gap-2">
                    {selectedSession.status === 'pending' && (
                      <button
                        type="button"
                        disabled={actionBusy}
                        onClick={() => handleCounselorStatus('confirmed')}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[var(--color-sanctuary)] hover:bg-[var(--color-sanctuary-hover)] text-white text-xs font-medium cursor-pointer disabled:opacity-50"
                      >
                        <Check className="w-3.5 h-3.5" />
                        Confirm session
                      </button>
                    )}

                    {(selectedSession.status === 'confirmed' ||
                      selectedSession.status === 'rescheduled') && (
                      <button
                        type="button"
                        disabled={actionBusy}
                        onClick={() => handleCounselorStatus('completed')}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[var(--color-sanctuary)] hover:bg-[var(--color-sanctuary-hover)] text-white text-xs font-medium cursor-pointer disabled:opacity-50"
                      >
                        <Check className="w-3.5 h-3.5" />
                        Mark completed
                      </button>
                    )}

                    {!showReschedule ? (
                      <button
                        type="button"
                        onClick={() => setShowReschedule(true)}
                        className="px-3.5 py-2 rounded-lg border border-[var(--color-border-stone)] text-xs font-medium text-[var(--color-ink-secondary)] hover:bg-[var(--color-surface-warm)] cursor-pointer"
                      >
                        Reschedule
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={actionBusy}
                        onClick={() => handleCounselorStatus('rescheduled')}
                        className="px-3.5 py-2 rounded-lg bg-[var(--color-pending)] text-white text-xs font-medium cursor-pointer disabled:opacity-50"
                      >
                        Save new time
                      </button>
                    )}

                    <button
                      type="button"
                      disabled={actionBusy}
                      onClick={() => handleCounselorStatus('cancelled')}
                      className="px-3.5 py-2 rounded-lg border border-[var(--color-border-stone)] text-xs font-medium text-[var(--color-urgent)] hover:bg-[var(--color-urgent-bg)] cursor-pointer disabled:opacity-50"
                    >
                      Decline / Cancel
                    </button>
                  </div>
                </div>
              )}

              {/* Quick Chat & Student Cancel */}
              <div className="flex flex-wrap items-center gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    const c =
                      counselors.find((item) => item.uid === selectedSession.counselorId) ||
                      counselors.find((item) => item.role === 'counselor' || item.role === 'admin');
                    if (c) onOpenChatWithCounselor(c, selectedSession);
                  }}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-[var(--color-border-stone)] text-xs font-medium text-[var(--color-ink)] hover:bg-[var(--color-surface-warm)] cursor-pointer"
                >
                  <MessageSquare className="w-3.5 h-3.5 text-[var(--color-sanctuary)]" />
                  Open private chat
                </button>

                {user.role === 'student' && !isTerminal && (
                  <button
                    type="button"
                    disabled={actionBusy}
                    onClick={handleStudentCancel}
                    className="px-4 py-2 rounded-lg border border-[var(--color-border-stone)] text-xs font-medium text-[var(--color-urgent)] hover:bg-[var(--color-urgent-bg)] cursor-pointer disabled:opacity-50"
                  >
                    Cancel request
                  </button>
                )}
              </div>

              {/* STRICTLY STAFF-ONLY PRIVATE SESSION NOTES */}
              {isStaff && (
                <div className="pt-6 border-t border-[var(--color-border-stone)] space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <h4 className="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--color-ink)]">
                      <Lock className="w-3.5 h-3.5 text-[var(--color-sanctuary)]" />
                      Private staff session notes
                    </h4>
                    <span className="text-[11px] text-[var(--color-ink-muted)]">
                      Hidden from students
                    </span>
                  </div>

                  {notesLoading ? (
                    <p className="text-xs text-[var(--color-ink-muted)]">Loading notes...</p>
                  ) : notes.length > 0 ? (
                    <div className="space-y-3">
                      {notes.map((n) => (
                        <div
                          key={n.id}
                          className="bg-[var(--color-surface-sage)]/70 border border-[var(--color-border-stone)] rounded-xl p-4 space-y-2"
                        >
                          <div className="flex items-center justify-between gap-2 text-[11px] text-[var(--color-ink-muted)]">
                            <span>
                              {n.authorName} · {n.authorRole === 'admin' ? 'Admin' : 'Counselor / Teacher'}
                            </span>
                            <div className="flex items-center gap-2">
                              <span className="font-mono tabular-nums">
                                {formatRelativeTime(getTimestampMs(n.updatedAt))}
                              </span>
                              {(n.authorId === user.uid || isAdmin) && (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setEditingNoteId(n.id);
                                      setNoteSummary(n.summary);
                                      setNoteFollowUp(n.followUpPlan || '');
                                      setNoteNextCheckIn(n.nextCheckInDate || '');
                                    }}
                                    className="text-[var(--color-sanctuary)] hover:underline cursor-pointer"
                                  >
                                    Edit
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteNote(n.id)}
                                    aria-label="Delete note"
                                    className="text-[var(--color-urgent)] hover:opacity-80 cursor-pointer"
                                  >
                                    <Trash2 className="w-3 h-3" />
                                  </button>
                                </>
                              )}
                            </div>
                          </div>
                          <p className="text-sm text-[var(--color-ink)] leading-relaxed whitespace-pre-wrap">
                            {n.summary}
                          </p>
                          {n.followUpPlan && (
                            <p className="text-xs text-[var(--color-ink-secondary)]">
                              <span className="font-semibold">Follow-up:</span> {n.followUpPlan}
                            </p>
                          )}
                          {n.nextCheckInDate && (
                            <p className="text-xs font-mono text-[var(--color-sanctuary)] tabular-nums">
                              Next check-in: {n.nextCheckInDate}
                            </p>
                          )}
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs text-[var(--color-ink-muted)]">
                      No confidential notes recorded for this session yet.
                    </p>
                  )}

                  <form
                    onSubmit={handleSaveNote}
                    className="space-y-3 bg-[var(--color-canvas)] border border-[var(--color-border-stone)] rounded-xl p-4"
                  >
                    <p className="text-xs font-medium text-[var(--color-ink-secondary)]">
                      {editingNoteId ? 'Update private note' : 'Add confidential note'}
                    </p>
                    <textarea
                      rows={3}
                      required
                      maxLength={MAX_LIMITS.noteSummary}
                      value={noteSummary}
                      onChange={(e) => setNoteSummary(e.target.value)}
                      placeholder="Key observations, student goals, or wellbeing summary..."
                      className="w-full px-3 py-2 rounded-lg border border-[var(--color-border-stone)] bg-[var(--color-surface)] text-sm text-[var(--color-ink)] focus:outline-none focus:border-[var(--color-sanctuary)] resize-none"
                    />
                    <input
                      type="text"
                      maxLength={MAX_LIMITS.followUpPlan}
                      value={noteFollowUp}
                      onChange={(e) => setNoteFollowUp(e.target.value)}
                      placeholder="Follow-up action plan (optional)"
                      className="w-full px-3 py-2 rounded-lg border border-[var(--color-border-stone)] bg-[var(--color-surface)] text-xs text-[var(--color-ink)] focus:outline-none focus:border-[var(--color-sanctuary)]"
                    />
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="flex items-center gap-2">
                        <label
                          htmlFor="next-checkin"
                          className="text-[11px] text-[var(--color-ink-muted)] whitespace-nowrap"
                        >
                          Next check-in
                        </label>
                        <input
                          id="next-checkin"
                          type="date"
                          value={noteNextCheckIn}
                          onChange={(e) => setNoteNextCheckIn(e.target.value)}
                          className="px-2.5 py-1.5 rounded-lg border border-[var(--color-border-stone)] bg-[var(--color-surface)] text-xs font-mono"
                        />
                      </div>
                      <div className="flex items-center gap-2">
                        {editingNoteId && (
                          <button
                            type="button"
                            onClick={() => {
                              setEditingNoteId(null);
                              setNoteSummary('');
                              setNoteFollowUp('');
                              setNoteNextCheckIn('');
                            }}
                            className="px-3 py-1.5 text-xs text-[var(--color-ink-muted)] cursor-pointer"
                          >
                            Cancel
                          </button>
                        )}
                        <button
                          type="submit"
                          disabled={noteSaving}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[var(--color-sanctuary)] hover:bg-[var(--color-sanctuary-hover)] text-white text-xs font-medium cursor-pointer disabled:opacity-50"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          {noteSaving ? 'Saving...' : editingNoteId ? 'Save changes' : 'Save note'}
                        </button>
                      </div>
                    </div>
                  </form>
                </div>
              )}
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}
