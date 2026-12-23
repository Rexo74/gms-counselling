import React, { useState } from 'react';
import { Save, ShieldCheck } from 'lucide-react';
import {
  ADMIN_EMAIL,
  MAX_LIMITS,
  REMINDER_OPTIONS,
  SCHOOL_CAMPUS,
  SCHOOL_NAME,
} from '../lib/constants';
import type { Campus, ReminderLeadMinutes, UserProfile, UserRole } from '../types';

interface SettingsViewProps {
  user: UserProfile;
  onSaveProfile: (updates: {
    displayName: string;
    role: UserRole;
    campus: Campus;
    gradeOrTitle: string;
    specialty: string;
    bio: string;
    reminderLeadMinutes: ReminderLeadMinutes;
  }) => Promise<void>;
  onToast: (tone: 'success' | 'error' | 'info', text: string) => void;
}

export function SettingsView({ user, onSaveProfile, onToast }: SettingsViewProps) {
  const isVerifiedAdmin = user.email.toLowerCase() === ADMIN_EMAIL;

  const [displayName, setDisplayName] = useState(user.displayName);
  const [role, setRole] = useState<UserRole>(user.role);
  const [gradeOrTitle, setGradeOrTitle] = useState(user.gradeOrTitle || '');
  const [specialty, setSpecialty] = useState(user.specialty || '');
  const [bio, setBio] = useState(user.bio || '');
  const [reminderLeadMinutes, setReminderLeadMinutes] = useState<ReminderLeadMinutes>(
    user.reminderLeadMinutes,
  );
  const [saving, setSaving] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!displayName.trim()) {
      onToast('error', 'Display name is required.');
      return;
    }
    setSaving(true);
    try {
      await onSaveProfile({
        displayName: displayName.trim().slice(0, MAX_LIMITS.displayName),
        role: isVerifiedAdmin ? role : user.role,
        campus: SCHOOL_CAMPUS,
        gradeOrTitle: gradeOrTitle.trim().slice(0, MAX_LIMITS.gradeOrTitle),
        specialty: specialty.trim().slice(0, MAX_LIMITS.specialty),
        bio: bio.trim().slice(0, MAX_LIMITS.bio),
        reminderLeadMinutes,
      });
      onToast('success', 'Profile and reminder preferences saved.');
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Could not update profile.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="max-w-2xl space-y-6">
      <div>
        <h2 className="font-display text-3xl font-normal text-[var(--color-ink)] mb-1">
          Profile & preferences
        </h2>
        <p className="text-sm text-[var(--color-ink-muted)]">
          Manage your {SCHOOL_NAME} profile and automated in-app reminder timing.
        </p>
      </div>

      <form
        onSubmit={handleSubmit}
        className="bg-[var(--color-surface)] border border-[var(--color-border-stone)] rounded-2xl p-6 space-y-5"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-[var(--color-ink-secondary)] mb-1.5">
              Display name
            </label>
            <input
              type="text"
              required
              maxLength={MAX_LIMITS.displayName}
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-lg border border-[var(--color-border-stone)] bg-[var(--color-canvas)] text-sm text-[var(--color-ink)] focus:outline-none focus:border-[var(--color-sanctuary)]"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[var(--color-ink-secondary)] mb-1.5">
              Account email (private)
            </label>
            <input
              type="email"
              value={user.email}
              disabled
              className="w-full px-3.5 py-2.5 rounded-lg border border-[var(--color-border-stone)] bg-[var(--color-surface-warm)] text-sm text-[var(--color-ink-muted)] cursor-not-allowed"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-[var(--color-ink-secondary)] mb-1.5">
              School
            </label>
            <input
              type="text"
              value={SCHOOL_NAME}
              disabled
              className="w-full px-3.5 py-2.5 rounded-lg border border-[var(--color-border-stone)] bg-[var(--color-surface-warm)] text-sm text-[var(--color-ink-muted)] cursor-not-allowed"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[var(--color-ink-secondary)] mb-1.5">
              {user.role === 'student' ? 'Grade & class' : 'Role title'}
            </label>
            <input
              type="text"
              maxLength={MAX_LIMITS.gradeOrTitle}
              value={gradeOrTitle}
              onChange={(e) => setGradeOrTitle(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-lg border border-[var(--color-border-stone)] bg-[var(--color-canvas)] text-sm text-[var(--color-ink)] focus:outline-none focus:border-[var(--color-sanctuary)]"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-[var(--color-ink-secondary)] mb-1.5">
            Automated reminder lead time
          </label>
          <select
            value={reminderLeadMinutes}
            onChange={(e) => setReminderLeadMinutes(Number(e.target.value) as ReminderLeadMinutes)}
            className="w-full px-3.5 py-2.5 rounded-lg border border-[var(--color-border-stone)] bg-[var(--color-canvas)] text-sm text-[var(--color-ink)] focus:outline-none focus:border-[var(--color-sanctuary)]"
          >
            {REMINDER_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        {user.role !== 'student' && (
          <>
            <div>
              <label className="block text-xs font-semibold text-[var(--color-ink-secondary)] mb-1.5">
                Counseling / teaching specialty
              </label>
              <input
                type="text"
                maxLength={MAX_LIMITS.specialty}
                value={specialty}
                onChange={(e) => setSpecialty(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg border border-[var(--color-border-stone)] bg-[var(--color-canvas)] text-sm text-[var(--color-ink)] focus:outline-none focus:border-[var(--color-sanctuary)]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[var(--color-ink-secondary)] mb-1.5">
                Short bio
              </label>
              <textarea
                rows={2}
                maxLength={MAX_LIMITS.bio}
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg border border-[var(--color-border-stone)] bg-[var(--color-canvas)] text-sm text-[var(--color-ink)] focus:outline-none focus:border-[var(--color-sanctuary)] resize-none"
              />
            </div>
          </>
        )}

        {/* Admin preview switch strictly restricted to verified admin email */}
        {isVerifiedAdmin && (
          <div className="pt-5 border-t border-[var(--color-border-stone)] space-y-3">
            <div className="flex items-start gap-2.5 text-xs text-[var(--color-ink-secondary)] bg-[var(--color-sanctuary-soft)] rounded-xl p-3.5">
              <ShieldCheck className="w-4 h-4 text-[var(--color-sanctuary)] shrink-0 mt-0.5" />
              <span>
                You are signed in as the verified primary admin ({ADMIN_EMAIL}). You can preview
                Student or Counselor / Teacher views here anytime without losing admin permissions.
              </span>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[var(--color-ink-secondary)] mb-1.5">
                Active view mode
              </label>
              <select
                value={role}
                onChange={(e) => setRole(e.target.value as UserRole)}
                className="w-full px-3.5 py-2.5 rounded-lg border border-[var(--color-border-stone)] bg-[var(--color-canvas)] text-sm text-[var(--color-ink)] focus:outline-none focus:border-[var(--color-sanctuary)]"
              >
                <option value="admin">Admin (full access)</option>
                <option value="counselor">Counselor / Teacher view</option>
                <option value="student">Student view</option>
              </select>
            </div>
          </div>
        )}

        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[var(--color-sanctuary)] hover:bg-[var(--color-sanctuary-hover)] text-white text-sm font-medium transition-colors cursor-pointer disabled:opacity-50"
        >
          <Save className="w-4 h-4" />
          {saving ? 'Saving...' : 'Save preferences'}
        </button>
      </form>
    </div>
  );
}
