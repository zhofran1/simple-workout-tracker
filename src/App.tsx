import { useEffect, useState } from 'react';
import { MotionConfig, motion } from 'motion/react';
import { registerSW } from 'virtual:pwa-register';
import { AppShell } from './components/layout/AppShell';
import { BrandLogo, Panel } from './components/ui/Primitives';
import type { NavSection } from './core/types';
import { settingsRepository } from './data/repository/settingsRepository';
import { workoutRepository } from './data/repository/workoutRepository';
import { CalendarView } from './features/calendar/CalendarView';
import { ProgramView } from './features/program/ProgramView';
import { ProgressView } from './features/progress/ProgressView';
import { SettingsView } from './features/settings/SettingsView';
import { useFitnessData } from './hooks/useFitnessData';

const THEME_STORAGE_KEY = 'latihanku-theme';

export default function App() {
  const { isReady, initError, todayKey, data, derived } = useFitnessData();
  const [activeSection, setActiveSection] = useState<NavSection>('calendar');

  const [theme, setTheme] = useState<'dark' | 'light'>(() => {
    try {
      const saved = localStorage.getItem(THEME_STORAGE_KEY);
      return saved === 'light' ? 'light' : 'dark';
    } catch {
      return 'dark';
    }
  });

  const [updateAvailable, setUpdateAvailable] = useState(false);
  const [updateFn, setUpdateFn] = useState<(() => Promise<void>) | null>(null);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // Ignore storage write restriction
    }
  }, [theme]);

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

  const handleToggleTheme = () => {
    const next = theme === 'dark' ? 'light' : 'dark';
    setTheme(next);
    settingsRepository.updateAppSettings({ theme: next }).catch(() => {});
  };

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
    });
    setActiveSection('calendar');
  };

  if (initError) {
    return (
      <div className="min-h-[100dvh] flex items-center justify-center p-4 sm:p-6 pt-safe pb-safe bg-zinc-50 dark:bg-[#0B0E11] text-zinc-900 dark:text-zinc-100">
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
      <div className="min-h-[100dvh] flex items-center justify-center p-4 sm:p-6 pt-safe pb-safe bg-zinc-50 dark:bg-[#0B0E11] text-zinc-900 dark:text-zinc-100">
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
          initial={{ opacity: 0, y: 7 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
        >
          {activeSection === 'program' && (
            <ProgramView
              splits={data.splits}
              exercises={data.exercises}
              weeklyRules={data.weeklyRules}
              dateOverrides={data.dateOverrides}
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
              theme={theme}
              onToggleTheme={handleToggleTheme}
            />
          )}
        </motion.div>
      </AppShell>
    </MotionConfig>
  );
}
