import React, { useEffect, useState } from 'react';
import { Clock, Mail, MapPin, Phone } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { AccessGateNotice } from '../components/AccessGateNotice';
import { EmailVerificationNotice, SignInMethodsPanel } from '../components/SignInMethodsPanel';
import { useAuth } from '../context/AuthContext';
import { formatFirebaseErrorMessage, sendContactMessage } from '../services/campusFirestore';
import type { PortalSettings } from '../types';

interface ContactPageProps {
  portalSettings: PortalSettings;
}

export function ContactPage({ portalSettings }: ContactPageProps) {
  const { user } = useAuth();
  const [name, setName] = useState(user?.name || '');
  const [email, setEmail] = useState(user?.email || '');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (user) {
      setName(user.name);
      setEmail(user.email);
    } else {
      setName('');
      setEmail('');
    }
  }, [user]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setError('');
    setSuccess('');

    if (name.trim().length < 2) {
      setError('Please enter your full name.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError('Please enter a valid email address.');
      return;
    }
    if (message.trim().length < 5) {
      setError('Please write a message (at least 5 characters).');
      return;
    }

    setSubmitting(true);
    try {
      await sendContactMessage(user.id, {
        name: name.trim(),
        email: email.trim(),
        subject: subject.trim() || 'General Campus Inquiry',
        message: message.trim(),
      });
      setSuccess('Your inquiry has been delivered to the campus administration desk.');
      setSubject('');
      setMessage('');
    } catch (err) {
      setError(formatFirebaseErrorMessage(err) || 'Unable to send message.');
    } finally {
      setSubmitting(false);
    }
  };

  if (user && user.verified && user.role !== 'admin' && user.accessStatus !== 'approved') {
    return <AccessGateNotice portalSettings={portalSettings} />;
  }

  return (
    <main className="mx-auto max-w-5xl px-6 py-10">
      <div className="border border-white/80 bg-white/92 p-6 shadow-md backdrop-blur-md sm:p-8">
        <p className="text-xs font-semibold uppercase tracking-widest text-[#9A3412]">
          Campus Administration Desk
        </p>
        <h1 className="mt-1 font-serif text-4xl font-semibold text-[#1C1917]">
          Contact {portalSettings.campusSubtitle}
        </h1>
        <p className="mt-2 text-sm text-[#57534E]">{portalSettings.contactDescription}</p>
      </div>

      <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-5">
          <div className="border border-[#E5DEC9] bg-white p-6">
            <h2 className="font-serif text-xl font-semibold text-[#1C1917]">Campus Directory</h2>
            <dl className="mt-4 divide-y divide-[#F0EAE0] text-sm">
              <div className="py-3">
                <dt className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#78716C]">
                  <MapPin className="h-3.5 w-3.5" />
                  Location
                </dt>
                <dd className="mt-1 text-[#1C1917]">{portalSettings.contactAddress}</dd>
              </div>
              <div className="py-3">
                <dt className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#78716C]">
                  <Clock className="h-3.5 w-3.5" />
                  Office Hours
                </dt>
                <dd className="mt-1 font-mono text-xs tabular-nums text-[#1C1917]">
                  {portalSettings.officeHours}
                </dd>
              </div>
              {portalSettings.contactPhone && (
                <div className="py-3">
                  <dt className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#78716C]">
                    <Phone className="h-3.5 w-3.5" />
                    Campus Helpline
                  </dt>
                  <dd className="mt-1 font-mono text-xs text-[#1E3A8A]">
                    <a
                      href={`tel:${portalSettings.contactPhone.replace(/\s+/g, '')}`}
                      className="hover:underline"
                    >
                      {portalSettings.contactPhone}
                    </a>
                  </dd>
                </div>
              )}
              {portalSettings.contactEmail && (
                <div className="py-3">
                  <dt className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#78716C]">
                    <Mail className="h-3.5 w-3.5" />
                    Student Affairs Email
                  </dt>
                  <dd className="mt-1 font-mono text-xs text-[#1E3A8A]">
                    <a
                      href={`mailto:${portalSettings.contactEmail}`}
                      className="hover:underline"
                    >
                      {portalSettings.contactEmail}
                    </a>
                  </dd>
                </div>
              )}
            </dl>
          </div>
        </div>

        <div className="border border-[#E5DEC9] bg-white p-6 sm:p-8 lg:col-span-7">
          <h2 className="font-serif text-2xl font-semibold text-[#1C1917]">Send an Inquiry</h2>

          <AnimatePresence>
            {error && (
              <motion.div
                role="alert"
                initial={{ opacity: 0, y: -4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                className="mt-4 border border-[#9A3412]/40 bg-[#9A3412]/5 px-4 py-3 text-sm font-medium text-[#9A3412]"
              >
                {error}
              </motion.div>
            )}
            {success && (
              <motion.div
                role="status"
                initial={{ opacity: 0, y: -4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                className="mt-4 border border-[#14532D]/30 bg-[#14532D]/5 px-4 py-3 text-sm font-medium text-[#14532D]"
              >
                {success}
              </motion.div>
            )}
          </AnimatePresence>

          {!user ? (
            <div className="mt-5 space-y-4 border border-[#E5DEC9] bg-[#FAF7F0] p-6">
              <div>
                <p className="text-sm font-semibold text-[#1C1917]">
                  Sign in required to submit an inquiry
                </p>
                <p className="mt-1 text-xs leading-relaxed text-[#57534E]">
                  To verify student identity and prevent spam, please sign in with Google or Email
                  before sending a message.
                </p>
              </div>
              <SignInMethodsPanel variant="compact" />
            </div>
          ) : !user.verified ? (
            <div className="mt-5">
              <EmailVerificationNotice />
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="mt-5 space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="contact-name" className="block text-xs font-semibold text-[#1C1917]">
                    Full name
                  </label>
                  <input
                    id="contact-name"
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="mt-1.5 w-full border border-[#D6CEBE] bg-[#FBF9F5] px-3.5 py-2.5 text-sm text-[#1C1917] focus:border-[#1E3A8A] focus:bg-white focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="contact-email" className="block text-xs font-semibold text-[#1C1917]">
                    Email address
                  </label>
                  <input
                    id="contact-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="student@pu.edu.pk"
                    className="mt-1.5 w-full border border-[#D6CEBE] bg-[#FBF9F5] px-3.5 py-2.5 text-sm text-[#1C1917] focus:border-[#1E3A8A] focus:bg-white focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="contact-subject" className="block text-xs font-semibold text-[#1C1917]">
                  Subject
                </label>
                <input
                  id="contact-subject"
                  type="text"
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  placeholder="e.g., Moot Court Team Registration Query"
                  className="mt-1.5 w-full border border-[#D6CEBE] bg-[#FBF9F5] px-3.5 py-2.5 text-sm text-[#1C1917] focus:border-[#1E3A8A] focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="contact-message" className="block text-xs font-semibold text-[#1C1917]">
                  Message
                </label>
                <textarea
                  id="contact-message"
                  rows={4}
                  required
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Write your question or request..."
                  className="mt-1.5 w-full border border-[#D6CEBE] bg-[#FBF9F5] px-3.5 py-2.5 text-sm text-[#1C1917] focus:border-[#1E3A8A] focus:bg-white focus:outline-none"
                />
              </div>

              <motion.button
                type="submit"
                whileHover={{ y: -1 }}
                whileTap={{ scale: 0.98 }}
                disabled={submitting}
                className="cursor-pointer bg-[#1E3A8A] px-6 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#172554] disabled:opacity-60"
              >
                {submitting ? 'Sending...' : 'Send Message'}
              </motion.button>
            </form>
          )}
        </div>
      </div>
    </main>
  );
}
