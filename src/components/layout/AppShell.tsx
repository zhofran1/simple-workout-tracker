import React, { useState } from 'react';
import { motion } from 'motion/react';
import {
  CalendarDays,
  Download,
  Dumbbell,
  Play,
  Settings,
  TrendingUp,
  WifiOff,
  X,
} from 'lucide-react';
import { formatDateKeyDisplay } from '../../core/dateKey';
import { cn } from '../../core/utils';
import type { NavSection } from '../../core/types';
import { playUiSound } from '../../core/sounds';
import { useOnlineStatus, usePWAInstall } from '../../hooks/usePWAInstall';
import { Button, ModalDialog } from '../ui/Primitives';

interface PrimaryTab {
  id: Exclude<NavSection, 'settings'>;
  label: string;
  icon: React.FC<{ className?: string }>;
}

const PRIMARY_TABS: PrimaryTab[] = [
  { id: 'program', label: 'Program', icon: Dumbbell },
  { id: 'calendar', label: 'Sesi', icon: CalendarDays },
  { id: 'progress', label: 'Progres', icon: TrendingUp },
];

interface AppShellProps {
  activeSection: NavSection;
  onNavigate: (section: NavSection) => void;
  todayKey: string;
  onQuickStartWorkout: () => void;
  hasActiveSession: boolean;
  updateAvailable?: boolean;
  onApplyUpdate?: () => void;
  children: React.ReactNode;
}

