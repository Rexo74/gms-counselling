import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User as FirebaseUser,
} from 'firebase/auth';
import {
  collection,
  limit,
  onSnapshot,
  orderBy,
  query,
  where,
} from 'firebase/firestore';
import { AdminView } from './components/AdminView';
import { AvailabilityView } from './components/AvailabilityView';
import { BookSessionView } from './components/BookSessionView';
import { ErrorBoundary } from './components/ErrorBoundary';
import { LandingView } from './components/LandingView';
import { MessagesView } from './components/MessagesView';
import { NotificationsView } from './components/NotificationsView';
import { OnboardingView } from './components/OnboardingView';
import { OverviewView } from './components/OverviewView';
import { SessionsView } from './components/SessionsView';
import { SettingsView } from './components/SettingsView';
import { Toast, type ToastMessage } from './components/Toast';
import { WorkspaceShell } from './components/WorkspaceShell';
import {
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
  testConnection,
} from './firebase/config';
import { ADMIN_EMAIL, GMS_COUNSELOR_ROSTER, SCHOOL_CAMPUS } from './lib/constants';
import { toISODate } from './lib/dates';
import {
  createOrUpdateUserProfile,
  evaluateUpcomingReminders,
  fetchSchoolDirectory,
  getMyUserProfile,
  getOrCreateConversation,
  getTimestampMs,
} from './services/firestoreService';
import type {
  AppView,
  AvailabilitySlot,
  BookedSlot,
  Campus,
  Conversation,
  CounselingSession,
  DirectoryEntry,
  NotificationItem,
  ReminderLeadMinutes,
  UserProfile,
  UserRole,
} from './types';

