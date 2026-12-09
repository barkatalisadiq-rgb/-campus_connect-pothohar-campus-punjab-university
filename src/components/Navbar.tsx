import { useState } from 'react';
import { Menu, X } from 'lucide-react';
import { AnimatePresence, motion, useScroll, useSpring } from 'motion/react';
import { useAuth } from '../context/AuthContext';
import type { AppPage } from '../context/AuthContext';
import { ThemeSwitcher } from './ThemeSwitcher';
import { UpdatesBell } from './UpdatesBell';

interface NavbarProps {
  currentPage: AppPage;
  portalName?: string;
  onNavigate: (page: AppPage) => void;
}

export function Navbar({ currentPage, portalName = 'Campus Connect', onNavigate }: NavbarProps) {
  const { user, logout } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, {
    stiffness: 240,
    damping: 32,
    restDelta: 0.001,
  });

  const handleNav = (page: AppPage) => {
    setMobileOpen(false);
    onNavigate(page);
  };

  const navItems: { label: string; page: AppPage }[] = [
    { label: 'Events', page: 'events' },
    { label: 'My Passes', page: 'my-registrations' },
    { label: 'Campus Life', page: 'campus-life' },
    { label: 'Notices', page: 'notices' },
    { label: 'Contact', page: 'contact' },
    { label: 'Admin', page: 'admin' },
  ];

  return (
    <header className="sticky top-0 z-30 border-b border-[#E5DEC9] bg-[#FBF9F5]/95 backdrop-blur-sm">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-6 py-4">
        {/* Zone 1: Single text element wordmark */}
        <motion.button
          type="button"
          whileHover={{ x: 1 }}
          whileTap={{ scale: 0.98 }}
          onClick={() => handleNav('home')}
          className="cursor-pointer whitespace-nowrap shrink-0 font-serif text-xl font-semibold tracking-tight text-[#1C1917] transition-colors hover:text-[#1E3A8A] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#1E3A8A]"
        >
          {portalName}
        </motion.button>

        {/* Zone 2: Concise single-line navigation links */}
        <nav
          aria-label="Primary Navigation"
          className="hidden items-center gap-5 md:flex"
        >
          {navItems.map((item) => {
            const isActive =
              currentPage === item.page ||
              (item.page === 'events' && currentPage === 'register');
            return (
              <button
                key={item.page}
                type="button"
                onClick={() => handleNav(item.page)}
                className={`relative cursor-pointer whitespace-nowrap shrink-0 py-1.5 text-sm font-medium transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#1E3A8A] ${
                  isActive ? 'text-[#1E3A8A]' : 'text-[#57534E] hover:text-[#1C1917]'
                }`}
              >
                {item.label}
                {isActive && (
                  <motion.span
                    layoutId="navbar-active-underline"
                    transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                    className="absolute right-0 bottom-0 left-0 h-0.5 bg-[#1E3A8A]"
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Updates bell, theme switcher & primary action */}
        <div className="flex items-center gap-2.5 shrink-0">
          <UpdatesBell onNavigate={handleNav} />
          <div className="hidden md:inline-flex">
            <ThemeSwitcher idPrefix="desktop" showLabels="responsive" />
          </div>
          {user ? (
            <motion.button
              type="button"
              whileHover={{ y: -1 }}
              whileTap={{ scale: 0.97 }}
              onClick={() => {
                logout();
                handleNav('home');
              }}
              className="hidden cursor-pointer whitespace-nowrap shrink-0 border border-[#D6CEBE] bg-white px-4 py-2 text-xs font-semibold text-[#1C1917] transition-colors duration-150 hover:border-[#1C1917] hover:bg-[#F3EFE6] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E3A8A] md:inline-flex"
            >
              Log out ({user.name.split(' ')[0]})
            </motion.button>
          ) : (
            <motion.button
              type="button"
              whileHover={{ y: -1 }}
              whileTap={{ scale: 0.97 }}
              onClick={() => handleNav('login')}
              className="hidden cursor-pointer whitespace-nowrap shrink-0 bg-[#1E3A8A] px-4 py-2 text-xs font-semibold text-white transition-colors duration-150 hover:bg-[#172554] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E3A8A] md:inline-flex"
            >
              Log in
            </motion.button>
          )}

          <motion.button
            type="button"
            whileTap={{ scale: 0.94 }}
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            onClick={() => setMobileOpen((prev) => !prev)}
            className="inline-flex h-10 w-10 cursor-pointer items-center justify-center border border-[#E5DEC9] bg-white text-[#1C1917] md:hidden"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </motion.button>
        </div>
      </div>

      {/* Subtle Editorial Reading Depth Bar */}
      <motion.div
        aria-hidden="true"
        style={{ scaleX }}
        className="h-[2px] origin-left bg-[#1E3A8A]/75"
      />

      {/* Mobile Drawer */}
      <AnimatePresence initial={false}>
        {mobileOpen && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            className="overflow-hidden border-t border-[#E5DEC9] bg-[#FBF9F5] px-6 md:hidden"
          >
            <div className="flex flex-col gap-2 py-4">
              {navItems.map((item) => {
                const isActive =
                  currentPage === item.page ||
                  (item.page === 'events' && currentPage === 'register');
                return (
                  <button
                    key={item.page}
                    type="button"
                    onClick={() => handleNav(item.page)}
                    className={`w-full cursor-pointer py-2.5 text-left text-sm font-medium transition-colors ${
                      isActive ? 'text-[#1E3A8A] font-semibold' : 'text-[#44403C]'
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
              <div className="mt-2 flex items-center justify-between border-t border-[#E5DEC9] pt-3">
                <span className="text-xs font-semibold text-[#57534E]">Theme</span>
                <ThemeSwitcher idPrefix="mobile" showLabels="always" />
              </div>
              <div className="mt-1 border-t border-[#E5DEC9] pt-3">
                {user ? (
                  <button
                    type="button"
                    onClick={() => {
                      logout();
                      handleNav('home');
                    }}
                    className="w-full cursor-pointer border border-[#D6CEBE] bg-white px-4 py-2.5 text-sm font-semibold text-[#1C1917]"
                  >
                    Log out ({user.name})
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => handleNav('login')}
                    className="w-full cursor-pointer bg-[#1E3A8A] px-4 py-2.5 text-sm font-semibold text-white"
                  >
                    Log in
                  </button>
                )}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
