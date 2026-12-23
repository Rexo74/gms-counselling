import React, { useState } from 'react';
import { ArrowRight, BookOpen, HeartHandshake, ShieldCheck } from 'lucide-react';
import { ADMIN_EMAIL, MAX_LIMITS, SCHOOL_CAMPUS, SCHOOL_NAME } from '../lib/constants';
import type { Campus, UserRole } from '../types';

interface OnboardingViewProps {
  initialName: string;
  email: string;
  onComplete: (values: {
    displayName: string;
    role: UserRole;
    campus: Campus;
    gradeOrTitle: string;
    specialty: string;
  }) => Promise<void>;
  onSignOut: () => Promise<void>;
  saving: boolean;
}

export function OnboardingView({
  initialName,
  email,
  onComplete,
  onSignOut,
  saving,
}: OnboardingViewProps) {
  const isVerifiedAdminEmail = email.trim().toLowerCase() === ADMIN_EMAIL;

  const [role, setRole] = useState<UserRole>(isVerifiedAdminEmail ? 'admin' : 'student');
  const [displayName, setDisplayName] = useState(initialName);
  const [gradeOrTitle, setGradeOrTitle] = useState(
    isVerifiedAdminEmail ? 'School Administrator' : '',
  );
  const [specialty, setSpecialty] = useState('');
  const [error, setError] = useState<string | null>(null);

  const roleOptions: {
    value: UserRole;
    title: string;
    desc: string;
    placeholder: string;
    icon: React.FC<{ className?: string }>;
  }[] = [
    {
      value: 'student',
      title: 'Student',
      desc: 'Book sessions, flag urgent requests, chat privately with counselors, and get reminders.',
      placeholder: 'e.g. Grade 11 Science',
      icon: BookOpen,
    },
    {
      value: 'counselor',
      title: 'Counselor / Teacher',
      desc: 'Manage requests, set weekly availability, chat privately, and record confidential notes.',
      placeholder: 'e.g. Homeroom Teacher & Counselor',
      icon: HeartHandshake,
    },
    ...(isVerifiedAdminEmail
      ? [
          {
            value: 'admin' as UserRole,
            title: 'Admin',
            desc: 'Full counselor access plus user role management for Global Mandiri Jakarta.',
            placeholder: 'e.g. School Administrator',
            icon: ShieldCheck,
          },
        ]
      : []),
  ];

  const selectedRole = roleOptions.find((r) => r.value === role) || roleOptions[0];

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!displayName.trim()) {
      setError('Please enter your full name.');
      return;
    }
    setError(null);
    await onComplete({
      displayName: displayName.trim().slice(0, MAX_LIMITS.displayName),
      role,
      campus: SCHOOL_CAMPUS,
      gradeOrTitle: gradeOrTitle.trim().slice(0, MAX_LIMITS.gradeOrTitle),
      specialty: specialty.trim().slice(0, MAX_LIMITS.specialty),
    });
  }

  return (
    <div className="min-h-screen bg-[var(--color-canvas)] flex flex-col justify-center px-6 py-12">
      <div className="max-w-xl w-full mx-auto">
        <div className="mb-8 flex items-center justify-between">
          <span className="font-display text-lg font-medium text-[var(--color-ink)]">
            GMS Counseling
          </span>
          <button
            type="button"
            onClick={onSignOut}
            className="text-xs font-medium text-[var(--color-ink-muted)] hover:text-[var(--color-ink)] cursor-pointer"
          >
            Sign out
          </button>
        </div>

        <div className="bg-[var(--color-surface)] border border-[var(--color-border-stone)] rounded-2xl p-8">
          <p className="text-xs font-medium text-[var(--color-sanctuary)] mb-2">
            {SCHOOL_NAME}
          </p>
          <h1 className="font-display text-3xl font-normal text-[var(--color-ink)] mb-2 text-balance">
            Welcome to the portal
          </h1>
          <p className="text-sm text-[var(--color-ink-muted)] mb-7">
            Signed in as <span className="text-[var(--color-ink-secondary)]">{email}</span>.
            {isVerifiedAdminEmail
              ? ' This account is configured as a verified administrator.'
              : ' Choose your role to enter the counseling workspace.'}
          </p>

          <form onSubmit={handleSubmit} className="space-y-6">
            <div>
              <label className="block text-xs font-semibold text-[var(--color-ink-secondary)] mb-2.5">
                I am signing in as
              </label>
              <div
                className={`grid grid-cols-1 gap-3 ${
                  roleOptions.length === 3 ? 'sm:grid-cols-3' : 'sm:grid-cols-2'
                }`}
              >
                {roleOptions.map((opt) => {
                  const Icon = opt.icon;
                  const active = role === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setRole(opt.value)}
                      className={`text-left p-4 rounded-xl border transition-colors cursor-pointer ${
                        active
                          ? 'border-[var(--color-sanctuary)] bg-[var(--color-sanctuary-soft)]'
                          : 'border-[var(--color-border-stone)] bg-[var(--color-canvas)] hover:border-[var(--color-border-strong)]'
                      }`}
                    >
                      <Icon
                        className={`w-4 h-4 mb-2.5 ${
                          active ? 'text-[var(--color-sanctuary)]' : 'text-[var(--color-ink-muted)]'
                        }`}
                      />
                      <p className="text-sm font-semibold text-[var(--color-ink)]">{opt.title}</p>
                      <p className="text-xs text-[var(--color-ink-muted)] mt-1 leading-snug">
                        {opt.desc}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="onboard-name"
                  className="block text-xs font-semibold text-[var(--color-ink-secondary)] mb-1.5"
                >
                  Full name
                </label>
                <input
                  id="onboard-name"
                  type="text"
                  required
                  maxLength={MAX_LIMITS.displayName}
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-[var(--color-border-stone)] bg-[var(--color-canvas)] text-sm text-[var(--color-ink)] focus:outline-none focus:border-[var(--color-sanctuary)]"
                />
              </div>

              <div>
                <label
                  htmlFor="onboard-title"
                  className="block text-xs font-semibold text-[var(--color-ink-secondary)] mb-1.5"
                >
                  {role === 'student' ? 'Grade & class' : 'Role title'}
                </label>
                <input
                  id="onboard-title"
                  type="text"
                  maxLength={MAX_LIMITS.gradeOrTitle}
                  placeholder={selectedRole.placeholder}
                  value={gradeOrTitle}
                  onChange={(e) => setGradeOrTitle(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-[var(--color-border-stone)] bg-[var(--color-canvas)] text-sm text-[var(--color-ink)] focus:outline-none focus:border-[var(--color-sanctuary)]"
                />
              </div>
            </div>

            {role !== 'student' && (
              <div>
                <label
                  htmlFor="onboard-specialty"
                  className="block text-xs font-semibold text-[var(--color-ink-secondary)] mb-1.5"
                >
                  Counseling / teaching specialty
                </label>
                <input
                  id="onboard-specialty"
                  type="text"
                  maxLength={MAX_LIMITS.specialty}
                  placeholder="e.g. Academic Guidance & Personal Wellbeing"
                  value={specialty}
                  onChange={(e) => setSpecialty(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-[var(--color-border-stone)] bg-[var(--color-canvas)] text-sm text-[var(--color-ink)] focus:outline-none focus:border-[var(--color-sanctuary)]"
                />
              </div>
            )}

            {error && <p className="text-xs text-[var(--color-urgent)]">{error}</p>}

            <button
              type="submit"
              disabled={saving}
              className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg bg-[var(--color-sanctuary)] hover:bg-[var(--color-sanctuary-hover)] disabled:opacity-60 text-white text-sm font-medium transition-colors cursor-pointer"
            >
              <span>{saving ? 'Setting up profile...' : 'Enter counseling portal'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