function PortalApp() {
  const [authReady, setAuthReady] = useState(false);
  const [fbUser, setFbUser] = useState<FirebaseUser | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [profileLoading, setProfileLoading] = useState(false);

  const [signingIn, setSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [onboardingSaving, setOnboardingSaving] = useState(false);

  const [activeView, setActiveView] = useState<AppView>('overview');
  const [selectedSessionId, setSelectedSessionId] = useState<string | null>(null);
  const [activeConversationId, setActiveConversationId] = useState<string | null>(null);
  const [bookCounselorId, setBookCounselorId] = useState<string | null>(null);

  const [counselors, setCounselors] = useState<DirectoryEntry[]>(GMS_COUNSELOR_ROSTER);
  const [availability, setAvailability] = useState<AvailabilitySlot[]>([]);
  const [bookedSlots, setBookedSlots] = useState<BookedSlot[]>([]);
  const [sessions, setSessions] = useState<CounselingSession[]>([]);
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);

  const [toast, setToast] = useState<ToastMessage | null>(null);
  const reminderCheckedRef = useRef<Set<string>>(new Set());

  const showToast = useCallback((tone: ToastMessage['tone'], text: string) => {
    const id = `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    setToast({ id, tone, text });
    setTimeout(() => {
      setToast((curr) => (curr?.id === id ? null : curr));
    }, 4200);
  }, []);

  // Test Firestore connectivity once on startup
  useEffect(() => {
    testConnection();
  }, []);

  // Auth listener
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (u) => {
      setFbUser(u);
      if (u) {
        setProfileLoading(true);
        try {
          let p = await getMyUserProfile(u.uid);
          // Automatically ensure bootstrapped admin account reflects admin role in Firestore
          if (p && u.email?.toLowerCase() === ADMIN_EMAIL && p.role !== 'admin') {
            await createOrUpdateUserProfile({
              uid: p.uid,
              email: p.email,
              displayName: p.displayName,
              role: 'admin',
              campus: SCHOOL_CAMPUS,
              gradeOrTitle: p.gradeOrTitle || 'School Administrator',
              specialty: p.specialty || 'Administration & Student Support',
              bio: p.bio || '',
              photoURL: p.photoURL || u.photoURL || '',
              reminderLeadMinutes: p.reminderLeadMinutes,
              isNew: false,
            });
            p = await getMyUserProfile(u.uid);
          }
          setProfile(p);
        } catch (err) {
          console.error('Failed to load profile:', err);
          setProfile(null);
        } finally {
          setProfileLoading(false);
          setAuthReady(true);
        }
      } else {
        setProfile(null);
        setSessions([]);
        setConversations([]);
        setNotifications([]);
        setAvailability([]);
        setBookedSlots([]);
        setAuthReady(true);
      }
    });
    return unsub;
  }, []);

  const uid = profile?.uid;
  const role = profile?.role;
  const isStaff = role === 'counselor' || role === 'admin';
  const isAdmin = role === 'admin';

  const refreshDirectory = useCallback(() => {
    if (!authReady || !uid) return;
    fetchSchoolDirectory()
      .then((list) => setCounselors(list))
      .catch((err) => console.warn('Directory fetch warning:', err));
  }, [authReady, uid]);

  // Load school directory once profile is active
  useEffect(() => {
    refreshDirectory();
  }, [refreshDirectory, role]);

  // Live availability listener
  useEffect(() => {
    if (!authReady || !uid || !role) return;
    const q = isStaff
      ? query(collection(db, 'availability'), limit(200))
      : query(collection(db, 'availability'), where('active', '==', true), limit(200));
    const unsub = onSnapshot(
      q,
      (snap) => {
        setAvailability(
          snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<AvailabilitySlot, 'id'>) })),
        );
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'availability'),
    );
    return unsub;
  }, [authReady, uid, role, isStaff]);

  // Live anonymized booked slot holds (from today onward)
  useEffect(() => {
    if (!authReady || !uid) return;
    const todayStr = toISODate(new Date());
    const q = query(
      collection(db, 'bookedSlots'),
      where('date', '>=', todayStr),
      limit(300),
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        setBookedSlots(
          snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<BookedSlot, 'id'>) })),
        );
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'bookedSlots'),
    );
    return unsub;
  }, [authReady, uid]);

  // Live sessions listener scoped strictly by role
  useEffect(() => {
    if (!authReady || !uid || !role) return;
    const q = isStaff
      ? query(collection(db, 'sessions'), orderBy('date', 'asc'), limit(100))
      : query(collection(db, 'sessions'), where('studentId', '==', uid), limit(100));
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<CounselingSession, 'id'>) }))
          .sort((a, b) => `${a.date} ${a.startTime}`.localeCompare(`${b.date} ${b.startTime}`));
        setSessions(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'sessions'),
    );
    return unsub;
  }, [authReady, uid, role, isStaff]);

  // Live private conversations listener (students vs counselors/teachers/admins)
  useEffect(() => {
    if (!authReady || !uid || !role) {
      setConversations([]);
      return;
    }

    const convMap = new Map<string, Conversation>();
    const flush = () => {
      const sorted = Array.from(convMap.values()).sort(
        (a, b) =>
          getTimestampMs(b.lastMessageAt || b.updatedAt) -
          getTimestampMs(a.lastMessageAt || a.updatedAt),
      );
      setConversations(sorted);
    };

    if (!isStaff) {
      const q = query(collection(db, 'conversations'), where('studentId', '==', uid), limit(50));
      return onSnapshot(
        q,
        (snap) => {
          convMap.clear();
          snap.docs.forEach((d) =>
            convMap.set(d.id, { id: d.id, ...(d.data() as Omit<Conversation, 'id'>) }),
          );
          flush();
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'conversations'),
      );
    }

    if (isAdmin) {
      const qAll = query(collection(db, 'conversations'), limit(100));
      return onSnapshot(
        qAll,
        (snap) => {
          convMap.clear();
          snap.docs.forEach((d) =>
            convMap.set(d.id, { id: d.id, ...(d.data() as Omit<Conversation, 'id'>) }),
          );
          flush();
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'conversations'),
      );
    }

    // Counselor / Teacher: own assigned threads + team guidance desk threads
    const qOwn = query(collection(db, 'conversations'), where('counselorId', '==', uid), limit(50));
    const qTeam = query(
      collection(db, 'conversations'),
      where('isTeamDesk', '==', true),
      limit(50),
    );
    const unsubOwn = onSnapshot(
      qOwn,
      (snap) => {
        snap.docs.forEach((d) =>
          convMap.set(d.id, { id: d.id, ...(d.data() as Omit<Conversation, 'id'>) }),
        );
        flush();
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'conversations'),
    );
    const unsubTeam = onSnapshot(
      qTeam,
      (snap) => {
        snap.docs.forEach((d) =>
          convMap.set(d.id, { id: d.id, ...(d.data() as Omit<Conversation, 'id'>) }),
        );
        flush();
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'conversations'),
    );
    return () => {
      unsubOwn();
      unsubTeam();
    };
  }, [authReady, uid, role, isStaff, isAdmin]);

  // Live notifications listener (personal + counselor/admin triage broadcasts)
  useEffect(() => {
    if (!authReady || !uid || !role) return;

    const personalMap = new Map<string, NotificationItem>();
    const teamMap = new Map<string, NotificationItem>();

    const flush = () => {
      const merged = new Map<string, NotificationItem>([...personalMap, ...teamMap]);
      const sorted = Array.from(merged.values()).sort(
        (a, b) => getTimestampMs(b.createdAt) - getTimestampMs(a.createdAt),
      );
      setNotifications(sorted);
    };

    const qPersonal = query(
      collection(db, 'notifications'),
      where('recipientId', '==', uid),
      limit(60),
    );
    const unsubPersonal = onSnapshot(
      qPersonal,
      (snap) => {
        personalMap.clear();
        snap.docs.forEach((d) =>
          personalMap.set(d.id, { id: d.id, ...(d.data() as Omit<NotificationItem, 'id'>) }),
        );
        flush();
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'notifications'),
    );

    let unsubTeam: (() => void) | undefined;
    if (isStaff) {
      const qTeam = query(
        collection(db, 'notifications'),
        where('targetScope', '==', 'counselors'),
        limit(60),
      );
      unsubTeam = onSnapshot(
        qTeam,
        (snap) => {
          teamMap.clear();
          snap.docs.forEach((d) =>
            teamMap.set(d.id, { id: d.id, ...(d.data() as Omit<NotificationItem, 'id'>) }),
          );
          flush();
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'notifications'),
      );
    }

    return () => {
      unsubPersonal();
      unsubTeam?.();
    };
  }, [authReady, uid, role, isStaff]);

  // Automated in-app upcoming session reminder evaluator
  useEffect(() => {
    if (!profile || sessions.length === 0) return;
    evaluateUpcomingReminders(profile, sessions, reminderCheckedRef.current).then((count) => {
      if (count > 0) {
        showToast(
          'info',
          `${count} upcoming session reminder${count === 1 ? '' : 's'} added to your inbox.`,
        );
      }
    });
  }, [profile?.uid, profile?.reminderLeadMinutes, profile?.role, sessions, showToast]);

  const unreadNotifications = useMemo(
    () => notifications.filter((n) => !n.isRead).length,
    [notifications],
  );
  const unreadMessages = useMemo(() => {
    if (!profile) return 0;
    return conversations.reduce(
      (sum, c) =>
        sum + (profile.role === 'student' ? c.unreadByStudent : c.unreadByCounselor),
      0,
    );
  }, [conversations, profile]);
  const urgentCount = useMemo(
    () =>
      sessions.filter(
        (s) =>
          s.isUrgent &&
          (s.status === 'pending' || s.status === 'confirmed' || s.status === 'rescheduled'),
      ).length,
    [sessions],
  );

  async function handleSignIn() {
    setAuthError(null);
    setSigningIn(true);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Sign-in was cancelled.';
      if (msg.includes('popup-closed-by-user')) {
        setAuthError('Sign-in popup was closed. Please try again.');
      } else {
        setAuthError('Unable to sign in with Google right now. Please allow popups and retry.');
      }
    } finally {
      setSigningIn(false);
    }
  }

  async function handleSignOut() {
    reminderCheckedRef.current.clear();
    await signOut(auth);
    setActiveView('overview');
    setSelectedSessionId(null);
    setActiveConversationId(null);
  }

  async function handleOnboardingComplete(values: {
    displayName: string;
    role: UserRole;
    campus: Campus;
    gradeOrTitle: string;
    specialty: string;
  }) {
    if (!fbUser) return;
    setOnboardingSaving(true);
    try {
      await createOrUpdateUserProfile({
        uid: fbUser.uid,
        email: fbUser.email || '',
        displayName: values.displayName,
        role: fbUser.email?.toLowerCase() === ADMIN_EMAIL ? values.role : values.role === 'admin' ? 'student' : values.role,
        campus: SCHOOL_CAMPUS,
        gradeOrTitle: values.gradeOrTitle,
        specialty: values.specialty,
        bio: '',
        photoURL: fbUser.photoURL || '',
        reminderLeadMinutes: 1440,
        isNew: true,
      });
      const fresh = await getMyUserProfile(fbUser.uid);
      setProfile(fresh);
      setActiveView('overview');
      showToast('success', 'Welcome to Global Mandiri School Jakarta Counseling.');
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Could not save your profile.');
    } finally {
      setOnboardingSaving(false);
    }
  }

  async function handleSaveSettings(updates: {
    displayName: string;
    role: UserRole;
    campus: Campus;
    gradeOrTitle: string;
    specialty: string;
    bio: string;
    reminderLeadMinutes: ReminderLeadMinutes;
  }) {
    if (!profile) return;
    const allowedRole =
      profile.email.toLowerCase() === ADMIN_EMAIL ? updates.role : profile.role;
    await createOrUpdateUserProfile({
      uid: profile.uid,
      email: profile.email,
      displayName: updates.displayName,
      role: allowedRole,
      campus: SCHOOL_CAMPUS,
      gradeOrTitle: updates.gradeOrTitle,
      specialty: updates.specialty,
      bio: updates.bio,
      photoURL: profile.photoURL || '',
      reminderLeadMinutes: updates.reminderLeadMinutes,
      isNew: false,
    });
    const fresh = await getMyUserProfile(profile.uid);
    if (fresh) {
      // Respect active preview mode when admin selects Student or Counselor preview
      const effectiveProfile: UserProfile = {
        ...fresh,
        role: allowedRole,
      };
      setProfile(effectiveProfile);
      if (effectiveProfile.role === 'student' && (activeView === 'availability' || activeView === 'admin')) {
        setActiveView('overview');
      } else if (effectiveProfile.role === 'counselor' && activeView === 'admin') {
        setActiveView('overview');
      }
      reminderCheckedRef.current.clear();
      refreshDirectory();
    }
  }

  async function handleUpdateLeadTime(lead: ReminderLeadMinutes) {
    if (!profile) return;
    await handleSaveSettings({
      displayName: profile.displayName,
      role: profile.role,
      campus: SCHOOL_CAMPUS,
      gradeOrTitle: profile.gradeOrTitle,
      specialty: profile.specialty,
      bio: profile.bio,
      reminderLeadMinutes: lead,
    });
  }

  async function handleStartChatWithCounselor(
    counselor: DirectoryEntry,
    session?: CounselingSession,
  ) {
    if (!profile) return;
    try {
      const studentId = session ? session.studentId : profile.uid;
      const studentName = session ? session.studentName : profile.displayName;
      const convId = await getOrCreateConversation({
        studentId,
        studentName,
        counselor,
        sessionId: session?.id,
        subject: session ? `${session.focusArea} · ${session.date}` : undefined,
      });
      setSelectedSessionId(null);
      setActiveConversationId(convId);
      setActiveView('messages');
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Unable to open chat thread.');
    }
  }

  if (!authReady || profileLoading) {
    return (
      <div className="min-h-screen bg-[var(--color-canvas)] flex items-center justify-center p-6">
        <div className="text-center">
          <p className="font-display text-2xl text-[var(--color-ink)] mb-2">GMS Counseling</p>
          <p className="text-xs text-[var(--color-ink-muted)]">
            Global Mandiri School Jakarta · Loading workspace...
          </p>
        </div>
      </div>
    );
  }

  if (!fbUser) {
    return (
      <LandingView onSignIn={handleSignIn} signingIn={signingIn} authError={authError} />
    );
  }

  if (!profile) {
    return (
      <OnboardingView
        initialName={fbUser.displayName || ''}
        email={fbUser.email || ''}
        onComplete={handleOnboardingComplete}
        onSignOut={handleSignOut}
        saving={onboardingSaving}
      />
    );
  }

  return (
    <WorkspaceShell
      user={profile}
      activeView={activeView}
      onNavigate={(v) => {
        setActiveView(v);
        if (v !== 'sessions') setSelectedSessionId(null);
      }}
      unreadNotifications={unreadNotifications}
      unreadMessages={unreadMessages}
      urgentCount={urgentCount}
      onSignOut={handleSignOut}
    >
      {activeView === 'overview' && (
        <OverviewView
          user={profile}
          sessions={sessions}
          counselors={counselors}
          notifications={notifications}
          onNavigate={setActiveView}
          onSelectSession={(s) => {
            setSelectedSessionId(s.id);
            setActiveView('sessions');
          }}
          onStartChat={(c) => handleStartChatWithCounselor(c)}
          onBookWithCounselor={(id) => {
            setBookCounselorId(id);
            setActiveView('book');
          }}
        />
      )}

      {activeView === 'book' && profile.role === 'student' && (
        <BookSessionView
          user={profile}
          counselors={counselors}
          availability={availability}
          bookedSlots={bookedSlots}
          initialCounselorId={bookCounselorId}
          onBooked={(sessionId, isUrgent) => {
            showToast(
              'success',
              isUrgent
                ? 'Urgent request submitted and flagged for counselor priority triage.'
                : 'Counseling request submitted. Check Reminders for updates.',
            );
            setSelectedSessionId(sessionId);
            setActiveView('sessions');
          }}
          onStartChat={(c) => handleStartChatWithCounselor(c)}
        />
      )}

      {activeView === 'sessions' && (
        <SessionsView
          user={profile}
          sessions={sessions}
          counselors={counselors}
          selectedSessionId={selectedSessionId}
          onSelectSessionId={setSelectedSessionId}
          onOpenChatWithCounselor={(c, s) => handleStartChatWithCounselor(c, s)}
          onToast={showToast}
        />
      )}

      {activeView === 'messages' && (
        <MessagesView
          user={profile}
          conversations={conversations}
          counselors={counselors}
          activeConversationId={activeConversationId}
          onSelectConversation={setActiveConversationId}
          onStartChatWithCounselor={(c) => handleStartChatWithCounselor(c)}
          onToast={showToast}
        />
      )}

      {activeView === 'availability' && isStaff && (
        <AvailabilityView
          user={profile}
          counselors={counselors}
          availability={availability}
          onToast={showToast}
        />
      )}

      {activeView === 'notifications' && (
        <NotificationsView
          user={profile}
          notifications={notifications}
          onOpenSession={(sid) => {
            setSelectedSessionId(sid);
            setActiveView('sessions');
          }}
          onOpenConversation={(cid) => {
            setActiveConversationId(cid);
            setActiveView('messages');
          }}
          onUpdateLeadTime={handleUpdateLeadTime}
          onToast={showToast}
        />
      )}

      {activeView === 'admin' && isAdmin && (
        <AdminView
          currentUser={profile}
          sessions={sessions}
          onToast={showToast}
          onRosterSynced={refreshDirectory}
        />
      )}

      {activeView === 'settings' && (
        <SettingsView user={profile} onSaveProfile={handleSaveSettings} onToast={showToast} />
      )}

      <Toast toast={toast} onDismiss={() => setToast(null)} />
    </WorkspaceShell>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <PortalApp />
    </ErrorBoundary>
  );
}
