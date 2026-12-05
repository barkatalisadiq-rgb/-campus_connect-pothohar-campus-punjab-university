import { useCallback, useEffect, useState } from 'react';
import { AnimatePresence, motion, MotionConfig } from 'motion/react';
import { CampusCrest } from './components/CampusCrest';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Navbar } from './components/Navbar';
import { AuthProvider, useAuth } from './context/AuthContext';
import type { AppPage } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import { AdminPage } from './pages/AdminPage';
import { AuthPage } from './pages/AuthPage';
import { ContactPage } from './pages/ContactPage';
import { EventsPage } from './pages/EventsPage';
import { HomePage } from './pages/HomePage';
import { MyRegistrationsPage } from './pages/MyRegistrationsPage';
import { NoticesPage } from './pages/NoticesPage';
import { PanaflexPage } from './pages/PanaflexPage';
import { RegisterPage } from './pages/RegisterPage';
import { fetchEvents, fetchNotices } from './services/campusFirestore';
import type { AuthUser, CampusEvent, CampusNotice } from './types';

function getInitialPage(): AppPage {
  if (typeof window !== 'undefined') {
    const params = new URLSearchParams(window.location.search);
    if (window.location.hash === '#panaflex' || params.get('page') === 'panaflex') {
      return 'panaflex';
    }
  }
  return 'events';
}

function CampusConnectShell() {
  const { user, authReady } = useAuth();
  const [currentPage, setCurrentPage] = useState<AppPage>(getInitialPage);
  const [selectedEventId, setSelectedEventId] = useState<string | null>(null);
  const [pendingRedirect, setPendingRedirect] = useState<{
    page: AppPage;
    eventId?: string;
  } | null>(null);

  const [events, setEvents] = useState<CampusEvent[]>([]);
  const [notices, setNotices] = useState<CampusNotice[]>([]);
  const [loading, setLoading] = useState(true);
  const [flashMessage, setFlashMessage] = useState('');

  const loadPublicData = useCallback(async () => {
    if (!authReady) return;
    try {
      const [eventsData, noticesData] = await Promise.all([
        fetchEvents(user?.id ?? null),
        fetchNotices(),
      ]);
      setEvents(eventsData);
      setNotices(noticesData);
    } catch (err) {
      console.error('Failed to load campus data:', err);
    } finally {
      setLoading(false);
    }
  }, [authReady, user?.id]);

  useEffect(() => {
    void loadPublicData();
  }, [loadPublicData]);

  const handleNavigate = (page: AppPage, eventId?: string) => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
    if ((page === 'login' || page === 'signup') && eventId) {
      setPendingRedirect({ page: 'register', eventId });
      setSelectedEventId(eventId);
    } else if (eventId) {
      setSelectedEventId(eventId);
    }
    setCurrentPage(page);
  };

  const handleAuthSuccess = (loggedInUser: AuthUser) => {
    if (pendingRedirect) {
      const target = pendingRedirect;
      setPendingRedirect(null);
      if (target.eventId) setSelectedEventId(target.eventId);
      setCurrentPage(target.page);
      return;
    }
    if (loggedInUser.role === 'admin') {
      setCurrentPage('admin');
    } else {
      setCurrentPage('events');
    }
  };

  const handleRegistrationSuccess = async (message: string) => {
    setFlashMessage(message);
    await loadPublicData();
    setCurrentPage('events');
  };

  const selectedEvent = events.find((e) => e.id === selectedEventId);

  return (
    <div className="relative flex min-h-screen flex-col text-[#1C1917]">
      {/* Full-site Vivid Campus Background Photo */}
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 -z-10">
        <img
          src="/assets/aistudio/image_f282cf78.png"
          alt=""
          referrerPolicy="no-referrer"
          className="h-full w-full object-cover object-center"
        />
        <div className="absolute inset-0 bg-black/15 transition-colors duration-300 dark:bg-[#090B10]/74" />
      </div>

      <Navbar currentPage={currentPage} onNavigate={(page) => handleNavigate(page)} />

      <div className="flex-1">
        <AnimatePresence mode="wait">
          <motion.div
            key={currentPage}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
          >
            {currentPage === 'home' && (
              <HomePage events={events} notices={notices} onNavigate={handleNavigate} />
            )}

            {currentPage === 'events' && (
              <EventsPage
                events={events}
                loading={loading}
                flashMessage={flashMessage}
                onDismissFlash={() => setFlashMessage('')}
                onNavigate={handleNavigate}
              />
            )}

            {currentPage === 'register' && (
              <RegisterPage
                event={selectedEvent}
                onSuccess={handleRegistrationSuccess}
                onNavigate={(page) => handleNavigate(page)}
              />
            )}

            {currentPage === 'my-registrations' && (
              <MyRegistrationsPage
                onNavigate={(page) => handleNavigate(page)}
                onRefreshEvents={loadPublicData}
              />
            )}

            {currentPage === 'notices' && <NoticesPage notices={notices} loading={loading} />}

            {currentPage === 'contact' && <ContactPage />}

            {(currentPage === 'login' || currentPage === 'signup') && (
              <AuthPage
                mode={currentPage}
                onSuccess={handleAuthSuccess}
                onNavigate={(page) => handleNavigate(page)}
              />
            )}

            {currentPage === 'admin' && (
              <AdminPage events={events} notices={notices} onRefreshAll={loadPublicData} />
            )}

            {currentPage === 'panaflex' && (
              <PanaflexPage onNavigate={(page) => handleNavigate(page)} />
            )}
          </motion.div>
        </AnimatePresence>
      </div>

      <footer className="mt-16 border-t border-[#E5DEC9] bg-[#F3EFE6]/88 backdrop-blur-sm">
        <div className="mx-auto flex max-w-6xl flex-col justify-between gap-6 px-6 py-8 sm:flex-row sm:items-center">
          <div className="flex items-center gap-3">
            <CampusCrest className="h-9 w-9 shrink-0" />
            <div>
              <p className="font-serif text-base font-semibold text-[#1C1917]">Campus Connect</p>
              <p className="text-xs text-[#57534E]">
                University of the Punjab · Pothohar Campus, Gujar Khan
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-5 text-xs font-medium text-[#57534E]">
            <button
              type="button"
              onClick={() => handleNavigate('events')}
              className="cursor-pointer transition-colors hover:text-[#1C1917]"
            >
              Events
            </button>
            <button
              type="button"
              onClick={() => handleNavigate('notices')}
              className="cursor-pointer transition-colors hover:text-[#1C1917]"
            >
              Notices
            </button>
            <button
              type="button"
              onClick={() => handleNavigate('contact')}
              className="cursor-pointer transition-colors hover:text-[#1C1917]"
            >
              Contact
            </button>
            <button
              type="button"
              onClick={() => handleNavigate('admin')}
              className="cursor-pointer transition-colors hover:text-[#1C1917]"
            >
              Admin Portal
            </button>
            <button
              type="button"
              onClick={() => handleNavigate('panaflex')}
              className="cursor-pointer transition-colors hover:text-[#1E3A8A]"
            >
              Exhibition Panaflex (2×4 ft)
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <MotionConfig reducedMotion="user">
        <ThemeProvider>
          <AuthProvider>
            <CampusConnectShell />
          </AuthProvider>
        </ThemeProvider>
      </MotionConfig>
    </ErrorBoundary>
  );
}
