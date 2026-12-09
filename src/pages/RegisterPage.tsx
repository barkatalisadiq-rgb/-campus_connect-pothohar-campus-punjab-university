import React, { useEffect, useState } from 'react';
import { ArrowLeft, Calendar, Flag, MapPin, Trophy } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { AccessGateNotice } from '../components/AccessGateNotice';
import { EmailVerificationNotice } from '../components/SignInMethodsPanel';
import { useAuth } from '../context/AuthContext';
import type { AppPage } from '../context/AuthContext';
import { createRegistration, formatFirebaseErrorMessage } from '../services/campusFirestore';
import type { CampusEvent, ParticipantRole, PortalSettings } from '../types';
import { isSportsEventCategory } from '../types';
import { formatDateDisplay, formatTimeDisplay } from '../utils/formatters';

interface RegisterPageProps {
  event: CampusEvent | undefined;
  portalSettings: PortalSettings;
  onSuccess: (message: string) => void;
  onNavigate: (page: AppPage) => void;
}

export function RegisterPage({
  event,
  portalSettings,
  onSuccess,
  onNavigate,
}: RegisterPageProps) {
  const { user } = useAuth();
  const departments = portalSettings.departments;

  const nameParts = (user?.name || '').trim().split(/\s+/);
  const [firstName, setFirstName] = useState(nameParts[0] || '');
  const [lastName, setLastName] = useState(nameParts.slice(1).join(' ') || '');
  const [email, setEmail] = useState(user?.email || '');
  const [phone, setPhone] = useState('');
  const initialDept =
    user?.department && departments.includes(user.department)
      ? user.department
      : departments[0] || 'IT';
  const [department, setDepartment] = useState<string>(initialDept);
  const [rollNumber, setRollNumber] = useState('');
  const [semester, setSemester] = useState<number>(1);
  const [participantRole, setParticipantRole] = useState<ParticipantRole>('Player');
  const [notes, setNotes] = useState('');
  const [customValues, setCustomValues] = useState<Record<string, string>>({});
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const hiddenBuiltins = new Set(portalSettings.hiddenBuiltinFields || []);
  const customFields = portalSettings.customRegistrationFields || [];

  useEffect(() => {
    if (user?.department && departments.includes(user.department)) {
      setDepartment(user.department);
    } else if (departments.length > 0 && !departments.includes(department)) {
      setDepartment(departments[0]);
    }
  }, [departments, department, user?.department]);

  if (!user) {
    return (
      <main className="mx-auto max-w-xl px-6 py-16">
        <div className="border border-[#E5DEC9] bg-white p-8 text-center">
          <h1 className="font-serif text-2xl font-semibold text-[#1C1917]">Sign in required</h1>
          <p className="mt-2 text-sm text-[#57534E]">
            Please sign in with Google or Email to complete event registration.
          </p>
          <button
            type="button"
            onClick={() => onNavigate('login')}
            className="mt-6 cursor-pointer bg-[#1E3A8A] px-6 py-2.5 text-sm font-semibold text-white hover:bg-[#172554]"
          >
            Go to Sign in
          </button>
        </div>
      </main>
    );
  }

  if (!user.verified) {
    return (
      <main className="mx-auto max-w-xl px-6 py-16">
        <div className="border border-[#E5DEC9] bg-white p-8">
          <h1 className="font-serif text-2xl font-semibold text-[#1C1917]">
            Verify your account to register
          </h1>
          <div className="mt-4">
            <EmailVerificationNotice />
          </div>
        </div>
      </main>
    );
  }

  if (user.role !== 'admin' && user.accessStatus !== 'approved') {
    return <AccessGateNotice portalSettings={portalSettings} />;
  }

  if (!event) {
    return (
      <main className="mx-auto max-w-xl px-6 py-16">
        <div className="border border-[#E5DEC9] bg-white p-8 text-center">
          <h1 className="font-serif text-2xl font-semibold text-[#1C1917]">Event not found</h1>
          <p className="mt-2 text-sm text-[#57534E]">
            The selected event could not be loaded or may have been removed.
          </p>
          <button
            type="button"
            onClick={() => onNavigate('events')}
            className="mt-6 cursor-pointer bg-[#1E3A8A] px-6 py-2.5 text-sm font-semibold text-white hover:bg-[#172554]"
          >
            Back to Events
          </button>
        </div>
      </main>
    );
  }

  const isSportsEvent = isSportsEventCategory(event.category);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    const cleanPhone = phone.replace(/[\s-]/g, '');
    const showEmail = !hiddenBuiltins.has('email');
    const showDept = !hiddenBuiltins.has('department');
    const showSemester = !hiddenBuiltins.has('semester');
    const showNotes = !hiddenBuiltins.has('notes');

    const effectiveEmail = showEmail ? email.trim() : '';
    const effectiveDept = showDept
      ? department.trim()
      : (user.department || departments[0] || 'IT').trim();
    const effectiveSemester = showSemester ? semester : 1;
    const effectiveNotes = showNotes ? notes.trim() : '';

    if (firstName.trim().length < 2 || firstName.trim().length > 50) {
      setError('First name must be between 2 and 50 characters.');
      return;
    }
    if (lastName.trim().length < 2 || lastName.trim().length > 50) {
      setError('Last name must be between 2 and 50 characters.');
      return;
    }
    if (effectiveEmail !== '' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(effectiveEmail)) {
      setError('Please enter a valid email address, or leave it empty.');
      return;
    }
    if (!/^(\+92|0)3[0-9]{9}$/.test(cleanPhone)) {
      setError('Please enter a valid mobile number, for example 03001234567.');
      return;
    }
    if (!effectiveDept || effectiveDept.length < 2) {
      setError('Please select a valid department.');
      return;
    }
    if (!/^[A-Za-z0-9\-\/]{3,30}$/.test(rollNumber.trim())) {
      setError('Please enter a valid roll number (letters, numbers, - or /).');
      return;
    }
    if (effectiveNotes.length > 255) {
      setError('Notes must be 255 characters or fewer.');
      return;
    }

    const customPayload: Record<string, string> = {};
    for (const fld of customFields) {
      const rawVal = (customValues[fld.id] || '').trim();
      if (fld.required && !rawVal) {
        setError(`Please fill in "${fld.label}".`);
        return;
      }
      if (rawVal) {
        customPayload[fld.label] = rawVal.slice(0, 300);
      }
    }

    const submittedRole: ParticipantRole = isSportsEvent ? participantRole : 'Participant';

    setSubmitting(true);
    try {
      await createRegistration(user.id, {
        event_id: event.id,
        first_name: firstName.trim(),
        last_name: lastName.trim(),
        email: effectiveEmail,
        phone: cleanPhone,
        department: effectiveDept,
        roll_number: rollNumber.trim(),
        semester: effectiveSemester,
        participant_role: submittedRole,
        notes: effectiveNotes,
        custom_fields: customPayload,
      });
      onSuccess(
        isSportsEvent
          ? `Registration confirmed (${submittedRole}) for ${event.title}.`
          : `Registration confirmed for ${event.title}.`
      );
    } catch (err) {
      setError(formatFirebaseErrorMessage(err) || 'Unable to complete registration.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="mx-auto max-w-2xl px-6 py-10">
      <motion.button
        type="button"
        whileHover={{ x: -2 }}
        whileTap={{ scale: 0.97 }}
        onClick={() => onNavigate('events')}
        className="inline-flex cursor-pointer items-center gap-1.5 border border-white/80 bg-white/92 px-3.5 py-1.5 text-xs font-semibold text-[#1C1917] shadow-xs backdrop-blur-md transition-colors hover:bg-white"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        Back to Events
      </motion.button>

      <div className="mt-4 border border-white/80 bg-white/95 p-6 shadow-lg backdrop-blur-md sm:p-8">
        <div className="border-b border-[#E5DEC9] pb-5">
          <p className="text-xs font-semibold uppercase tracking-widest text-[#9A3412]">
            Event Registration · {event.category}
          </p>
          <h1 className="mt-1 font-serif text-3xl font-semibold text-[#1C1917]">{event.title}</h1>
          <div className="mt-3 flex flex-wrap items-center gap-4 text-xs text-[#57534E]">
            <span className="inline-flex items-center gap-1.5 font-mono tabular-nums">
              <Calendar className="h-3.5 w-3.5 text-[#78716C]" />
              {formatDateDisplay(event.event_date)} at {formatTimeDisplay(event.event_time)}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <MapPin className="h-3.5 w-3.5 text-[#78716C]" />
              {event.venue}
            </span>
          </div>
        </div>

        <AnimatePresence>
          {error && (
            <motion.div
              role="alert"
              initial={{ opacity: 0, y: -4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              className="mt-5 border border-[#9A3412]/40 bg-[#9A3412]/5 px-4 py-3 text-sm font-medium text-[#9A3412]"
            >
              {error}
            </motion.div>
          )}
        </AnimatePresence>

        <form onSubmit={handleSubmit} className="mt-6 space-y-5">
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
            <div>
              <label htmlFor="reg-first-name" className="block text-xs font-semibold text-[#1C1917]">
                First name
              </label>
              <input
                id="reg-first-name"
                type="text"
                required
                value={firstName}
                onChange={(e) => setFirstName(e.target.value)}
                className="mt-1.5 w-full border border-[#D6CEBE] bg-[#FBF9F5] px-3.5 py-2.5 text-sm text-[#1C1917] focus:border-[#1E3A8A] focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="reg-last-name" className="block text-xs font-semibold text-[#1C1917]">
                Last name
              </label>
              <input
                id="reg-last-name"
                type="text"
                required
                value={lastName}
                onChange={(e) => setLastName(e.target.value)}
                className="mt-1.5 w-full border border-[#D6CEBE] bg-[#FBF9F5] px-3.5 py-2.5 text-sm text-[#1C1917] focus:border-[#1E3A8A] focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
            {!hiddenBuiltins.has('email') && (
              <div>
                <label htmlFor="reg-email" className="block text-xs font-semibold text-[#1C1917]">
                  Email (optional)
                </label>
                <input
                  id="reg-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="student@pu.edu.pk"
                  className="mt-1.5 w-full border border-[#D6CEBE] bg-[#FBF9F5] px-3.5 py-2.5 text-sm text-[#1C1917] focus:border-[#1E3A8A] focus:bg-white focus:outline-none"
                />
              </div>
            )}

            <div className={hiddenBuiltins.has('email') ? 'sm:col-span-2' : ''}>
              <label htmlFor="reg-phone" className="block text-xs font-semibold text-[#1C1917]">
                Contact number
              </label>
              <input
                id="reg-phone"
                type="tel"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="03001234567"
                className="mt-1.5 w-full border border-[#D6CEBE] bg-[#FBF9F5] px-3.5 py-2.5 font-mono text-sm text-[#1C1917] focus:border-[#1E3A8A] focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-5 sm:grid-cols-3">
            {!hiddenBuiltins.has('department') && (
              <div>
                <label htmlFor="reg-dept" className="block text-xs font-semibold text-[#1C1917]">
                  Department
                </label>
                <select
                  id="reg-dept"
                  value={department}
                  onChange={(e) => setDepartment(e.target.value)}
                  className="mt-1.5 w-full border border-[#D6CEBE] bg-[#FBF9F5] px-3.5 py-2.5 text-sm text-[#1C1917] focus:border-[#1E3A8A] focus:bg-white focus:outline-none"
                >
                  {departments.map((dept) => (
                    <option key={dept} value={dept}>
                      {dept}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div
              className={
                hiddenBuiltins.has('department') && hiddenBuiltins.has('semester')
                  ? 'sm:col-span-3'
                  : ''
              }
            >
              <label htmlFor="reg-roll" className="block text-xs font-semibold text-[#1C1917]">
                Roll number
              </label>
              <input
                id="reg-roll"
                type="text"
                required
                value={rollNumber}
                onChange={(e) => setRollNumber(e.target.value)}
                placeholder="BSIT-F23-014"
                className="mt-1.5 w-full border border-[#D6CEBE] bg-[#FBF9F5] px-3.5 py-2.5 font-mono text-sm text-[#1C1917] focus:border-[#1E3A8A] focus:bg-white focus:outline-none"
              />
            </div>

            {!hiddenBuiltins.has('semester') && (
              <div>
                <label htmlFor="reg-semester" className="block text-xs font-semibold text-[#1C1917]">
                  Semester
                </label>
                <select
                  id="reg-semester"
                  value={semester}
                  onChange={(e) => setSemester(Number(e.target.value))}
                  className="mt-1.5 w-full border border-[#D6CEBE] bg-[#FBF9F5] px-3.5 py-2.5 text-sm text-[#1C1917] focus:border-[#1E3A8A] focus:bg-white focus:outline-none"
                >
                  {[1, 2, 3, 4, 5, 6, 7, 8].map((sem) => (
                    <option key={sem} value={sem}>
                      Semester {sem}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          {isSportsEvent && (
            <div>
              <span className="block text-xs font-semibold text-[#1C1917]">
                Sports Participation Role
              </span>
              <p className="mt-0.5 text-[11px] text-[#57534E]">
                Choose whether you are registering as an active Player or as a Supporter.
              </p>
              <div className="mt-2 grid grid-cols-1 gap-3 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() => setParticipantRole('Player')}
                  className={`flex cursor-pointer items-start gap-3 border p-3.5 text-left transition-all ${
                    participantRole === 'Player'
                      ? 'border-[#1E3A8A] bg-[#0F2557] text-white shadow-sm'
                      : 'border-[#D6CEBE] bg-[#FBF9F5] text-[#1C1917] hover:border-[#1E3A8A]'
                  }`}
                >
                  <div
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
                      participantRole === 'Player'
                        ? 'bg-white/15 text-sky-200'
                        : 'bg-[#1E3A8A]/10 text-[#1E3A8A]'
                    }`}
                  >
                    <Trophy className="h-4 w-4" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold">Player (Active Participant)</p>
                    <p
                      className={`mt-0.5 text-[11px] ${
                        participantRole === 'Player' ? 'text-blue-100' : 'text-[#57534E]'
                      }`}
                    >
                      Competing athlete or team squad member
                    </p>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setParticipantRole('Supporter')}
                  className={`flex cursor-pointer items-start gap-3 border p-3.5 text-left transition-all ${
                    participantRole === 'Supporter'
                      ? 'border-[#1E3A8A] bg-[#0F2557] text-white shadow-sm'
                      : 'border-[#D6CEBE] bg-[#FBF9F5] text-[#1C1917] hover:border-[#1E3A8A]'
                  }`}
                >
                  <div
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
                      participantRole === 'Supporter'
                        ? 'bg-white/15 text-sky-200'
                        : 'bg-[#1E3A8A]/10 text-[#1E3A8A]'
                    }`}
                  >
                    <Flag className="h-4 w-4" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold">Supporter (Audience / Cheer)</p>
                    <p
                      className={`mt-0.5 text-[11px] ${
                        participantRole === 'Supporter' ? 'text-blue-100' : 'text-[#57534E]'
                      }`}
                    >
                      Attending in support of department or team
                    </p>
                  </div>
                </button>
              </div>
            </div>
          )}

          {/* Dynamic Admin-Configured Rows & Boxes */}
          {customFields.length > 0 && (
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
              {customFields.map((fld) => {
                const val = customValues[fld.id] || '';
                const inputId = `reg-custom-${fld.id}`;
                const colClass =
                  fld.width === 'full' || fld.type === 'textarea' ? 'sm:col-span-2' : '';
                return (
                  <div key={fld.id} className={colClass}>
                    <label htmlFor={inputId} className="block text-xs font-semibold text-[#1C1917]">
                      {fld.label}
                      {fld.required ? (
                        <span className="ml-1 text-[#9A3412]">*</span>
                      ) : (
                        <span className="ml-1 font-normal text-[#78716C]">(optional)</span>
                      )}
                    </label>

                    {fld.type === 'textarea' ? (
                      <textarea
                        id={inputId}
                        rows={3}
                        maxLength={300}
                        required={fld.required}
                        value={val}
                        onChange={(e) =>
                          setCustomValues((prev) => ({ ...prev, [fld.id]: e.target.value }))
                        }
                        placeholder={fld.placeholder}
                        className="mt-1.5 w-full border border-[#D6CEBE] bg-[#FBF9F5] px-3.5 py-2.5 text-sm text-[#1C1917] focus:border-[#1E3A8A] focus:bg-white focus:outline-none"
                      />
                    ) : fld.type === 'select' ? (
                      <select
                        id={inputId}
                        required={fld.required}
                        value={val}
                        onChange={(e) =>
                          setCustomValues((prev) => ({ ...prev, [fld.id]: e.target.value }))
                        }
                        className="mt-1.5 w-full border border-[#D6CEBE] bg-[#FBF9F5] px-3.5 py-2.5 text-sm text-[#1C1917] focus:border-[#1E3A8A] focus:bg-white focus:outline-none"
                      >
                        <option value="">{fld.placeholder || `-- Select ${fld.label} --`}</option>
                        {(fld.options || []).map((opt) => (
                          <option key={opt} value={opt}>
                            {opt}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <input
                        id={inputId}
                        type={fld.type}
                        required={fld.required}
                        maxLength={300}
                        value={val}
                        onChange={(e) =>
                          setCustomValues((prev) => ({ ...prev, [fld.id]: e.target.value }))
                        }
                        placeholder={fld.placeholder}
                        className="mt-1.5 w-full border border-[#D6CEBE] bg-[#FBF9F5] px-3.5 py-2.5 text-sm text-[#1C1917] focus:border-[#1E3A8A] focus:bg-white focus:outline-none"
                      />
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {!hiddenBuiltins.has('notes') && (
            <div>
              <div className="flex items-center justify-between">
                <label htmlFor="reg-notes" className="block text-xs font-semibold text-[#1C1917]">
                  Notes (optional)
                </label>
                <span className="font-mono text-[11px] tabular-nums text-[#78716C]">
                  {notes.length}/255
                </span>
              </div>
              <textarea
                id="reg-notes"
                rows={3}
                maxLength={255}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Anything the organizer should know (team name, accessibility requirements, etc.)"
                className="mt-1.5 w-full border border-[#D6CEBE] bg-[#FBF9F5] px-3.5 py-2.5 text-sm text-[#1C1917] focus:border-[#1E3A8A] focus:bg-white focus:outline-none"
              />
            </div>
          )}

          <div className="flex flex-wrap items-center justify-end gap-3 border-t border-[#E5DEC9] pt-5">
            <button
              type="button"
              onClick={() => onNavigate('events')}
              className="cursor-pointer border border-[#D6CEBE] bg-white px-5 py-2.5 text-sm font-semibold text-[#44403C] hover:border-[#1C1917]"
            >
              Cancel
            </button>
            <motion.button
              type="submit"
              whileHover={{ y: -1 }}
              whileTap={{ scale: 0.98 }}
              disabled={submitting}
              className="cursor-pointer bg-[#1E3A8A] px-6 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#172554] disabled:opacity-60"
            >
              {submitting ? 'Confirming...' : 'Confirm registration'}
            </motion.button>
          </div>
        </form>
      </div>
    </main>
  );
}
