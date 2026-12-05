import React, { useState } from 'react';
import { ArrowLeft, Calendar, MapPin } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { EmailVerificationNotice } from '../components/SignInMethodsPanel';
import { useAuth } from '../context/AuthContext';
import type { AppPage } from '../context/AuthContext';
import { createRegistration, formatFirebaseErrorMessage } from '../services/campusFirestore';
import type { CampusEvent } from '../types';
import { formatDateDisplay, formatTimeDisplay } from '../utils/formatters';

interface RegisterPageProps {
  event: CampusEvent | undefined;
  onSuccess: (message: string) => void;
  onNavigate: (page: AppPage) => void;
}

export function RegisterPage({ event, onSuccess, onNavigate }: RegisterPageProps) {
  const { user } = useAuth();

  const nameParts = (user?.name || '').trim().split(/\s+/);
  const [firstName, setFirstName] = useState(nameParts[0] || '');
  const [lastName, setLastName] = useState(nameParts.slice(1).join(' ') || '');
  const [email, setEmail] = useState(user?.email || '');
  const [phone, setPhone] = useState('');
  const [department, setDepartment] = useState<'IT' | 'Law'>('IT');
  const [rollNumber, setRollNumber] = useState('');
  const [semester, setSemester] = useState<number>(1);
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (!user) {
    return (
      <main className="mx-auto max-w-xl px-6 py-16">
        <div className="border border-[#E5DEC9] bg-white p-8 text-center">
          <h1 className="font-serif text-2xl font-semibold text-[#1C1917]">Sign in required</h1>
          <p className="mt-2 text-sm text-[#57534E]">
            Please sign in with Google, Email, or Phone to complete event registration.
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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    const cleanPhone = phone.replace(/[\s-]/g, '');
    if (firstName.trim().length < 2 || firstName.trim().length > 50) {
      setError('First name must be between 2 and 50 characters.');
      return;
    }
    if (lastName.trim().length < 2 || lastName.trim().length > 50) {
      setError('Last name must be between 2 and 50 characters.');
      return;
    }
    if (email.trim() !== '' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError('Please enter a valid email address, or leave it empty.');
      return;
    }
    if (!/^(\+92|0)3[0-9]{9}$/.test(cleanPhone)) {
      setError('Please enter a valid mobile number, for example 03001234567.');
      return;
    }
    if (!/^[A-Za-z0-9\-\/]{3,30}$/.test(rollNumber.trim())) {
      setError('Please enter a valid roll number (letters, numbers, - or /).');
      return;
    }
    if (notes.trim().length > 255) {
      setError('Notes must be 255 characters or fewer.');
      return;
    }

    setSubmitting(true);
    try {
      await createRegistration(user.id, {
        event_id: event.id,
        first_name: firstName.trim(),
        last_name: lastName.trim(),
        email: email.trim(),
        phone: cleanPhone,
        department,
        roll_number: rollNumber.trim(),
        semester,
        notes: notes.trim(),
      });
      onSuccess(`Registration confirmed for ${event.title}.`);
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

            <div>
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
            <div>
              <label htmlFor="reg-dept" className="block text-xs font-semibold text-[#1C1917]">
                Department
              </label>
              <select
                id="reg-dept"
                value={department}
                onChange={(e) => setDepartment(e.target.value as 'IT' | 'Law')}
                className="mt-1.5 w-full border border-[#D6CEBE] bg-[#FBF9F5] px-3.5 py-2.5 text-sm text-[#1C1917] focus:border-[#1E3A8A] focus:bg-white focus:outline-none"
              >
                <option value="IT">IT</option>
                <option value="Law">Law</option>
              </select>
            </div>

            <div>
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
          </div>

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
