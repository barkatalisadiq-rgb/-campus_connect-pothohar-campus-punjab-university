# Campus Connect — Firestore Security Specification

## 1. Data Invariants
1. **Profile Integrity & Login Approval (`/users/{userId}`)**: A user can only create their own profile with `role == 'student'`, `uid == request.auth.uid`, optional bounded `department` (`<= 60` chars), and `accessStatus == 'pending'` (or `'approved'` only when `/settings/portal.requireUserApproval == false`). Self-promotion to `'admin'` or self-approval (`accessStatus: 'approved'` on update) is strictly forbidden; only an administrator can modify `accessStatus` or `role`.
2. **Dynamic Portal Configuration (`/settings/portal`, `/societies/{societyId}`, `/resources/{resourceId}`, `/updates/{updateId}`)**: Publicly readable with bounded list queries, writable only by a verified administrator (verified email/admin roster).
3. **Registration Uniqueness & Atomicity (`/registrations/{regId}` + `/events/{eventId}`)**: Only `'approved'` users (or admins) may register; registration document ID must equal `{event_id}__{user_id}`, `participant_role` (when provided) must be `'Player'`, `'Supporter'`, or `'Participant'` (used for non-sports events), optional `custom_fields` map is bounded (`<= 20` keys), its parent event must exist, and creating a registration must atomically increment the parent event's `registered_count` by exactly `+1` without exceeding `participant_limit`.
4. **PII Isolation (`/registrations`, `/users`, `/messages`)**: Student phone numbers, roll numbers, emails, and contact messages are never readable via blanket signed-in reads; only the owning user (`user_id == request.auth.uid` / `sender_uid == request.auth.uid`) or a verified administrator may read them.
5. **Tiered State Transitions (`/registrations/{regId}`)**: An approved student can only transition their own registration from `'confirmed'` to `'cancel_requested'`. Only an administrator can approve (`'cancelled'`), directly cancel a confirmed seat, or restore (`'confirmed'`) cancellations while keeping `registered_count` in sync.
6. **Verified Review Integrity (`/feedback/{feedbackId}`)**: Feedback ID must equal `{event_id}__{user_id}` and requires an approved account with an existing non-cancelled registration for that event. Only an administrator may delete or moderate reviews.
7. **Temporal & ID Integrity**: All document IDs match `^[a-zA-Z0-9_\-]+$` (<= 128 chars), all strings enforce explicit `.size()` bounds, and server timestamps (`request.time`) are enforced on creation.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Self-Privilege Escalation**: Creating `/users/{uid}` with `role: "admin"`.
2. **Self-Approval Bypass**: Updating `/users/{uid}` `accessStatus` from `'pending'` or `'blocked'` to `'approved'` as non-admin.
3. **Shadow / Ghost Field Injection**: Creating a registration with extra key `isApproved: true`.
4. **Cross-User Impersonation**: Creating `/registrations/evt_1__victimUid` with `user_id: "victimUid"` while signed in as attacker.
5. **Blocked User Write Attempt**: Submitting registration, feedback, or contact message while `/users/{uid}.accessStatus == 'blocked'` or `'pending'`.
6. **Seat Counter Desync**: Creating `/registrations/evt_1__attackerUid` without atomically incrementing `events/evt_1.registered_count` by `+1`.
7. **Over-Capacity Seat Theft**: Updating `events/evt_1.registered_count` past `participant_limit`.
8. **Terminal State Bypass**: Student updating a `'cancelled'` registration back to `'confirmed'` without atomic increment or pending status.
9. **Unauthorized Portal Settings Edit**: Non-admin writing to `/settings/portal` to alter contact info or disable approval.
10. **PII Scraping (`list`)**: Student listing all `/users`, `/registrations`, or `/messages`.
11. **ID / Resource Poisoning**: Sending a 1,500-character document ID or 1MB `notes` payload.
12. **Unverified Email Spoofing**: Admin-only write attempted with unverified email token (`email_verified == false`).
