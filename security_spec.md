# Security Specification — gms-counseling-work

## 1. Data Invariants
1. **PII Isolation**: User email addresses reside strictly inside `/users/{uid}` and are readable only by `request.auth.uid == uid`. Public counselor/teacher listings live in `/directory/{uid}` with zero email or phone fields.
2. **Confidential Session Notes**: `/sessionNotes/{noteId}` is strictly readable and writable by authenticated staff (`role in ['counselor', 'teacher']`). Students are denied all read, list, create, update, and delete operations.
3. **Atomic Double-Booking Prevention**: Every active session reserves an anonymized `/bookedSlots/{slotKey}` document inside the same transaction/batch without exposing student names, notes, or urgency flags to other students.
4. **Private 1-on-1 Chat**: `/conversations/{convId}` and `/conversations/{convId}/messages/{msgId}` are accessible strictly to `studentId`, `counselorId`, or (when `isTeamDesk == true`) active counselors. Teachers and other students cannot inspect raw chat messages.
5. **Terminal State Locking**: Once a session reaches `completed` or `cancelled`, its status cannot be reverted or modified.
6. **Temporal Integrity & Field Allowlisting**: All writes enforce `createdAt == request.time` (or `updatedAt == request.time`), strict `keys().hasAll(...)`/`hasOnly(...)` on create, and `affectedKeys().hasOnly(...)` on update.

## 2. The "Dirty Dozen" Payloads (Attack Vectors)
1. **Student reading staff note**: `GET /sessionNotes/note_1` as `role: student` -> `PERMISSION_DENIED`.
2. **Student listing all sessions**: `LIST /sessions` without `studentId == uid` filter -> `PERMISSION_DENIED`.
3. **Spoofed student booking**: `CREATE /sessions/s1` with `studentId: "other_uid"` -> `PERMISSION_DENIED`.
4. **Shadow field injection on user profile**: `CREATE /users/u1` with extra `isAdmin: true` -> `PERMISSION_DENIED`.
5. **Reading another user's email**: `GET /users/other_uid` as signed-in user -> `PERMISSION_DENIED`.
6. **Unverified email write**: `CREATE /sessions/s1` with `email_verified: false` -> `PERMISSION_DENIED`.
7. **Client timestamp forgery**: `CREATE /notifications/n1` with `createdAt: "2020-01-01"` -> `PERMISSION_DENIED`.
8. **Student self-confirming session**: `UPDATE /sessions/s1` changing `status` from `pending` to `confirmed` as student -> `PERMISSION_DENIED`.
9. **Reopening a completed session**: `UPDATE /sessions/s1` changing `status` from `completed` to `pending` -> `PERMISSION_DENIED`.
10. **Oversized message payload**: `CREATE /conversations/c1/messages/m1` with `body` length > 2000 -> `PERMISSION_DENIED`.
11. **Snooping private chat**: `LIST /conversations/c1/messages` as unrelated student or teacher -> `PERMISSION_DENIED`.
12. **Path ID poisoning**: `CREATE /sessions/<150-char junk id>` -> `PERMISSION_DENIED`.

## 3. Rules Architecture Verification
All 9 active collections are explicitly defined in `DRAFT_firestore.rules` and verified against the Eight Pillars before promoting to `firestore.rules`.
