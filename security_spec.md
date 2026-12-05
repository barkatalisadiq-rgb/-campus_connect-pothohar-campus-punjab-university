# Campus Connect — Firestore Security Specification

## 1. Data Invariants
1. **Profile Integrity (`/users/{userId}`)**: A user can only create their own profile with `role == 'student'` and `uid == request.auth.uid`; self-promotion to `'admin'` is forbidden.
2. **Registration Uniqueness & Atomicity (`/registrations/{regId}` + `/events/{eventId}`)**: A registration document ID must equal `{event_id}__{user_id}`, its parent event must exist, and creating a registration must atomically increment the parent event's `registered_count` by exactly `+1` without exceeding `participant_limit`.
3. **PII Isolation (`/registrations`, `/users`, `/messages`)**: Student phone numbers, roll numbers, emails, and contact messages are never readable via blanket signed-in reads; only the owning user (`user_id == request.auth.uid` / `sender_uid == request.auth.uid`) or a verified administrator may read them.
4. **Tiered State Transitions (`/registrations/{regId}`)**: A student can only transition their own registration from `'confirmed'` to `'cancel_requested'`. Only an administrator can approve (`'cancelled'`) or reject (`'confirmed'`) cancellations, and terminal `'cancelled'` passes cannot be reopened by students.
5. **Verified Review Integrity (`/feedback/{feedbackId}`)**: Feedback ID must equal `{event_id}__{user_id}` and requires an existing non-cancelled registration for that event by the authenticated user.
6. **Temporal & ID Integrity**: All document IDs match `^[a-zA-Z0-9_\-]+$` (<= 128 chars), all strings enforce explicit `.size()` bounds, and server timestamps (`request.time`) are enforced on creation.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Self-Privilege Escalation**: Creating `/users/{uid}` with `role: "admin"`.
2. **Shadow / Ghost Field Injection**: Creating a registration with extra key `isApproved: true`.
3. **Cross-User Impersonation**: Creating `/registrations/evt_1__victimUid` with `user_id: "victimUid"` while signed in as attacker.
4. **Orphaned Registration**: Creating `/registrations/fake_evt__attackerUid` referencing a non-existent `event_id`.
5. **Seat Counter Desync**: Creating `/registrations/evt_1__attackerUid` without atomically incrementing `events/evt_1.registered_count` by `+1`.
6. **Over-Capacity Seat Theft**: Updating `events/evt_1.registered_count` past `participant_limit`.
7. **Terminal State Bypass**: Student updating a `'cancelled'` registration back to `'confirmed'`.
8. **Direct Cancellation Seat Theft**: Student updating `status` directly from `'confirmed'` to `'cancelled'`.
9. **Unverified Feedback Spam**: Creating `/feedback/evt_1__attackerUid` without having an active registration for `evt_1`.
10. **PII Scraping (`list`)**: Student listing all `/registrations` or `/messages` without `user_id == request.auth.uid` / `sender_uid == request.auth.uid`.
11. **ID / Resource Poisoning**: Sending a 1,500-character document ID or 1MB `notes` payload.
12. **Unverified Email Spoofing**: Admin-only write attempted with unverified email token (`email_verified == false`).
