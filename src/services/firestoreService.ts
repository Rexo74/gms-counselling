import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  increment,
  limit,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Timestamp,
} from 'firebase/firestore';
import {
  auth,
  db,
  handleFirestoreError,
  OperationType,
} from '../firebase/config';
import {
  ADMIN_EMAIL,
  DEFAULT_TIME_SLOTS,
  GMS_COUNSELOR_ROSTER,
  MAX_LIMITS,
  SCHOOL_CAMPUS,
} from '../lib/constants';
import {
  buildSlotKey,
  parseSessionDateTime,
  sanitizeId,
} from '../lib/dates';
import type {
  AvailabilitySlot,
  Campus,
  CounselingSession,
  DirectoryEntry,
  FocusArea,
  ReminderLeadMinutes,
  SessionNote,
  SessionStatus,
  UserProfile,
  UserRole,
} from '../types';

function clamp(str: string, max: number): string {
  return str.trim().slice(0, max);
}

export async function getMyUserProfile(uid: string): Promise<UserProfile | null> {
  const path = `users/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'users', uid));
    if (!snap.exists()) return null;
    const raw = snap.data() as Omit<UserProfile, 'role' | 'campus'> & {
      role: string;
      campus: string;
    };
    const normalizedRole: UserRole =
      raw.email?.toLowerCase() === ADMIN_EMAIL
        ? 'admin'
        : raw.role === 'teacher'
          ? 'counselor'
          : raw.role === 'admin'
            ? 'admin'
            : raw.role === 'counselor'
              ? 'counselor'
              : 'student';
    return {
      ...raw,
      role: normalizedRole,
      campus: SCHOOL_CAMPUS,
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }
}

export async function createOrUpdateUserProfile(params: {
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
  isNew: boolean;
}): Promise<void> {
  const userPath = `users/${params.uid}`;
  try {
    const batch = writeBatch(db);
    const userRef = doc(db, 'users', params.uid);
    const cleanName = clamp(params.displayName || 'GMS Member', MAX_LIMITS.displayName);
    const cleanGrade = clamp(params.gradeOrTitle, MAX_LIMITS.gradeOrTitle);
    const cleanSpecialty = clamp(params.specialty, MAX_LIMITS.specialty);
    const cleanBio = clamp(params.bio, MAX_LIMITS.bio);
    const cleanPhoto = clamp(params.photoURL, 500);

    if (params.isNew) {
      batch.set(userRef, {
        uid: params.uid,
        email: params.email.trim().slice(0, 254),
        displayName: cleanName,
        role: params.role,
        campus: SCHOOL_CAMPUS,
        gradeOrTitle: cleanGrade,
        specialty: cleanSpecialty,
        bio: cleanBio,
        photoURL: cleanPhoto,
        reminderLeadMinutes: params.reminderLeadMinutes,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      batch.update(userRef, {
        displayName: cleanName,
        role: params.role,
        campus: SCHOOL_CAMPUS,
        gradeOrTitle: cleanGrade,
        specialty: cleanSpecialty,
        bio: cleanBio,
        photoURL: cleanPhoto,
        reminderLeadMinutes: params.reminderLeadMinutes,
        updatedAt: serverTimestamp(),
      });
    }

    const dirRef = doc(db, 'directory', params.uid);
    const dirSnap = await getDoc(dirRef);
    const dirPayload = {
      uid: params.uid,
      displayName: cleanName,
      role: params.role,
      campus: SCHOOL_CAMPUS,
      gradeOrTitle: cleanGrade,
      specialty: cleanSpecialty,
      bio: cleanBio,
      room: params.role === 'student' ? '' : 'Guidance Suite · Jakarta Campus',
      photoURL: cleanPhoto,
      isTeamDesk: false,
      updatedAt: serverTimestamp(),
    };
    if (!dirSnap.exists()) {
      batch.set(dirRef, dirPayload);
    } else {
      batch.update(dirRef, {
        displayName: dirPayload.displayName,
        role: dirPayload.role,
        campus: dirPayload.campus,
        gradeOrTitle: dirPayload.gradeOrTitle,
        specialty: dirPayload.specialty,
        bio: dirPayload.bio,
        room: dirPayload.room,
        photoURL: dirPayload.photoURL,
        isTeamDesk: dirPayload.isTeamDesk,
        updatedAt: dirPayload.updatedAt,
      });
    }

    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, userPath);
  }
}

export async function publishDefaultCounselorRoster(): Promise<void> {
  try {
    const batch = writeBatch(db);
    for (const c of GMS_COUNSELOR_ROSTER) {
      batch.set(doc(db, 'directory', c.uid), {
        uid: c.uid,
        displayName: c.displayName,
        role: c.role,
        campus: c.campus,
        gradeOrTitle: c.gradeOrTitle,
        specialty: c.specialty,
        bio: c.bio,
        room: c.room,
        photoURL: c.photoURL,
        isTeamDesk: true,
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'directory');
  }
}

export async function fetchSchoolDirectory(): Promise<DirectoryEntry[]> {
  try {
    const q = query(
      collection(db, 'directory'),
      where('role', 'in', ['counselor', 'admin']),
      limit(50),
    );
    const snap = await getDocs(q);
    const fromDb = snap.docs.map((d) => {
      const raw = d.data() as DirectoryEntry;
      return { ...raw, campus: SCHOOL_CAMPUS };
    });
    const byId = new Map<string, DirectoryEntry>();
    for (const preset of GMS_COUNSELOR_ROSTER) {
      byId.set(preset.uid, preset);
    }
    for (const item of fromDb) {
      // Keep counselors in directory list; ignore stale legacy records from other campuses
      if (item.role === 'counselor' || item.role === 'admin') {
        byId.set(item.uid, item);
      }
    }
    return Array.from(byId.values());
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'directory');
  }
}

export async function fetchAllUsersForAdmin(): Promise<UserProfile[]> {
  try {
    const q = query(collection(db, 'users'), limit(150));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => {
        const raw = d.data() as Omit<UserProfile, 'role' | 'campus'> & {
          role: string;
          campus: string;
        };
        return {
          ...raw,
          role: (raw.role === 'teacher' ? 'counselor' : raw.role) as UserRole,
          campus: SCHOOL_CAMPUS,
        };
      })
      .sort((a, b) => a.displayName.localeCompare(b.displayName));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'users');
  }
}

export async function adminUpdateUserRole(params: {
  targetUid: string;
  role: UserRole;
  gradeOrTitle: string;
  specialty: string;
}): Promise<void> {
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'users', params.targetUid), {
      role: params.role,
      campus: SCHOOL_CAMPUS,
      gradeOrTitle: clamp(params.gradeOrTitle, MAX_LIMITS.gradeOrTitle),
      specialty: clamp(params.specialty, MAX_LIMITS.specialty),
      updatedAt: serverTimestamp(),
    });
    const dirRef = doc(db, 'directory', params.targetUid);
    const dirSnap = await getDoc(dirRef);
    if (dirSnap.exists()) {
      batch.update(dirRef, {
        role: params.role,
        campus: SCHOOL_CAMPUS,
        gradeOrTitle: clamp(params.gradeOrTitle, MAX_LIMITS.gradeOrTitle),
        specialty: clamp(params.specialty, MAX_LIMITS.specialty),
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `users/${params.targetUid}`);
  }
}

export async function toggleAvailabilitySlot(params: {
  counselorId: string;
  dayOfWeek: number;
  startTime: string;
  endTime: string;
  campus: Campus;
  active: boolean;
}): Promise<void> {
  const slotId = sanitizeId(
    `av_${params.counselorId}_d${params.dayOfWeek}_${params.startTime.replace(':', '')}`,
  );
  const path = `availability/${slotId}`;
  try {
    const ref = doc(db, 'availability', slotId);
    const existing = await getDoc(ref);
    if (existing.exists()) {
      await updateDoc(ref, {
        active: params.active,
        campus: SCHOOL_CAMPUS,
        startTime: params.startTime,
        endTime: params.endTime,
        dayOfWeek: params.dayOfWeek,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        counselorId: params.counselorId,
        dayOfWeek: params.dayOfWeek,
        startTime: params.startTime,
        endTime: params.endTime,
        campus: SCHOOL_CAMPUS,
        active: params.active,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export function resolveEffectiveSlots(
  counselorId: string,
  campus: Campus,
  persistedSlots: AvailabilitySlot[],
): AvailabilitySlot[] {
  const relevant = persistedSlots.filter((s) => s.counselorId === counselorId);
  const map = new Map<string, AvailabilitySlot>();
  for (const s of relevant) {
    map.set(`${s.dayOfWeek}_${s.startTime}`, s);
  }
  const combined: AvailabilitySlot[] = [];
  for (let day = 1; day <= 5; day++) {
    for (const def of DEFAULT_TIME_SLOTS) {
      const key = `${day}_${def.startTime}`;
      const saved = map.get(key);
      if (saved) {
        combined.push(saved);
      } else {
        combined.push({
          id: `av_${counselorId}_d${day}_${def.startTime.replace(':', '')}`,
          counselorId,
          dayOfWeek: day,
          startTime: def.startTime,
          endTime: def.endTime,
          campus,
          active: true,
        });
      }
    }
  }
  return combined;
}

export async function createSessionBooking(params: {
  student: UserProfile;
  counselor: DirectoryEntry;
  focusArea: FocusArea;
  date: string;
  startTime: string;
  endTime: string;
  isUrgent: boolean;
  urgentReason: string;
  studentNote: string;
}): Promise<string> {
  const sessionId = sanitizeId(`sess_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`);
  const slotKey = buildSlotKey(params.counselor.uid, params.date, params.startTime);

  try {
    await runTransaction(db, async (tx) => {
      const slotRef = doc(db, 'bookedSlots', slotKey);
      const slotSnap = await tx.get(slotRef);
      if (slotSnap.exists()) {
        throw new Error('SLOT_TAKEN');
      }

      const sessionRef = doc(db, 'sessions', sessionId);
      tx.set(sessionRef, {
        studentId: params.student.uid,
        studentName: clamp(params.student.displayName, MAX_LIMITS.displayName),
        studentGrade: clamp(params.student.gradeOrTitle || 'Student', MAX_LIMITS.gradeOrTitle),
        counselorId: params.counselor.uid,
        counselorName: clamp(params.counselor.displayName, MAX_LIMITS.displayName),
        campus: SCHOOL_CAMPUS,
        room: clamp(params.counselor.room || 'Guidance Suite · Jakarta Campus', MAX_LIMITS.room),
        focusArea: params.focusArea,
        date: params.date,
        startTime: params.startTime,
        endTime: params.endTime,
        status: 'pending',
        isUrgent: params.isUrgent,
        urgentReason: params.isUrgent ? clamp(params.urgentReason, MAX_LIMITS.urgentReason) : '',
        studentNote: clamp(params.studentNote, MAX_LIMITS.studentNote),
        counselorResponse: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      tx.set(slotRef, {
        counselorId: params.counselor.uid,
        date: params.date,
        startTime: params.startTime,
        endTime: params.endTime,
        sessionId,
        bookedByUid: params.student.uid,
        createdAt: serverTimestamp(),
      });

      const studentNotifRef = doc(db, 'notifications', `ntf_bk_${sessionId}`);
      tx.set(studentNotifRef, {
        recipientId: params.student.uid,
        targetScope: 'user',
        type: 'booking_created',
        title: params.isUrgent ? 'Urgent session request sent' : 'Session request submitted',
        body: `${params.counselor.displayName} · ${params.date} at ${params.startTime}. You will be notified once confirmed.`,
        relatedSessionId: sessionId,
        relatedConversationId: '',
        isRead: false,
        scheduledFor: `${params.date}T${params.startTime}`,
        createdAt: serverTimestamp(),
      });

      const staffNotifRef = doc(db, 'notifications', `ntf_st_${sessionId}`);
      tx.set(staffNotifRef, {
        recipientId: 'team_counselors',
        targetScope: 'counselors',
        type: params.isUrgent ? 'urgent_request' : 'booking_created',
        title: params.isUrgent
          ? `Urgent request from ${params.student.displayName}`
          : `New request from ${params.student.displayName}`,
        body: params.isUrgent
          ? `${params.focusArea} · ${params.date} ${params.startTime} — ${clamp(params.urgentReason || 'Marked urgent for priority triage', 180)}`
          : `${params.focusArea} with ${params.counselor.displayName} · ${params.date} at ${params.startTime}`,
        relatedSessionId: sessionId,
        relatedConversationId: '',
        isRead: false,
        scheduledFor: `${params.date}T${params.startTime}`,
        createdAt: serverTimestamp(),
      });
    });

    return sessionId;
  } catch (err) {
    if (err instanceof Error && err.message === 'SLOT_TAKEN') {
      throw new Error('This time slot was just reserved. Please select another open time.');
    }
    handleFirestoreError(err, OperationType.WRITE, `sessions/${sessionId}`);
  }
}

export async function cancelSessionAsStudent(session: CounselingSession): Promise<void> {
  const slotKey = buildSlotKey(session.counselorId, session.date, session.startTime);
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'sessions', session.id), {
      status: 'cancelled',
      updatedAt: serverTimestamp(),
    });
    batch.delete(doc(db, 'bookedSlots', slotKey));
    const ntfRef = doc(db, 'notifications', `ntf_cn_${session.id}_${Date.now()}`);
    batch.set(ntfRef, {
      recipientId: 'team_counselors',
      targetScope: 'counselors',
      type: 'status_update',
      title: `Session cancelled by ${session.studentName}`,
      body: `${session.date} at ${session.startTime} has been released.`,
      relatedSessionId: session.id,
      relatedConversationId: '',
      isRead: false,
      scheduledFor: '',
      createdAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `sessions/${session.id}`);
  }
}

export async function updateSessionAsCounselor(params: {
  session: CounselingSession;
  status: SessionStatus;
  counselorResponse: string;
  date?: string;
  startTime?: string;
  endTime?: string;
  isUrgent?: boolean;
}): Promise<void> {
  const nextDate = params.date ?? params.session.date;
  const nextStart = params.startTime ?? params.session.startTime;
  const nextEnd = params.endTime ?? params.session.endTime;
  const slotChanged = nextDate !== params.session.date || nextStart !== params.session.startTime;
  const oldSlotKey = buildSlotKey(params.session.counselorId, params.session.date, params.session.startTime);
  const newSlotKey = buildSlotKey(params.session.counselorId, nextDate, nextStart);

  try {
    await runTransaction(db, async (tx) => {
      if (slotChanged && params.status !== 'cancelled') {
        const newSlotRef = doc(db, 'bookedSlots', newSlotKey);
        const existingHold = await tx.get(newSlotRef);
        if (existingHold.exists() && existingHold.data().sessionId !== params.session.id) {
          throw new Error('SLOT_TAKEN');
        }
      }

      tx.update(doc(db, 'sessions', params.session.id), {
        status: params.status,
        date: nextDate,
        startTime: nextStart,
        endTime: nextEnd,
        counselorResponse: clamp(params.counselorResponse, MAX_LIMITS.counselorResponse),
        isUrgent: params.isUrgent ?? params.session.isUrgent,
        updatedAt: serverTimestamp(),
      });

      if (params.status === 'cancelled') {
        tx.delete(doc(db, 'bookedSlots', oldSlotKey));
      } else if (slotChanged) {
        tx.delete(doc(db, 'bookedSlots', oldSlotKey));
        tx.set(doc(db, 'bookedSlots', newSlotKey), {
          counselorId: params.session.counselorId,
          date: nextDate,
          startTime: nextStart,
          endTime: nextEnd,
          sessionId: params.session.id,
          bookedByUid: params.session.studentId,
          createdAt: serverTimestamp(),
        });
      }

      const statusLabel: Record<SessionStatus, string> = {
        pending: 'marked pending',
        confirmed: 'confirmed',
        rescheduled: 'rescheduled',
        completed: 'completed',
        cancelled: 'cancelled',
      };

      const ntfRef = doc(db, 'notifications', `ntf_su_${params.session.id}_${Date.now()}`);
      tx.set(ntfRef, {
        recipientId: params.session.studentId,
        targetScope: 'user',
        type: 'status_update',
        title: `Session ${statusLabel[params.status]}`,
        body: clamp(
          params.counselorResponse
            ? `${nextDate} at ${nextStart} — ${params.counselorResponse}`
            : `${params.session.counselorName} · ${nextDate} at ${nextStart}.`,
          400,
        ),
        relatedSessionId: params.session.id,
        relatedConversationId: '',
        isRead: false,
        scheduledFor:
          params.status === 'confirmed' || params.status === 'rescheduled'
            ? `${nextDate}T${nextStart}`
            : '',
        createdAt: serverTimestamp(),
      });
    });
  } catch (err) {
    if (err instanceof Error && err.message === 'SLOT_TAKEN') {
      throw new Error('That target time slot is already booked by another session. Please choose a different time.');
    }
    handleFirestoreError(err, OperationType.UPDATE, `sessions/${params.session.id}`);
  }
}

export async function fetchSessionNotes(sessionId: string): Promise<SessionNote[]> {
  try {
    const q = query(
      collection(db, 'sessionNotes'),
      where('sessionId', '==', sessionId),
      limit(30),
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<SessionNote, 'id'>) }))
      .sort((a, b) => getTimestampMs(b.updatedAt) - getTimestampMs(a.updatedAt));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'sessionNotes');
  }
}

export async function saveSessionNote(params: {
  existingNoteId?: string;
  session: CounselingSession;
  author: UserProfile;
  summary: string;
  followUpPlan: string;
  nextCheckInDate: string;
}): Promise<string> {
  if (params.author.role === 'student') {
    throw new Error('Only staff can record private session notes.');
  }
  const noteId =
    params.existingNoteId ||
    sanitizeId(`note_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`);
  const path = `sessionNotes/${noteId}`;

  try {
    if (params.existingNoteId) {
      await updateDoc(doc(db, 'sessionNotes', noteId), {
        summary: clamp(params.summary, MAX_LIMITS.noteSummary),
        followUpPlan: clamp(params.followUpPlan, MAX_LIMITS.followUpPlan),
        nextCheckInDate: params.nextCheckInDate || '',
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(doc(db, 'sessionNotes', noteId), {
        sessionId: params.session.id,
        studentId: params.session.studentId,
        authorId: params.author.uid,
        authorName: clamp(params.author.displayName, MAX_LIMITS.displayName),
        authorRole: params.author.role,
        summary: clamp(params.summary, MAX_LIMITS.noteSummary),
        followUpPlan: clamp(params.followUpPlan, MAX_LIMITS.followUpPlan),
        nextCheckInDate: params.nextCheckInDate || '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    return noteId;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function deleteSessionNote(noteId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'sessionNotes', noteId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `sessionNotes/${noteId}`);
  }
}

export async function getOrCreateConversation(params: {
  studentId: string;
  studentName: string;
  counselor: DirectoryEntry;
  sessionId?: string;
  subject?: string;
}): Promise<string> {
  const convId = sanitizeId(`conv_${params.studentId}_${params.counselor.uid}`);
  const ref = doc(db, 'conversations', convId);
  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        studentId: params.studentId,
        studentName: clamp(params.studentName, MAX_LIMITS.displayName),
        counselorId: params.counselor.uid,
        counselorName: clamp(params.counselor.displayName, MAX_LIMITS.displayName),
        sessionId: params.sessionId || '',
        subject: clamp(params.subject || `Check-in with ${params.counselor.displayName}`, MAX_LIMITS.chatSubject),
        isTeamDesk: params.counselor.isTeamDesk || params.counselor.uid.startsWith('counselor_'),
        lastMessage: '',
        unreadByStudent: 0,
        unreadByCounselor: 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    return convId;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `conversations/${convId}`);
  }
}

export async function sendPrivateMessage(params: {
  conversationId: string;
  sender: UserProfile;
  studentId: string;
  counselorId: string;
  isTeamDesk: boolean;
  body: string;
}): Promise<void> {
  const cleanBody = clamp(params.body, MAX_LIMITS.chatMessage);
  if (!cleanBody) return;
  const msgId = sanitizeId(`msg_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`);
  const isFromStudent = params.sender.uid === params.studentId;

  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'conversations', params.conversationId, 'messages', msgId), {
      senderId: params.sender.uid,
      senderName: clamp(params.sender.displayName, MAX_LIMITS.displayName),
      senderRole: params.sender.role,
      body: cleanBody,
      createdAt: serverTimestamp(),
    });

    batch.update(doc(db, 'conversations', params.conversationId), {
      lastMessage: cleanBody.slice(0, 280),
      lastMessageAt: serverTimestamp(),
      unreadByStudent: isFromStudent ? 0 : increment(1),
      unreadByCounselor: isFromStudent ? increment(1) : 0,
      updatedAt: serverTimestamp(),
    });

    const ntfRef = doc(db, 'notifications', `ntf_msg_${msgId}`);
    if (isFromStudent) {
      batch.set(ntfRef, {
        recipientId: params.isTeamDesk ? 'team_counselors' : params.counselorId,
        targetScope: params.isTeamDesk ? 'counselors' : 'user',
        type: 'message',
        title: `New message from ${params.sender.displayName}`,
        body: cleanBody.slice(0, 180),
        relatedSessionId: '',
        relatedConversationId: params.conversationId,
        isRead: false,
        scheduledFor: '',
        createdAt: serverTimestamp(),
      });
    } else {
      batch.set(ntfRef, {
        recipientId: params.studentId,
        targetScope: 'user',
        type: 'message',
        title: `Message from ${params.sender.displayName}`,
        body: cleanBody.slice(0, 180),
        relatedSessionId: '',
        relatedConversationId: params.conversationId,
        isRead: false,
        scheduledFor: '',
        createdAt: serverTimestamp(),
      });
    }

    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `conversations/${params.conversationId}/messages`);
  }
}

export async function clearConversationUnread(
  conversationId: string,
  viewerIsStudent: boolean,
): Promise<void> {
  try {
    await updateDoc(doc(db, 'conversations', conversationId), {
      ...(viewerIsStudent ? { unreadByStudent: 0 } : { unreadByCounselor: 0 }),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    // Non-fatal silent error logging for read receipts
    console.warn('Could not clear unread state:', err);
  }
}

export async function markNotificationRead(notificationId: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'notifications', notificationId), { isRead: true });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `notifications/${notificationId}`);
  }
}

export async function markAllNotificationsRead(ids: string[]): Promise<void> {
  if (ids.length === 0) return;
  try {
    const batch = writeBatch(db);
    for (const id of ids.slice(0, 50)) {
      batch.update(doc(db, 'notifications', id), { isRead: true });
    }
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, 'notifications');
  }
}

export async function evaluateUpcomingReminders(
  user: UserProfile,
  sessions: CounselingSession[],
  alreadyChecked: Set<string>,
): Promise<number> {
  const uid = auth.currentUser?.uid;
  if (!uid || uid !== user.uid) return 0;

  const now = Date.now();
  const leadMs = user.reminderLeadMinutes * 60 * 1000;
  let createdCount = 0;

  for (const s of sessions) {
    if (s.status !== 'confirmed' && s.status !== 'rescheduled') continue;
    const isMySession =
      s.studentId === user.uid ||
      user.role === 'counselor' ||
      user.role === 'admin' ||
      s.counselorId === user.uid;
    if (!isMySession) continue;

    const startAt = parseSessionDateTime(s.date, s.startTime).getTime();
    const diffMs = startAt - now;
    if (diffMs <= 0 || diffMs > leadMs) continue;

    const notifId = sanitizeId(`rem_${user.reminderLeadMinutes}_${s.id}_${user.uid}`);
    if (alreadyChecked.has(notifId)) continue;
    alreadyChecked.add(notifId);

    try {
      const ref = doc(db, 'notifications', notifId);
      const existing = await getDoc(ref);
      if (existing.exists()) continue;

      const minsLeft = Math.max(1, Math.round(diffMs / 60000));
      const whenLabel =
        minsLeft < 60
          ? `in about ${minsLeft} min`
          : `in about ${Math.round(minsLeft / 60)} hr${Math.round(minsLeft / 60) === 1 ? '' : 's'}`;

      await setDoc(ref, {
        recipientId: user.uid,
        targetScope: 'user',
        type: 'reminder',
        title: `Upcoming session ${whenLabel}`,
        body: `${s.focusArea} with ${user.role === 'student' ? s.counselorName : s.studentName} · ${s.date} at ${s.startTime} (${s.room || s.campus}).`,
        relatedSessionId: s.id,
        relatedConversationId: '',
        isRead: false,
        scheduledFor: `${s.date}T${s.startTime}`,
        createdAt: serverTimestamp(),
      });
      createdCount += 1;
    } catch (err) {
      console.warn('Reminder evaluation skipped for session:', s.id, err);
    }
  }
  return createdCount;
}

export function getTimestampMs(ts: Timestamp | undefined | null): number {
  if (!ts) return Date.now();
  if (typeof ts.toMillis === 'function') return ts.toMillis();
  return Date.now();
}
