import { Monitor, Moon, Sun } from 'lucide-react';
import { motion } from 'motion/react';
import { useTheme } from '../context/ThemeContext';
import type { ThemeMode } from '../context/ThemeContext';

interface ThemeSwitcherProps {
  idPrefix?: string;
  showLabels?: 'always' | 'responsive';
}

const THEME_OPTIONS: { mode: ThemeMode; label: string; title: string; Icon: typeof Sun }[] = [
  { mode: 'light', label: 'White', title: 'White (Light) theme', Icon: Sun },
  { mode: 'dark', label: 'Dark', title: 'Dark theme', Icon: Moon },
  { mode: 'system', label: 'System', title: 'Follow system theme', Icon: Monitor },
];

export function ThemeSwitcher({
  idPrefix = 'nav',
  showLabels = 'responsive',
}: ThemeSwitcherProps) {
  const { themeMode, setThemeMode } = useTheme();

  return (
    <div
      role="group"
      aria-label="Theme mode"
      className="inline-flex items-center border border-[#E5DEC9] bg-[#F3EFE6] p-0.5"
    >
      {THEME_OPTIONS.map(({ mode, label, title, Icon }) => {
        const active = themeMode === mode;
        return (
          <button
            key={mode}
            type="button"
            title={title}
            aria-label={title}
            aria-pressed={active}
            onClick={() => setThemeMode(mode)}
            className={`relative inline-flex cursor-pointer items-center gap-1.5 px-2.5 py-1.5 text-[11px] font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-[#1E3A8A] ${
              active ? 'text-[#1C1917]' : 'text-[#57534E] hover:text-[#1C1917]'
            }`}
          >
            {active && (
              <motion.span
                layoutId={`theme-switcher-active-${idPrefix}`}
                transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                className="absolute inset-0 bg-white shadow-xs dark:bg-[#2A3344]"
              />
            )}
            <Icon className="relative z-10 h-3.5 w-3.5 shrink-0" />
            <span
              className={`relative z-10 whitespace-nowrap ${
                showLabels === 'always' ? 'inline' : 'hidden xl:inline'
              }`}
            >
              {label}
            </span>
          </button>
        );
      })}
    </div>
  );
}
