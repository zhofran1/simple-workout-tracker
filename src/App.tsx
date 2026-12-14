import { lazy, Suspense, useEffect, useState } from 'react';
import { MotionConfig, motion } from 'motion/react';
import { registerSW } from 'virtual:pwa-register';
import { AppShell } from './components/layout/AppShell';
import { BrandLogo, Panel } from './components/ui/Primitives';
import type { NavSection, ThemeMode } from './core/types';
import { settingsRepository } from './data/repository/settingsRepository';
import { workoutRepository } from './data/repository/workoutRepository';
import { useFitnessData } from './hooks/useFitnessData';
import { playUiSound } from './core/sounds';

const THEME_STORAGE_KEY = 'latihanku-theme';
const CalendarView = lazy(() =>
  import('./features/calendar/CalendarView').then((module) => ({ default: module.CalendarView }))
);
const ProgramView = lazy(() =>
  import('./features/program/ProgramView').then((module) => ({ default: module.ProgramView }))
);
const ProgressView = lazy(() =>
  import('./features/progress/ProgressView').then((module) => ({ default: module.ProgressView }))
);
const SettingsView = lazy(() =>
  import('./features/settings/SettingsView').then((module) => ({ default: module.SettingsView }))
);

export default function App() {
  const { isReady, initError, todayKey, data, derived, refreshData } = useFitnessData();
  const [activeSection, setActiveSection] = useState<NavSection>('calendar');

  const [themeMode, setThemeMode] = useState<ThemeMode>(() => {
    try {
      const saved = localStorage.getItem(THEME_STORAGE_KEY);
      return saved === 'light' || saved === 'dark' || saved === 'system' ? saved : 'system';
    } catch {
      return 'system';
    }
  });
  const [systemPrefersDark, setSystemPrefersDark] = useState(
    () => typeof window !== 'undefined' && window.matchMedia('(prefers-color-scheme: dark)').matches
  );
  const theme = themeMode === 'system' ? (systemPrefersDark ? 'dark' : 'light') : themeMode;
  const [updateAvailable, setUpdateAvailable] = useState(false);
  const [updateFn, setUpdateFn] = useState<(() => Promise<void>) | null>(null);

  useEffect(() => {
    const preference = window.matchMedia('(prefers-color-scheme: dark)');
    const updateSystemTheme = (event: MediaQueryListEvent) => setSystemPrefersDark(event.matches);

    if (typeof preference.addEventListener === 'function') {
      preference.addEventListener('change', updateSystemTheme);
      return () => preference.removeEventListener('change', updateSystemTheme);
    }

    preference.addListener(updateSystemTheme);
    return () => preference.removeListener(updateSystemTheme);
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    root.style.colorScheme = theme;
    document.querySelector('meta[name="theme-color"]')?.setAttribute(
      'content',
      theme === 'dark' ? '#101310' : '#F5F7F3'
    );
    try {
      localStorage.setItem(THEME_STORAGE_KEY, themeMode);
    } catch {
      // Ignore storage write restriction
    }
  }, [theme, themeMode]);

  useEffect(() => {
    if (!isReady) return;
    settingsRepository.updateAppSettings({ theme }).catch((error) => {
      console.error('Gagal menyimpan preferensi tema:', error);
    });
  }, [isReady, theme]);

  useEffect(() => {
    try {
      const triggerUpdate = registerSW({
        onNeedRefresh() {
          setUpdateAvailable(true);
        },
      });
      setUpdateFn(() => triggerUpdate);
    } catch {
      // SW registration may be unsupported in restricted contexts
    }
  }, []);

  const handleQuickStartWorkout = async () => {
    if (!data || !derived) return;
    if (derived.inProgressSession) {
      setActiveSection('calendar');
      return;
    }

    const splitId = derived.todayEval.splitId ?? data.splits[0]?.id ?? null;
    const split = splitId ? data.splits.find((s) => s.id === splitId) ?? null : null;
    const exs = split
      ? data.activeExercises
          .filter((e) => e.splitId === split.id)
          .sort((a, b) => a.sortOrder - b.sortOrder)
      : [];

    await workoutRepository.startWorkoutSession({
      dateKey: todayKey,
      split,
      exercises: exs,
      bodyWeightKg: data.profile?.currentWeightKg ?? null,
    });
    playUiSound('session-start');
    setActiveSection('calendar');
  };

  if (initError) {
    return (
      <div className="min-h-[100dvh] flex items-center justify-center p-4 sm:p-6 pt-safe pb-safe bg-zinc-50 dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100">
        <Panel className="max-w-md w-full p-5 sm:p-6 space-y-3">
          <h1 className="text-base font-semibold text-rose-600 dark:text-rose-400">
            Gagal Memuat Database Lokal
          </h1>
          <p className="text-sm text-zinc-600 dark:text-zinc-300">{initError}</p>
        </Panel>
      </div>
    );
  }

  if (!isReady || !data || !derived) {
    return (
      <div className="min-h-[100dvh] flex items-center justify-center p-4 sm:p-6 pt-safe pb-safe bg-zinc-50 dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100">
        <div className="space-y-2.5 text-center">
          <BrandLogo className="w-10 h-10 mx-auto" />
          <p className="text-sm font-semibold">Dashboard</p>
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            Memuat database lokal IndexedDB...
          </p>
        </div>
      </div>
    );
  }

  return (
    <MotionConfig reducedMotion="user">
      <AppShell
        activeSection={activeSection}
        onNavigate={setActiveSection}
        todayKey={todayKey}
        onQuickStartWorkout={handleQuickStartWorkout}
        hasActiveSession={!!derived.inProgressSession}
        updateAvailable={updateAvailable}
        onApplyUpdate={() => updateFn?.()}
      >
        <motion.div
          key={activeSection}
          initial={{ opacity: 0, y: 3 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.12, ease: 'easeOut' }}
        >
          <Suspense
            fallback={
              <div
                className="min-h-[40vh] flex flex-col items-center justify-center gap-2 text-sm text-zinc-500 dark:text-zinc-400"
                role="status"
              >
                <BrandLogo className="h-8 w-8" />
                <span>Memuat tampilan...</span>
              </div>
            }
          >
            {activeSection === 'program' && (
              <ProgramView
                splits={data.splits}
                exercises={data.exercises}
                weeklyRules={data.weeklyRules}
                bodyWeightKg={data.profile?.currentWeightKg ?? null}
              />
            )}

            {activeSection === 'calendar' && (
              <CalendarView
                todayKey={todayKey}
                trackingStartDate={data.profile?.trackingStartDate ?? todayKey}
                calcInput={derived.calcInput}
                streaks={derived.streaks}
                splits={data.splits}
                exercises={data.exercises}
                dateOverrides={data.dateOverrides}
                sessions={data.workoutSessions}
                sessionExercises={data.workoutSessionExercises}
                sets={data.workoutSets}
                settings={data.settings}
              />
            )}

            {activeSection === 'progress' && (
              <ProgressView
                todayKey={todayKey}
                profile={data.profile}
                bodyMetrics={data.bodyMetrics}
              />
            )}

            {activeSection === 'settings' && (
              <SettingsView
                settings={data.settings}
                metadata={data.metadata}
                themeMode={themeMode}
                onChangeThemeMode={setThemeMode}
                onDataReset={refreshData}
              />
            )}
          </Suspense>
        </motion.div>
      </AppShell>
    </MotionConfig>
  );
}
