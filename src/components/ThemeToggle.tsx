import React from 'react';
import { Sun, Moon } from 'lucide-react';
import { useTheme } from '../contexts/ThemeContext';

interface ThemeToggleProps {
  className?: string;
}

export const ThemeToggle: React.FC<ThemeToggleProps> = ({ className = '' }) => {
  const { theme, toggleTheme } = useTheme();
  const isLight = theme === 'light';

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={isLight ? 'Switch to dark mode' : 'Switch to light mode'}
      title={isLight ? 'Switch to dark mode' : 'Switch to light mode'}
      data-testid="theme-toggle-btn"
      className={`w-8 h-8 rounded-md flex items-center justify-center bg-zinc-900/70 border border-white/[0.1] text-zinc-300 hover:text-white hover:border-zinc-500/50 hover:bg-zinc-800/80 transition-all duration-150 active:scale-[0.96] cursor-pointer shrink-0 ${className}`}
    >
      {isLight ? (
        <Moon className="w-3.5 h-3.5" strokeWidth={2} />
      ) : (
        <Sun className="w-3.5 h-3.5" strokeWidth={2} />
      )}
    </button>
  );
};
