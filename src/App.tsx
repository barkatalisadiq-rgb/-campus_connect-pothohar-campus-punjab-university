import { useCallback, useEffect, useState } from 'react';
import { AnimatePresence, motion, MotionConfig } from 'motion/react';
import { AccessGateNotice } from './components/AccessGateNotice';
import { CampusCrest } from './components/CampusCrest';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Navbar } from './components/Navbar';
import { AuthProvider, useAuth } from './context/AuthContext';
import type { AppPage } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import { AdminPage } from './pages/AdminPage';
import { AuthPage } from './pages/AuthPage';
import { CampusLifePage } from './pages/CampusLifePage';
import { ContactPage } from './pages/ContactPage';
import { EventsPage } from './pages/EventsPage';
import { HomePage } from './pages/HomePage';
import { MyRegistrationsPage } from './pages/MyRegistrationsPage';
import { NoticesPage } from './pages/NoticesPage';
import { RegisterPage } from './pages/RegisterPage';
import {
  DEFAULT_PORTAL_SETTINGS,
  fetchEvents,
  fetchNotices,
  fetchPortalSettings,
  fetchResources,
  fetchSocieties,
} from './services/campusFirestore';
import type {
  AuthUser,
  CampusEvent,
  CampusNotice,
  CampusResource,
  CampusSociety,
  PortalSettings,
} from './types';

function CampusConnectShell() {
  const { user, authReady } = useAuth();
  const [currentPage, setCurrentPage] = useState<AppPage>('events');
  const [selectedEventId, setSelectedEventId] = useState<string | null>(null);
  const [pendingRedirect, setPendingRedirect] = useState<{
    page: AppPage;
    eventId?: string;
  } | null>(null);

  const [events, setEvents] = useState<CampusEvent[]>([]);
  const [notices, setNotices] = useState<CampusNotice[]>([]);
  const [societies, setSocieties] = useState<CampusSociety[]>([]);
  const [resources, setResources] = useState<CampusResource[]>([]);
  const [portalSettings, setPortalSettings] = useState<PortalSettings>(DEFAULT_PORTAL_SETTINGS);
  const [loading, setLoading] = useState(true);
  const [flashMessage, setFlashMessage] = useState('');

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('mode') === 'resetPassword' && params.get('oobCode')) {
      setCurrentPage('login');
    }
  }, []);

  const loadPublicData = useCallback(async () => {
    if (!authReady) return;
    try {
      const [eventsData, noticesData, settingsData, societiesData, resourcesData] =
        await Promise.all([
          fetchEvents(user?.id ?? null),
          fetchNotices(),
          fetchPortalSettings(),
          fetchSocieties(),
          fetchResources(),
        ]);
      setEvents(eventsData);
      setNotices(noticesData);
      setPortalSettings(settingsData);
      setSocieties(societiesData);
      setResources(resourcesData);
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
    if (loggedInUser.role !== 'admin' && loggedInUser.accessStatus !== 'approved') {
      setPendingRedirect(null);
      setCurrentPage('my-registrations');
      return;
    }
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
  const isBlockedOrPendingLogin =
    user !== null &&
    user.verified &&
    user.role !== 'admin' &&
    user.accessStatus !== 'approved' &&
    currentPage !== 'admin' &&
    (user.accessStatus === 'blocked' ||
      currentPage === 'login' ||
      currentPage === 'signup' ||
      currentPage === 'register' ||
      currentPage === 'my-registrations' ||
      currentPage === 'contact');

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

      <Navbar
        currentPage={currentPage}
        portalName={portalSettings.portalName}
        onNavigate={(page) => handleNavigate(page)}
      />

      {user &&
        user.verified &&
        user.role !== 'admin' &&
        user.accessStatus === 'pending' &&
        !isBlockedOrPendingLogin &&
        currentPage !== 'admin' && (
          <div className="border-b border-amber-300 bg-amber-50/95 px-6 py-2.5 text-center text-xs font-medium text-amber-950 backdrop-blur-sm dark:border-amber-800 dark:bg-amber-950/90 dark:text-amber-200">
            Your student account is awaiting administrator approval.{' '}
            <button
              type="button"
              onClick={() => handleNavigate('my-registrations')}
              className="ml-1 cursor-pointer font-semibold underline"
            >
              Check approval status
            </button>
          </div>
        )}

      <div className="flex-1">
        {isBlockedOrPendingLogin ? (
          <AccessGateNotice portalSettings={portalSettings} />
        ) : (
          <AnimatePresence mode="wait">
            <motion.div
              key={currentPage}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            >
              {currentPage === 'home' && (
                <HomePage
                  events={events}
                  notices={notices}
                  portalSettings={portalSettings}
                  onNavigate={handleNavigate}
                />
              )}

              {currentPage === 'events' && (
                <EventsPage
                  events={events}
                  loading={loading}
                  flashMessage={flashMessage}
                  portalSettings={portalSettings}
                  onDismissFlash={() => setFlashMessage('')}
                  onNavigate={handleNavigate}
                />
              )}

              {currentPage === 'register' && (
                <RegisterPage
                  event={selectedEvent}
                  portalSettings={portalSettings}
                  onSuccess={handleRegistrationSuccess}
                  onNavigate={(page) => handleNavigate(page)}
                />
              )}

              {currentPage === 'my-registrations' && (
                <MyRegistrationsPage
                  portalSettings={portalSettings}
                  onNavigate={(page) => handleNavigate(page)}
                  onRefreshEvents={loadPublicData}
                />
              )}

              {currentPage === 'notices' && (
                <NoticesPage
                  notices={notices}
                  loading={loading}
                  portalSettings={portalSettings}
                />
              )}

              {currentPage === 'campus-life' && (
                <CampusLifePage
                  societies={societies}
                  resources={resources}
                  loading={loading}
                  portalSettings={portalSettings}
                  onNavigate={(page) => handleNavigate(page)}
                />
              )}

              {currentPage === 'contact' && <ContactPage portalSettings={portalSettings} />}

              {(currentPage === 'login' || currentPage === 'signup') && (
                <AuthPage
                  mode={currentPage}
                  departments={portalSettings.departments}
                  onSuccess={handleAuthSuccess}
                  onNavigate={(page) => handleNavigate(page)}
                />
              )}

              {currentPage === 'admin' && (
                <AdminPage
                  events={events}
                  notices={notices}
                  societies={societies}
                  resources={resources}
                  portalSettings={portalSettings}
                  onRefreshAll={loadPublicData}
                />
              )}
            </motion.div>
          </AnimatePresence>
        )}
      </div>

      <footer className="mt-16 border-t border-[#E5DEC9] bg-[#F3EFE6]/88 backdrop-blur-sm">
        <div className="mx-auto flex max-w-6xl flex-col justify-between gap-6 px-6 py-8 sm:flex-row sm:items-center">
          <div className="flex items-center gap-3">
            <CampusCrest className="h-9 w-9 shrink-0" />
            <div>
              <p className="font-serif text-base font-semibold text-[#1C1917]">
                {portalSettings.portalName}
              </p>
              <p className="text-xs text-[#57534E]">
                {portalSettings.campusName} · {portalSettings.campusSubtitle}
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
              onClick={() => handleNavigate('campus-life')}
              className="cursor-pointer transition-colors hover:text-[#1C1917]"
            >
              Campus Life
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