export const AppShell: React.FC<AppShellProps> = ({
  activeSection,
  onNavigate,
  todayKey,
  onQuickStartWorkout,
  hasActiveSession,
  updateAvailable,
  onApplyUpdate,
  children,
}) => {
  const isOnline = useOnlineStatus();
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);
  const [installBannerDismissed, setInstallBannerDismissed] = useState(false);

  return (
    <div
      className="min-h-[100dvh] min-w-0 flex flex-col overflow-x-clip bg-zinc-50 dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100"
      onClickCapture={(event) => {
        const target = event.target;
        if (!(target instanceof Element)) return;
        const control = target.closest<HTMLElement>('button, [role="button"], a');
        if (
          !control ||
          control.hasAttribute('disabled') ||
          control.getAttribute('aria-disabled') === 'true' ||
          control.dataset.sound === 'none'
        ) {
          return;
        }
        playUiSound('tap');
      }}
    >
      {/* Three-Zone Top Header */}
      <header className="sticky top-0 z-30 pt-safe border-b border-zinc-200 dark:border-zinc-800/80 bg-white dark:bg-zinc-900 shadow-[0_1px_3px_rgba(24,34,26,0.04)] dark:shadow-none">
        <div className="max-w-7xl mx-auto h-14 sm:h-16 px-3.5 sm:px-4 lg:px-8 flex items-center justify-between gap-2 sm:gap-8">
          {/* Zone 1: Wordmark */}
          <a
            href="#calendar"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('calendar');
            }}
            className="min-h-[44px] inline-flex items-center gap-2.5 text-base sm:text-lg font-bold tracking-tight text-zinc-900 dark:text-zinc-50 whitespace-nowrap shrink-0"
          >
            <span>DASHBOARD</span>
          </a>

          {/* Zone 2: 3 Primary Navigation Tabs (Desktop) */}
          <nav
            aria-label="Navigasi utama"
            className="hidden md:flex items-center gap-6 h-full"
          >
            {PRIMARY_TABS.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeSection === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => onNavigate(tab.id)}
                  aria-current={isActive ? 'page' : undefined}
                  className={cn(
                    'relative h-full inline-flex items-center gap-2 px-1 text-sm whitespace-nowrap shrink-0 transition-colors cursor-pointer',
                    isActive
                      ? 'text-emerald-600 dark:text-emerald-400 font-semibold'
                      : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 font-medium'
                  )}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{tab.label}</span>
                  {isActive && (
                    <motion.span
                      layoutId="desktop-nav-indicator"
                      transition={{ type: 'spring', stiffness: 460, damping: 36 }}
                      aria-hidden="true"
                      className="absolute bottom-0 left-0 right-0 h-0.5 bg-emerald-600 dark:bg-emerald-400 rounded-full"
                    />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Quick Workout Action + Settings Gear */}
          <div className="flex items-center gap-2 shrink-0">
            <Button
              variant="primary"
              size="sm"
              data-sound={hasActiveSession ? undefined : 'none'}
              onClick={onQuickStartWorkout}
              className="min-h-[44px] sm:min-h-[40px] h-11 sm:h-10 px-3 sm:px-4"
            >
              <Play className="w-3.5 h-3.5" />
              <span className="hidden min-[360px]:inline">
                {hasActiveSession ? 'LANJUT SESI' : 'MULAI SESI'}
              </span>
              <span className="min-[360px]:hidden">{hasActiveSession ? 'LANJUT' : 'MULAI'}</span>
            </Button>

            <button
              type="button"
              onClick={() =>
                onNavigate(activeSection === 'settings' ? 'calendar' : 'settings')
              }
              aria-label="Pengaturan"
              aria-current={activeSection === 'settings' ? 'page' : undefined}
              title="Pengaturan & Cadangan"
              className={cn(
                'min-h-[44px] min-w-[44px] sm:min-h-[40px] sm:min-w-[40px] flex items-center justify-center rounded-lg border transition-[color,background-color,border-color,transform] duration-100 active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 cursor-pointer shrink-0',
                activeSection === 'settings'
                  ? 'border-emerald-500 bg-emerald-500/12 text-emerald-700 dark:text-emerald-300'
                  : 'border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 hover:border-zinc-300 dark:hover:bg-zinc-800 dark:hover:border-zinc-700'
              )}
            >
              <Settings className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="min-w-0 flex-1 w-full max-w-7xl mx-auto px-3.5 sm:px-4 lg:px-8 py-4 sm:py-6 pb-[calc(5.25rem+env(safe-area-inset-bottom,0px))] md:pb-10 space-y-4 sm:space-y-5">
        {/* Contextual Status Strip (Offline / App Update / Install) */}
        {(!isOnline ||
          updateAvailable ||
          (!installBannerDismissed && !isInstalled && (isInstallable || isIOS))) && (
          <div className="rounded-xl border border-zinc-200 dark:border-zinc-800/80 bg-white dark:bg-zinc-900 px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs text-zinc-500 dark:text-zinc-400">
            <div className="flex items-center justify-between gap-2">
              <span className="min-w-0 break-words">{formatDateKeyDisplay(todayKey)}</span>
              {!isOnline && (
                <span className="inline-flex items-center gap-1.5 text-amber-600 dark:text-amber-400 font-medium shrink-0">
                  <WifiOff className="w-3.5 h-3.5" />
                  Mode Offline
                </span>
              )}
            </div>
            {(updateAvailable || (!installBannerDismissed && !isInstalled && (isInstallable || isIOS))) && (
              <div className="flex items-center justify-between sm:justify-end gap-2">
                {updateAvailable && onApplyUpdate && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={onApplyUpdate}
                    className="flex-1 sm:flex-initial"
                  >
                    Perbarui Aplikasi
                  </Button>
                )}
                {!installBannerDismissed && !isInstalled && isInstallable && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={install}
                    className="flex-1 sm:flex-initial"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Pasang Aplikasi
                  </Button>
                )}
                {!installBannerDismissed && !isInstalled && !isInstallable && isIOS && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setShowIOSGuide(true)}
                    className="flex-1 sm:flex-initial"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Pasang di iOS
                  </Button>
                )}
                {!installBannerDismissed && !isInstalled && (isInstallable || isIOS) && (
                  <button
                    type="button"
                    aria-label="Tutup banner pasang aplikasi"
                    onClick={() => setInstallBannerDismissed(true)}
                    className="min-h-[44px] min-w-[44px] sm:min-h-[32px] sm:min-w-[32px] flex items-center justify-center rounded-lg text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer shrink-0"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            )}
          </div>
        )}

        {children}
      </main>

      {/* Mobile Bottom 3-Tab Bar */}
      <nav
        aria-label="Navigasi seluler"
        className="mobile-bottom-nav md:hidden fixed bottom-0 left-0 right-0 z-30 pb-safe border-t border-zinc-200 dark:border-zinc-800/80 bg-white dark:bg-zinc-900 shadow-[0_-2px_10px_rgba(24,34,26,0.05)] dark:shadow-none"
      >
        <div className="h-16 grid grid-cols-3 items-center">
          {PRIMARY_TABS.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeSection === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onNavigate(tab.id)}
                aria-current={isActive ? 'page' : undefined}
                className={cn(
                  'relative h-full min-h-[48px] flex flex-col items-center justify-center gap-1 text-[11px] font-medium transition-[color,transform] duration-100 active:scale-[0.99] cursor-pointer',
                  isActive
                    ? 'text-emerald-600 dark:text-emerald-400 font-semibold'
                    : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200'
                )}
              >
                {isActive && (
                  <motion.span
                    layoutId="mobile-nav-indicator"
                    transition={{ type: 'spring', stiffness: 460, damping: 36 }}
                    aria-hidden="true"
                    className="absolute top-0 left-5 right-5 h-0.5 bg-emerald-600 dark:bg-emerald-400 rounded-full"
                  />
                )}
                <Icon className="w-5 h-5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* iOS PWA Installation Guide Modal */}
      <ModalDialog
        open={showIOSGuide}
        onClose={() => setShowIOSGuide(false)}
        title="Pasang LatihanKu di iPhone / iPad"
        description="Simpan aplikasi ke layar utama untuk akses penuh offline."
        maxWidthClass="max-w-sm"
      >
        <ol className="space-y-3 text-sm text-zinc-700 dark:text-zinc-300 list-decimal pl-5">
          <li>
            Ketuk tombol <strong>Bagikan (Share)</strong> di bilah navigasi Safari.
          </li>
          <li>
            Gulir ke bawah lalu pilih <strong>Tambah ke Layar Utama (Add to Home Screen)</strong>.
          </li>
          <li>
            Ketuk <strong>Tambah</strong> untuk membuka LatihanKu secara offline.
          </li>
        </ol>
        <div className="mt-5 flex justify-end">
          <Button variant="secondary" onClick={() => setShowIOSGuide(false)}>
            Mengerti
          </Button>
        </div>
      </ModalDialog>
    </div>
  );
};
