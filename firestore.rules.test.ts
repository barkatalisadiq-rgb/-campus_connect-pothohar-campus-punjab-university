/**
 * Security Rules Verification Spec for Campus Connect
 * Evaluates adversarial payloads against firestore.rules.
 */

export const DIRTY_DOZEN_CASES = [
  {
    name: '1. Self-privilege escalation on /users/{uid}',
    collection: 'users',
    operation: 'create',
    payload: { uid: 'u1', name: 'Attacker', email: 'a@test.com', role: 'admin', accessStatus: 'approved', createdAt: 'SERVER_TIME' },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '2. Student self-approving pending or blocked accessStatus on /users/{uid}',
    collection: 'users',
    operation: 'update',
    payload: { accessStatus: 'approved' },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '3. Ghost field injection on /registrations/{id}',
    collection: 'registrations',
    operation: 'create',
    payload: { id: 'evt1__u1', user_id: 'u1', event_id: 'evt1', isAdminOverride: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '4. Cross-user registration impersonation',
    collection: 'registrations',
    operation: 'create',
    payload: { id: 'evt1__victim', user_id: 'victim', event_id: 'evt1', status: 'confirmed' },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '5. Blocked/Pending student creating registration or message',
    collection: 'registrations',
    operation: 'create',
    payload: { id: 'evt1__blocked', user_id: 'blocked', event_id: 'evt1', status: 'confirmed' },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '6. Incrementing event registered_count beyond participant_limit',
    collection: 'events',
    operation: 'update',
    payload: { registered_count: 9999 },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '7. Student bypassing cancel_requested directly to cancelled',
    collection: 'registrations',
    operation: 'update',
    payload: { status: 'cancelled' },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '8. Non-admin modifying /settings/portal configuration',
    collection: 'settings',
    operation: 'update',
    payload: { id: 'portal', requireUserApproval: false },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '9. Posting feedback without an active registration',
    collection: 'feedback',
    operation: 'create',
    payload: { id: 'evt1__u1', user_id: 'u1', event_id: 'evt1', rating: 5, comments: 'Fake' },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '10. Student listing other users, registrations, or messages',
    collection: 'users',
    operation: 'list',
    payload: {},
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '11. Oversized notes string (>255 chars) resource poisoning',
    collection: 'registrations',
    operation: 'create',
    payload: { notes: 'x'.repeat(500) },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '12. Unverified email attempting admin write',
    collection: 'notices',
    operation: 'create',
    payload: { title: 'Fake Notice' },
    expected: 'PERMISSION_DENIED',
  },
] as const;
