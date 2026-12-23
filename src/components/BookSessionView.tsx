import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  MessageSquare,
} from 'lucide-react';
import { FOCUS_AREAS, MAX_LIMITS } from '../lib/constants';
import {
  buildSlotKey,
  formatReadableDate,
  getMondayOfWeek,
  getWeekDates,
  isSlotInPast,
} from '../lib/dates';
import { createSessionBooking, resolveEffectiveSlots } from '../services/firestoreService';
import type {
  AvailabilitySlot,
  BookedSlot,
  DirectoryEntry,
  FocusArea,
  UserProfile,
} from '../types';
import { Avatar } from './Avatar';

interface BookSessionViewProps {
  user: UserProfile;
  counselors: DirectoryEntry[];
  availability: AvailabilitySlot[];
  bookedSlots: BookedSlot[];
  initialCounselorId?: string | null;
  onBooked: (sessionId: string, isUrgent: boolean) => void;
  onStartChat: (counselor: DirectoryEntry) => void;
}

export function BookSessionView({
  user,
  counselors,
  availability,
  bookedSlots,
  initialCounselorId,
  onBooked,
  onStartChat,
}: BookSessionViewProps) {
  const counselorList = useMemo(
    () => counselors.filter((c) => c.role === 'counselor' || c.role === 'admin'),
    [counselors],
  );

  const [selectedCounselorId, setSelectedCounselorId] = useState<string>(
    initialCounselorId && counselorList.some((c) => c.uid === initialCounselorId)
      ? initialCounselorId
      : counselorList[0]?.uid || '',
  );

  useEffect(() => {
    if (
      counselorList.length > 0 &&
      !counselorList.some((c) => c.uid === selectedCounselorId)
    ) {
      setSelectedCounselorId(counselorList[0].uid);
    }
  }, [counselorList, selectedCounselorId]);
  const [weekStart, setWeekStart] = useState<Date>(() => getMondayOfWeek(new Date()));
  const [selectedSlot, setSelectedSlot] = useState<{
    date: string;
    startTime: string;
    endTime: string;
  } | null>(null);
  const [focusArea, setFocusArea] = useState<FocusArea>('Personal Wellbeing');
  const [isUrgent, setIsUrgent] = useState(false);
  const [urgentReason, setUrgentReason] = useState('');
  const [studentNote, setStudentNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const selectedCounselor =
    counselorList.find((c) => c.uid === selectedCounselorId) || counselorList[0];

  const weekDates = useMemo(() => getWeekDates(weekStart), [weekStart]);

  const effectiveSlots = useMemo(() => {
    if (!selectedCounselor) return [];
    return resolveEffectiveSlots(selectedCounselor.uid, selectedCounselor.campus, availability);
  }, [selectedCounselor, availability]);

  const bookedKeySet = useMemo(() => new Set(bookedSlots.map((b) => b.id)), [bookedSlots]);

  function shiftWeek(delta: number) {
    const next = new Date(weekStart);
    next.setDate(next.getDate() + delta * 7);
    const minMonday = getMondayOfWeek(new Date());
    if (next.getTime() < minMonday.getTime()) return;
    setWeekStart(next);
    setSelectedSlot(null);
  }

  function handleSelectCounselor(id: string) {
    setSelectedCounselorId(id);
    setSelectedSlot(null);
    setError(null);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedCounselor) return;
    if (!selectedSlot) {
      setError('Please pick an open time slot from the weekly calendar.');
      return;
    }
    if (isUrgent && !urgentReason.trim()) {
      setError('Please share a brief reason so counselors can prioritize your urgent request.');
      return;
    }

    setError(null);
    setSubmitting(true);
    try {
      const sessionId = await createSessionBooking({
        student: user,
        counselor: selectedCounselor,
        focusArea,
        date: selectedSlot.date,
        startTime: selectedSlot.startTime,
        endTime: selectedSlot.endTime,
        isUrgent,
        urgentReason,
        studentNote,
      });
      setSelectedSlot(null);
      setStudentNote('');
      setUrgentReason('');
      setIsUrgent(false);
      onBooked(sessionId, isUrgent);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not submit your booking request.');
    } finally {
      setSubmitting(false);
    }
  }

  const canGoPrevWeek = weekStart.getTime() > getMondayOfWeek(new Date()).getTime();
  const weekRangeLabel = `${weekDates[0].monthShort} ${weekDates[0].dayNum} – ${weekDates[4].monthShort} ${weekDates[4].dayNum}`;

  return (
    <div className="space-y-8">
      <div>
        <h2 className="font-display text-3xl font-normal text-[var(--color-ink)] mb-1">
          Book a counseling session
        </h2>
        <p className="text-sm text-[var(--color-ink-muted)]">
          Choose a counselor, select an open slot from their Monday–Friday schedule, and send your
          request.
        </p>
      </div>

      {/* Step 1: Counselor Selection */}
      <section>
        <h3 className="font-sans text-xs font-semibold text-[var(--color-ink-secondary)] mb-3">
          01. Select a counselor
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {counselorList.map((c) => {
            const active = c.uid === selectedCounselor?.uid;
            return (
              <div
                key={c.uid}
                className={`rounded-2xl border p-5 transition-colors flex flex-col ${
                  active
                    ? 'bg-[var(--color-sanctuary-soft)] border-[var(--color-sanctuary)]'
                    : 'bg-[var(--color-surface)] border-[var(--color-border-stone)] hover:border-[var(--color-border-strong)]'
                }`}
              >
                <button
                  type="button"
                  onClick={() => handleSelectCounselor(c.uid)}
                  className="text-left flex-1 cursor-pointer"
                >
                  <div className="flex items-center gap-3.5 mb-3">
                    <Avatar name={c.displayName} src={c.photoURL} size="md" />
                    <div className="min-w-0">
                      <p className="font-display text-base font-medium text-[var(--color-ink)] truncate">
                        {c.displayName}
                      </p>
                      <p className="text-xs text-[var(--color-ink-muted)] truncate">
                        {c.gradeOrTitle || 'Teacher & Counselor'}
                      </p>
                    </div>
                  </div>
                  <p className="text-xs font-medium text-[var(--color-sanctuary)] mb-1.5">
                    {c.specialty || c.gradeOrTitle}
                  </p>
                  <p className="text-xs text-[var(--color-ink-secondary)] leading-relaxed line-clamp-2">
                    {c.bio || c.room}
                  </p>
                </button>
                <div className="mt-4 pt-3 border-t border-[var(--color-border-stone)]/70 flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => onStartChat(c)}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--color-ink-secondary)] hover:text-[var(--color-ink)] cursor-pointer"
                  >
                    <MessageSquare className="w-3.5 h-3.5" />
                    Message first
                  </button>
                  {active && (
                    <span className="inline-flex items-center gap-1 text-xs font-medium text-[var(--color-sanctuary)]">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Selected
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Step 2 & 3 Split: Weekly Calendar + Booking Details Form */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <section className="lg:col-span-8 bg-[var(--color-surface)] border border-[var(--color-border-stone)] rounded-2xl p-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
            <div>
              <h3 className="font-sans text-xs font-semibold text-[var(--color-ink-secondary)]">
                02. Weekly availability calendar
              </h3>
              <p className="text-xs text-[var(--color-ink-muted)] mt-0.5">
                {selectedCounselor?.displayName} · {selectedCounselor?.room || 'Jakarta Campus'}
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => shiftWeek(-1)}
                disabled={!canGoPrevWeek}
                aria-label="Previous week"
                className="p-2 rounded-lg border border-[var(--color-border-stone)] text-[var(--color-ink-secondary)] hover:bg-[var(--color-surface-warm)] disabled:opacity-40 cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="font-mono text-xs text-[var(--color-ink)] px-2 tabular-nums whitespace-nowrap">
                {weekRangeLabel}
              </span>
              <button
                type="button"
                onClick={() => shiftWeek(1)}
                aria-label="Next week"
                className="p-2 rounded-lg border border-[var(--color-border-stone)] text-[var(--color-ink-secondary)] hover:bg-[var(--color-surface-warm)] cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="overflow-x-auto -mx-2 px-2">
            <div className="grid grid-cols-5 gap-2.5 min-w-[560px]">
              {weekDates.map((wd) => {
                const daySlots = effectiveSlots
                  .filter((s) => s.dayOfWeek === wd.dayOfWeek)
                  .sort((a, b) => a.startTime.localeCompare(b.startTime));

                return (
                  <div key={wd.dateStr} className="space-y-2">
                    <div className="pb-2 border-b border-[var(--color-border-stone)] text-center">
                      <p className="text-xs font-medium text-[var(--color-ink-muted)]">
                        {wd.dayShort}
                      </p>
                      <p className="font-mono text-sm font-semibold text-[var(--color-ink)] tabular-nums">
                        {wd.dayNum}
                      </p>
                    </div>

                    <div className="space-y-1.5">
                      {daySlots.map((slot) => {
                        const key = buildSlotKey(
                          selectedCounselor.uid,
                          wd.dateStr,
                          slot.startTime,
                        );
                        const taken = bookedKeySet.has(key);
                        const past = isSlotInPast(wd.dateStr, slot.startTime);
                        const disabled = !slot.active || taken || past;
                        const isSelected =
                          selectedSlot?.date === wd.dateStr &&
                          selectedSlot?.startTime === slot.startTime;

                        return (
                          <button
                            key={slot.id}
                            type="button"
                            disabled={disabled}
                            onClick={() => {
                              setSelectedSlot({
                                date: wd.dateStr,
                                startTime: slot.startTime,
                                endTime: slot.endTime,
                              });
                              setError(null);
                            }}
                            className={`w-full px-2 py-2.5 rounded-lg border text-center transition-colors tabular-nums font-mono text-xs ${
                              isSelected
                                ? 'bg-[var(--color-sanctuary)] border-[var(--color-sanctuary)] text-white font-medium cursor-pointer'
                                : disabled
                                  ? 'bg-[var(--color-surface-warm)] border-transparent text-[var(--color-ink-muted)]/60 cursor-not-allowed line-through'
                                  : 'bg-[var(--color-canvas)] border-[var(--color-border-stone)] text-[var(--color-ink)] hover:border-[var(--color-sanctuary)] hover:bg-[var(--color-sanctuary-soft)] cursor-pointer'
                            }`}
                          >
                            <span className="block">{slot.startTime}</span>
                            <span
                              className={`block font-sans text-[10px] mt-0.5 ${
                                isSelected ? 'text-white/85' : 'text-[var(--color-ink-muted)]'
                              }`}
                            >
                              {taken ? 'Booked' : !slot.active ? 'Closed' : past ? 'Past' : 'Open'}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
          <p className="mt-4 text-xs text-[var(--color-ink-muted)]">
            All times are in WIB (Western Indonesia Time). Reserved slots are held atomically so no
            two students can double-book the same time.
          </p>
        </section>

        {/* Booking Confirmation Form */}
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-4 bg-[var(--color-surface)] border border-[var(--color-border-stone)] rounded-2xl p-6 space-y-5"
        >
          <div>
            <h3 className="font-sans text-xs font-semibold text-[var(--color-ink-secondary)]">
              03. Session details
            </h3>
            {selectedSlot ? (
              <p className="mt-2 text-sm font-medium text-[var(--color-sanctuary)]">
                {formatReadableDate(selectedSlot.date)} ·{' '}
                <span className="font-mono tabular-nums">
                  {selectedSlot.startTime}–{selectedSlot.endTime}
                </span>
              </p>
            ) : (
              <p className="mt-2 text-xs text-[var(--color-ink-muted)]">
                Select an open slot on the calendar to continue.
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="focus-area"
              className="block text-xs font-semibold text-[var(--color-ink-secondary)] mb-1.5"
            >
              Session focus
            </label>
            <select
              id="focus-area"
              value={focusArea}
              onChange={(e) => setFocusArea(e.target.value as FocusArea)}
              className="w-full px-3.5 py-2.5 rounded-lg border border-[var(--color-border-stone)] bg-[var(--color-canvas)] text-sm text-[var(--color-ink)] focus:outline-none focus:border-[var(--color-sanctuary)]"
            >
              {FOCUS_AREAS.map((area) => (
                <option key={area} value={area}>
                  {area}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="student-note"
              className="block text-xs font-semibold text-[var(--color-ink-secondary)] mb-1.5"
            >
              What would you like to talk about? (Optional)
            </label>
            <textarea
              id="student-note"
              rows={3}
              maxLength={MAX_LIMITS.studentNote}
              value={studentNote}
              onChange={(e) => setStudentNote(e.target.value)}
              placeholder="Share as little or as much as you feel comfortable sharing."
              className="w-full px-3.5 py-2.5 rounded-lg border border-[var(--color-border-stone)] bg-[var(--color-canvas)] text-sm text-[var(--color-ink)] placeholder:text-[var(--color-ink-muted)]/70 focus:outline-none focus:border-[var(--color-sanctuary)] resize-none"
            />
          </div>

          {/* Urgent Request Flag */}
          <div className="pt-3 border-t border-[var(--color-border-stone)]">
            <label className="flex items-start gap-3 cursor-pointer">
              <input
                type="checkbox"
                checked={isUrgent}
                onChange={(e) => setIsUrgent(e.target.checked)}
                className="mt-1 accent-[var(--color-urgent)] w-4 h-4 cursor-pointer"
              />
              <div>
                <span className="inline-flex items-center gap-1.5 text-sm font-medium text-[var(--color-ink)]">
                  <AlertTriangle
                    className={`w-3.5 h-3.5 ${
                      isUrgent ? 'text-[var(--color-urgent)]' : 'text-[var(--color-ink-muted)]'
                    }`}
                  />
                  Mark as urgent request
                </span>
                <p className="text-xs text-[var(--color-ink-muted)] mt-0.5 leading-snug">
                  Flags your request at the top of the counselor triage queue for faster review.
                </p>
              </div>
            </label>

            {isUrgent && (
              <div className="mt-3">
                <label
                  htmlFor="urgent-reason"
                  className="block text-xs font-semibold text-[var(--color-urgent)] mb-1.5"
                >
                  Brief context for priority triage
                </label>
                <textarea
                  id="urgent-reason"
                  rows={2}
                  required
                  maxLength={MAX_LIMITS.urgentReason}
                  value={urgentReason}
                  onChange={(e) => setUrgentReason(e.target.value)}
                  placeholder="Let the counselor know why this needs quick attention."
                  className="w-full px-3.5 py-2 rounded-lg border border-[var(--color-urgent)]/40 bg-[var(--color-urgent-bg)]/50 text-sm text-[var(--color-ink)] focus:outline-none focus:border-[var(--color-urgent)] resize-none"
                />
              </div>
            )}
          </div>

          {error && (
            <p role="alert" className="text-xs text-[var(--color-urgent)]">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={submitting || !selectedSlot}
            className={`w-full py-2.5 px-4 rounded-lg text-sm font-medium text-white transition-colors cursor-pointer disabled:opacity-50 ${
              isUrgent
                ? 'bg-[var(--color-urgent)] hover:opacity-90'
                : 'bg-[var(--color-sanctuary)] hover:bg-[var(--color-sanctuary-hover)]'
            }`}
          >
            {submitting
              ? 'Submitting request...'
              : isUrgent
                ? 'Submit urgent request'
                : 'Request session'}
          </button>
        </form>
      </div>
    </div>
  );
}
