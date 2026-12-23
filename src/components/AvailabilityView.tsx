import React, { useMemo, useState } from 'react';
import { Check, RefreshCw } from 'lucide-react';
import { WEEKDAYS } from '../lib/constants';
import {
  publishDefaultCounselorRoster,
  resolveEffectiveSlots,
  toggleAvailabilitySlot,
} from '../services/firestoreService';
import type { AvailabilitySlot, DirectoryEntry, UserProfile } from '../types';

interface AvailabilityViewProps {
  user: UserProfile;
  counselors: DirectoryEntry[];
  availability: AvailabilitySlot[];
  onToast: (tone: 'success' | 'error' | 'info', text: string) => void;
}

export function AvailabilityView({
  user,
  counselors,
  availability,
  onToast,
}: AvailabilityViewProps) {
  const counselorChoices = useMemo(
    () => counselors.filter((c) => c.role === 'counselor' || c.role === 'admin'),
    [counselors],
  );
  const [selectedId, setSelectedId] = useState(
    counselorChoices[0]?.uid || user.uid,
  );
  const [busySlotId, setBusySlotId] = useState<string | null>(null);
  const [publishingRoster, setPublishingRoster] = useState(false);

  const selectedCounselor =
    counselorChoices.find((c) => c.uid === selectedId) || counselorChoices[0];

  const effectiveSlots = useMemo(() => {
    if (!selectedCounselor) return [];
    return resolveEffectiveSlots(
      selectedCounselor.uid,
      selectedCounselor.campus,
      availability,
    );
  }, [selectedCounselor, availability]);

  async function handleToggle(slot: AvailabilitySlot) {
    setBusySlotId(slot.id);
    try {
      await toggleAvailabilitySlot({
        counselorId: slot.counselorId,
        dayOfWeek: slot.dayOfWeek,
        startTime: slot.startTime,
        endTime: slot.endTime,
        campus: slot.campus,
        active: !slot.active,
      });
      onToast(
        'success',
        `${slot.startTime} slot marked ${!slot.active ? 'open' : 'closed'}.`,
      );
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Could not update slot.');
    } finally {
      setBusySlotId(null);
    }
  }

  async function handlePublishRoster() {
    setPublishingRoster(true);
    try {
      await publishDefaultCounselorRoster();
      onToast('success', 'Global Mandiri counselor directory synced to Firestore.');
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Could not publish roster.');
    } finally {
      setPublishingRoster(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h2 className="font-display text-3xl font-normal text-[var(--color-ink)] mb-1">
            Weekly availability
          </h2>
          <p className="text-sm text-[var(--color-ink-muted)]">
            Toggle recurring Monday–Friday counseling hours. Changes update the student booking
            calendar right away.
          </p>
        </div>

        <button
          type="button"
          onClick={handlePublishRoster}
          disabled={publishingRoster}
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-[var(--color-border-stone)] bg-[var(--color-surface)] text-xs font-medium text-[var(--color-ink-secondary)] hover:bg-[var(--color-surface-warm)] cursor-pointer whitespace-nowrap shrink-0"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${publishingRoster ? 'animate-spin' : ''}`} />
          Sync Jakarta counselor roster
        </button>
      </div>

      {/* Counselor switcher tabs */}
      <div className="inline-flex flex-wrap items-center gap-1 p-1 bg-[var(--color-surface-warm)] rounded-lg">
        {counselorChoices.map((c) => {
          const active = c.uid === selectedCounselor?.uid;
          return (
            <button
              key={c.uid}
              type="button"
              onClick={() => setSelectedId(c.uid)}
              className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                active
                  ? 'bg-[var(--color-surface)] text-[var(--color-ink)] shadow-xs'
                  : 'text-[var(--color-ink-muted)] hover:text-[var(--color-ink)]'
              }`}
            >
              {c.displayName}
            </button>
          );
        })}
      </div>

      {/* Interactive Mon-Fri grid */}
      <div className="bg-[var(--color-surface)] border border-[var(--color-border-stone)] rounded-2xl p-6 overflow-x-auto">
        <div className="grid grid-cols-5 gap-3 min-w-[560px]">
          {WEEKDAYS.map((day) => {
            const slots = effectiveSlots
              .filter((s) => s.dayOfWeek === day.dayOfWeek)
              .sort((a, b) => a.startTime.localeCompare(b.startTime));

            return (
              <div key={day.dayOfWeek} className="space-y-2.5">
                <div className="pb-2.5 border-b border-[var(--color-border-stone)] text-center">
                  <p className="text-xs font-semibold text-[var(--color-ink)]">{day.label}</p>
                </div>

                {slots.map((slot) => {
                  const busy = busySlotId === slot.id;
                  return (
                    <button
                      key={slot.id}
                      type="button"
                      disabled={busy}
                      onClick={() => handleToggle(slot)}
                      className={`w-full px-3 py-3 rounded-xl border text-center transition-colors cursor-pointer disabled:opacity-50 ${
                        slot.active
                          ? 'bg-[var(--color-sanctuary-soft)] border-[var(--color-sanctuary)]/40 text-[var(--color-sanctuary)] hover:border-[var(--color-sanctuary)]'
                          : 'bg-[var(--color-surface-warm)] border-transparent text-[var(--color-ink-muted)] hover:border-[var(--color-border-strong)]'
                      }`}
                    >
                      <span className="block font-mono text-xs font-medium tabular-nums">
                        {slot.startTime}–{slot.endTime}
                      </span>
                      <span className="mt-1 inline-flex items-center gap-1 text-[11px] font-medium">
                        {slot.active ? (
                          <>
                            <Check className="w-3 h-3" /> Open
                          </>
                        ) : (
                          'Closed'
                        )}
                      </span>
                    </button>
                  );
                })}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
