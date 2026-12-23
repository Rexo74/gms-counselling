import React, { useState } from 'react';
import { ArrowRight, Calendar, Lock, MessageSquare } from 'lucide-react';
import { GMS_COUNSELOR_ROSTER, HERO_IMAGE } from '../lib/constants';
import { Avatar } from './Avatar';

interface LandingViewProps {
  onSignIn: () => Promise<void>;
  signingIn: boolean;
  authError: string | null;
}

export function LandingView({ onSignIn, signingIn, authError }: LandingViewProps) {
  const [heroImgFailed, setHeroImgFailed] = useState(false);

  return (
    <div className="min-h-screen bg-[var(--color-canvas)] text-[var(--color-ink)] flex flex-col">
      {/* Strict 3-zone Top Bar Contract */}
      <header className="w-full border-b border-[var(--color-border-stone)] bg-[var(--color-canvas)]/95 sticky top-0 z-30">
        <div className="max-w-[1200px] mx-auto px-6 h-16 flex items-center justify-between gap-8">
          <a
            href="#top"
            className="font-display text-lg font-medium tracking-tight text-[var(--color-ink)] whitespace-nowrap shrink-0"
          >
            GMS Counseling
          </a>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-[var(--color-ink-secondary)]">
            <a
              href="#how-it-works"
              className="hover:text-[var(--color-ink)] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              How it works
            </a>
            <a
              href="#counselors"
              className="hover:text-[var(--color-ink)] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Counselors
            </a>
            <a
              href="#privacy"
              className="hover:text-[var(--color-ink)] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Privacy
            </a>
            <a
              href="#divisions"
              className="hover:text-[var(--color-ink)] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Divisions
            </a>
          </nav>

          <button
            type="button"
            onClick={onSignIn}
            disabled={signingIn}
            className="px-4 py-2 rounded-lg bg-[var(--color-sanctuary)] hover:bg-[var(--color-sanctuary-hover)] disabled:opacity-60 text-white text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {signingIn ? 'Signing in...' : 'Sign in with Google'}
          </button>
        </div>
      </header>

      <main id="top" className="flex-1">
        {/* Hero Split */}
        <section className="max-w-[1200px] mx-auto px-6 pt-12 pb-16 lg:pt-20 lg:pb-24">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-center">
              <p className="text-xs font-medium text-[var(--color-ink-muted)] mb-4">
                Global Mandiri School Jakarta · Student Counseling & Guidance
              </p>
              <h1 className="font-display text-4xl sm:text-5xl lg:text-[3.4rem] font-normal leading-[1.08] tracking-tight text-[var(--color-ink)] text-balance mb-6">
                A quiet place to speak, plan, and be heard.
              </h1>
              <p className="text-base text-[var(--color-ink-secondary)] leading-relaxed max-w-[54ch] mb-8">
                Book confidential counseling sessions with your campus guidance team, message
                counselors privately, and receive timely in-app reminders before every meeting.
              </p>

              <div className="flex flex-wrap items-center gap-4">
                <button
                  type="button"
                  onClick={onSignIn}
                  disabled={signingIn}
                  className="inline-flex items-center gap-2.5 px-6 py-3 rounded-lg bg-[var(--color-sanctuary)] hover:bg-[var(--color-sanctuary-hover)] disabled:opacity-60 text-white text-sm font-medium transition-colors whitespace-nowrap cursor-pointer"
                >
                  <span>{signingIn ? 'Connecting account...' : 'Continue with Google'}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
                <a
                  href="#counselors"
                  className="px-4 py-3 text-sm font-medium text-[var(--color-ink-secondary)] hover:text-[var(--color-ink)] transition-colors whitespace-nowrap"
                >
                  Meet our counselors
                </a>
              </div>

              {authError && (
                <p
                  role="alert"
                  className="mt-4 text-sm text-[var(--color-urgent)] bg-[var(--color-urgent-bg)] border border-[var(--color-border-stone)] rounded-lg px-4 py-2.5 max-w-md"
                >
                  {authError}
                </p>
              )}

              <p className="mt-6 text-xs text-[var(--color-ink-muted)] leading-relaxed">
                Students and teachers (counselors) sign in with Google. Confidential session notes
                remain strictly restricted to staff and administrators.
              </p>
            </div>

            <div className="lg:col-span-6">
              <div className="w-full h-full min-h-[320px] lg:min-h-[440px] rounded-2xl overflow-hidden border border-[var(--color-border-stone)] bg-[var(--color-surface-sage)] relative">
                {!heroImgFailed ? (
                  <img
                    src={HERO_IMAGE}
                    alt="Warm, sunlit counseling sanctuary room with natural oak furniture and indoor greenery"
                    referrerPolicy="no-referrer"
                    onError={() => setHeroImgFailed(true)}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex flex-col items-center justify-center p-10 text-center bg-gradient-to-br from-[var(--color-surface-sage)] to-[var(--color-canvas)]">
                    <span className="font-display text-2xl text-[var(--color-sanctuary)] mb-2">
                      Sanctuary Room
                    </span>
                    <span className="text-sm text-[var(--color-ink-muted)]">
                      Global Mandiri School Counseling Space
                    </span>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Clean 3-column support strip below hero split */}
          <div className="mt-14 pt-8 border-t border-[var(--color-border-stone)] grid grid-cols-1 md:grid-cols-3 gap-8">
            <div className="flex items-start gap-3.5">
              <Calendar className="w-5 h-5 text-[var(--color-sanctuary)] shrink-0 mt-0.5" />
              <div>
                <h2 className="font-sans text-sm font-semibold text-[var(--color-ink)] mb-1">
                  Weekly availability calendar
                </h2>
                <p className="text-sm text-[var(--color-ink-muted)] leading-relaxed">
                  See real-time open slots Monday to Friday with atomic booking protection against
                  double scheduling.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3.5">
              <MessageSquare className="w-5 h-5 text-[var(--color-sanctuary)] shrink-0 mt-0.5" />
              <div>
                <h2 className="font-sans text-sm font-semibold text-[var(--color-ink)] mb-1">
                  Private 1-on-1 counselor chat
                </h2>
                <p className="text-sm text-[var(--color-ink-muted)] leading-relaxed">
                  Ask quick questions or check in before an appointment inside a private thread
                  between you and your counselor.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3.5">
              <Lock className="w-5 h-5 text-[var(--color-sanctuary)] shrink-0 mt-0.5" />
              <div>
                <h2 className="font-sans text-sm font-semibold text-[var(--color-ink)] mb-1">
                  Staff-only confidential notes
                </h2>
                <p className="text-sm text-[var(--color-ink-muted)] leading-relaxed">
                  Counselors and teachers coordinate support using private notes isolated at the
                  database level from student access.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* How it works */}
        <section
          id="how-it-works"
          className="border-t border-[var(--color-border-stone)] bg-[var(--color-surface)]"
        >
          <div className="max-w-[1200px] mx-auto px-6 py-16 lg:py-20">
            <div className="max-w-xl mb-12">
              <h2 className="font-display text-3xl font-normal text-[var(--color-ink)] text-balance mb-3">
                Thoughtful support in three calm steps
              </h2>
              <p className="text-sm text-[var(--color-ink-muted)] leading-relaxed">
                Designed to feel approachable for students and structured for guidance teams managing
                daily schedules and urgent care.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-10">
              {[
                {
                  num: '01. Choose a counselor & time',
                  body: 'Select by campus, specialty, or support area—from university pathways to wellbeing and Special Needs Center care.',
                },
                {
                  num: '02. Share only what feels right',
                  body: 'Add a short note or flag an urgent request so counselors can prioritize time-sensitive check-ins promptly.',
                },
                {
                  num: '03. Stay informed with reminders',
                  body: 'Receive calm in-app notifications when your session is confirmed, rescheduled, messaged, or approaching soon.',
                },
              ].map((step) => (
                <div key={step.num} className="pt-5 border-t border-[var(--color-border-stone)]">
                  <h3 className="font-sans text-sm font-semibold text-[var(--color-ink)] mb-2">
                    {step.num}
                  </h3>
                  <p className="text-sm text-[var(--color-ink-secondary)] leading-relaxed">
                    {step.body}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Counselor roster */}
        <section id="counselors" className="border-t border-[var(--color-border-stone)]">
          <div className="max-w-[1200px] mx-auto px-6 py-16 lg:py-20">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-12">
              <div className="max-w-xl">
                <h2 className="font-display text-3xl font-normal text-[var(--color-ink)] text-balance mb-2">
                  Meet the guidance team
                </h2>
                <p className="text-sm text-[var(--color-ink-muted)]">
                  Teachers and counselors serving Global Mandiri School Jakarta.
                </p>
              </div>
              <button
                type="button"
                onClick={onSignIn}
                className="text-sm font-medium text-[var(--color-sanctuary)] hover:underline underline-offset-4 cursor-pointer self-start sm:self-auto whitespace-nowrap"
              >
                Sign in to view open slots
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
              {GMS_COUNSELOR_ROSTER.map((counselor) => (
                <article
                  key={counselor.uid}
                  className="bg-[var(--color-surface)] border border-[var(--color-border-stone)] rounded-2xl p-6 flex flex-col"
                >
                  <div className="flex items-center gap-4 mb-4">
                    <Avatar name={counselor.displayName} src={counselor.photoURL} size="lg" />
                    <div className="min-w-0">
                      <h3 className="font-display text-lg font-medium text-[var(--color-ink)] truncate">
                        {counselor.displayName}
                      </h3>
                      <p className="text-xs text-[var(--color-ink-muted)] truncate">
                        {counselor.gradeOrTitle}
                      </p>
                    </div>
                  </div>
                  <p className="text-xs text-[var(--color-sanctuary)] font-medium mb-3">
                    Jakarta campus · {counselor.specialty}
                  </p>
                  <p className="text-sm text-[var(--color-ink-secondary)] leading-relaxed flex-1">
                    {counselor.bio}
                  </p>
                  <p className="mt-4 pt-4 border-t border-[var(--color-border-stone)] text-xs text-[var(--color-ink-muted)]">
                    {counselor.room}
                  </p>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* Privacy & Campuses */}
        <section
          id="privacy"
          className="border-t border-[var(--color-border-stone)] bg-[var(--color-surface-sage)]"
        >
          <div className="max-w-[1200px] mx-auto px-6 py-14 grid grid-cols-1 md:grid-cols-2 gap-10">
            <div>
              <h2 className="font-display text-2xl font-normal text-[var(--color-ink)] mb-3">
                Built around student trust
              </h2>
              <p className="text-sm text-[var(--color-ink-secondary)] leading-relaxed max-w-[52ch]">
                Email addresses are kept out of school directories. Double-booking checks never reveal
                who reserved a slot. Confidential staff session notes live in an isolated collection
                that students cannot read or list.
              </p>
            </div>
            <div id="divisions" className="grid grid-cols-2 sm:grid-cols-4 gap-5">
              {[
                { name: 'Pre-Primary', detail: 'Toddler – Kindergarten' },
                { name: 'Primary', detail: 'Grades 1 – 6' },
                { name: 'SMP & SMA', detail: 'Grades 7 – 12' },
                { name: 'SNC', detail: 'Special Needs Center' },
              ].map((c) => (
                <div key={c.name}>
                  <p className="font-sans text-sm font-semibold text-[var(--color-ink)] mb-1">
                    {c.name}
                  </p>
                  <p className="text-xs text-[var(--color-ink-muted)] leading-relaxed">{c.detail}</p>
                </div>
              ))}
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-[var(--color-border-stone)] bg-[var(--color-canvas)]">
        <div className="max-w-[1200px] mx-auto px-6 py-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[var(--color-ink-muted)]">
          <span>Global Mandiri School Jakarta · GMS Counseling Work</span>
          <span>Monday – Friday · 08:30 – 15:45 WIB</span>
        </div>
      </footer>
    </div>
  );
}
