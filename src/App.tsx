import React, { Suspense, lazy, useCallback, useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Sky } from './components/Sky';
import { Sky3D } from './components/Sky3D';
import { Booking } from './components/screens/Booking';
import { About } from './components/screens/About';
import { JourneyPhase, JourneyRecord, Profile, SessionState, TravelMode } from './types';
import { audioService } from './services/audioService';
import {
  applyCompletedJourney,
  loadStoredHistory,
  loadStoredProfile,
  resolvePlaceName,
  saveStoredHistory,
  saveStoredProfile,
} from './services/storageService';

const PassScreen = lazy(async () => import('./components/screens/PassScreen').then((m) => ({ default: m.PassScreen })));
const Journey = lazy(async () => import('./components/screens/Journey').then((m) => ({ default: m.Journey })));
const Landing = lazy(async () => import('./components/screens/Landing').then((m) => ({ default: m.Landing })));
const Analytics = lazy(async () => import('./components/screens/Analytics').then((m) => ({ default: m.Analytics })));

const screenTransition = {
  initial: { opacity: 0, y: 12 },
  animate: { opacity: 1, y: 0 },
  exit: { opacity: 0, y: -10 },
  transition: { duration: 0.28, ease: [0.16, 1, 0.3, 1] as const },
};

export default function App() {
  const [screen, setScreen] = useState<'booking' | 'pass' | 'journey' | 'landing' | 'analytics' | 'about'>('booking');
  const [previewMode, setPreviewMode] = useState<TravelMode>('flight');
  const [session, setSession] = useState<SessionState | null>(null);
  const [lastRecord, setLastRecord] = useState<JourneyRecord | null>(null);
  const [journeyPhase, setJourneyPhase] = useState<JourneyPhase>('idle');
  const [journeyProgress, setJourneyProgress] = useState(0);
  const [journeyPaused, setJourneyPaused] = useState(false);

  const [profile, setProfile] = useState<Profile>(() => loadStoredProfile());
  const [history, setHistory] = useState<JourneyRecord[]>(() => loadStoredHistory());
  const [weather, setWeather] = useState<'clear' | 'rain' | 'cloudy'>('clear');

  useEffect(() => {
    const moods: Array<'clear' | 'cloudy' | 'rain'> = ['clear', 'clear', 'cloudy', 'rain'];
    const nextWeather = moods[Math.floor(Math.random() * moods.length)];
    setWeather(nextWeather);
    (window as unknown as { __LAST_WEATHER?: string }).__LAST_WEATHER = nextWeather;
  }, []);

  const handleWeatherChange = useCallback((next: 'clear' | 'cloudy' | 'rain') => {
    setWeather(next);
    (window as unknown as { __LAST_WEATHER?: string }).__LAST_WEATHER = next;
  }, []);

  const handleBook = (sessionState: SessionState) => {
    setSession(sessionState);
    setPreviewMode(sessionState.mode);
    setJourneyProgress(0);
    setJourneyPaused(false);
    setJourneyPhase('idle');
    setScreen('pass');
  };

  const handleBoard = () => {
    if (!session) return;
    audioService.unlock();
    audioService.playDepartureCue(session.mode);

    setSession((prev) => {
      if (!prev) return null;
      return {
        ...prev,
        isActive: false,
        isPaused: false,
      };
    });
    setJourneyProgress(0);
    setJourneyPaused(false);
    setJourneyPhase('departing');
    setScreen('journey');
  };

  const handleStartCruise = useCallback(() => {
    setSession((prev) => {
      if (!prev) return null;
      const now = Date.now();
      return {
        ...prev,
        isActive: true,
        isPaused: false,
        endTime: now + prev.totalTimeMs,
      };
    });
    setJourneyPhase('cruising');
  }, []);

  const handleArrivalStart = useCallback(() => {
    setJourneyPhase('arriving');
    if (session) {
      audioService.playArrivalCue(session.mode);
    }
  }, [session]);

  const handleFinish = (record: JourneyRecord) => {
    setLastRecord(record);

    setProfile((prev) => {
      const updated = applyCompletedJourney(prev, record, session?.passenger);
      saveStoredProfile(updated);
      return updated;
    });

    setHistory((prev) => {
      const next = [record, ...prev].slice(0, 100);
      saveStoredHistory(next);
      return next;
    });

    setSession((prev) => (prev ? { ...prev, isActive: false, isPaused: false } : null));
    setJourneyPaused(false);
    setJourneyPhase('idle');
    setScreen('landing');
  };

  const handleExitToBooking = () => {
    audioService.stopAll();
    setSession(null);
    setJourneyProgress(0);
    setJourneyPaused(false);
    setJourneyPhase('idle');
    setScreen('booking');
  };

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [screen]);

  const activeMode = session?.mode ?? previewMode;
  const fromCode = session?.from ?? (activeMode === 'flight' ? 'DEL' : activeMode === 'train' ? 'NDLS' : 'Hyderabad');
  const toCode = session?.to ?? (activeMode === 'flight' ? 'BOM' : activeMode === 'train' ? 'CSTM' : 'Vijayawada');
  const fromName = resolvePlaceName(activeMode, fromCode);
  const toName = resolvePlaceName(activeMode, toCode);

  return (
    <div className="relative min-h-[100dvh] w-full overflow-x-clip font-sans">
      <Sky mode={activeMode} weather={weather} />
      <Sky3D
        mode={activeMode}
        weather={weather}
        progress={session?.isActive ? journeyProgress : 0}
        phase={screen === 'journey' ? journeyPhase : 'idle'}
        fromCode={fromCode}
        fromName={fromName}
        toCode={toCode}
        toName={toName}
        isActive={Boolean(session?.isActive && screen === 'journey')}
        isPaused={journeyPaused}
      />

      <main className="relative z-10 min-h-[100dvh] w-full [padding-bottom:env(safe-area-inset-bottom)]">
        <AnimatePresence mode="wait">
          {screen === 'booking' && (
            <motion.div
              key="booking"
              {...screenTransition}
              className="flex min-h-[100dvh] flex-col items-center justify-center px-2 py-3 sm:p-4"
            >
              <Booking
                onBook={handleBook}
                weather={weather}
                onWeatherChange={handleWeatherChange}
                onModeChange={setPreviewMode}
                onAbout={() => setScreen('about')}
                onAnalytics={() => setScreen('analytics')}
                defaultPassenger={profile.username !== 'Pilot' ? profile.username : undefined}
                sessionsCount={profile.sessions}
              />
            </motion.div>
          )}

          {screen === 'about' && (
            <motion.div key="about" {...screenTransition}>
              <About onBack={() => setScreen('booking')} />
            </motion.div>
          )}

          {screen === 'pass' && session && (
            <motion.div key="pass" {...screenTransition}>
              <Suspense
                fallback={
                  <div className="flex min-h-[100dvh] items-center justify-center p-6 text-xs font-semibold tracking-[0.2em] text-slate-400">
                    Preparing cabin...
                  </div>
                }
              >
                <PassScreen session={session} onBoard={handleBoard} />
              </Suspense>
            </motion.div>
          )}

          {screen === 'journey' && session && (
            <motion.div key="journey" {...screenTransition}>
              <Suspense
                fallback={
                  <div className="flex min-h-[100dvh] items-center justify-center p-6 text-xs font-semibold tracking-[0.2em] text-slate-400">
                    Initializing instruments...
                  </div>
                }
              >
                <Journey
                  initialState={session}
                  phase={journeyPhase}
                  fromName={fromName}
                  toName={toName}
                  onStartCruise={handleStartCruise}
                  onArrivalStart={handleArrivalStart}
                  onFinish={handleFinish}
                  onEarlyExit={handleExitToBooking}
                  onProgressChange={setJourneyProgress}
                  onPausedChange={setJourneyPaused}
                />
              </Suspense>
            </motion.div>
          )}

          {screen === 'landing' && lastRecord && (
            <motion.div key="landing" {...screenTransition}>
              <Suspense
                fallback={
                  <div className="flex min-h-[100dvh] items-center justify-center p-6 text-xs font-semibold tracking-[0.2em] text-slate-400">
                    Preparing arrival pass...
                  </div>
                }
              >
                <Landing
                  record={lastRecord}
                  onHome={handleExitToBooking}
                  onAnalytics={() => setScreen('analytics')}
                />
              </Suspense>
            </motion.div>
          )}

          {screen === 'analytics' && (
            <motion.div key="analytics" {...screenTransition}>
              <Suspense
                fallback={
                  <div className="flex min-h-[100dvh] items-center justify-center p-6 text-xs font-semibold tracking-[0.2em] text-slate-400">
                    Loading flight logs...
                  </div>
                }
              >
                <Analytics
                  profile={profile}
                  history={history}
                  onBack={handleExitToBooking}
                />
              </Suspense>
            </motion.div>
          )}
        </AnimatePresence>
      </main>
    </div>
  );
}
