import React, { useEffect, useRef, useState } from 'react';
import { JourneyPhase, JourneyRecord, SessionState } from '../../types';
import { useTimer } from '../../hooks/useTimer';
import { useFocusWatcher } from '../../hooks/useFocusWatcher';
import { formatMs, cn } from '../../lib/utils';
import { AnimatePresence, motion } from 'motion/react';
import {
  Plane,
  Train,
  Bus,
  ClipboardList,
  XCircle,
  Pause,
  Play,
  Music,
  Link,
  ArrowRight,
  FastForward,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { audioService } from '../../services/audioService';
import { NotificationService } from '../../services/notificationService';

interface JourneyProps {
  initialState: SessionState;
  phase: JourneyPhase;
  fromName: string;
  toName: string;
  onStartCruise: () => void;
  onArrivalStart: () => void;
  onFinish: (record: JourneyRecord) => void;
  onEarlyExit: () => void;
  onProgressChange?: (pct: number) => void;
  onPausedChange?: (paused: boolean) => void;
}

type MobileDockTab = 'telemetry' | 'audio' | 'focus';

const DEPARTURE_DURATION_MS = 4800;
const ARRIVAL_DURATION_MS = 4000;

export const Journey: React.FC<JourneyProps> = ({
  initialState,
  phase,
  fromName,
  toName,
  onStartCruise,
  onArrivalStart,
  onFinish,
  onProgressChange,
  onPausedChange,
}) => {
  const pendingRecordRef = useRef<JourneyRecord | null>(null);
  const arrivalTimerRef = useRef<number | null>(null);
  const departureTimerRef = useRef<number | null>(null);

  const handleTimerFinish = (record: JourneyRecord, isManual: boolean) => {
    if (isManual) {
      onFinish(record);
      return;
    }
    pendingRecordRef.current = record;
    onArrivalStart();
  };

  const { timeLeft, pct, isPaused, togglePause, distractions, breaks, addDistraction, stop } = useTimer(
    initialState,
    handleTimerFinish
  );

  const [showNotes, setShowNotes] = useState(false);
  const [showSounds, setShowSounds] = useState(false);
  const [mobileDockOpen, setMobileDockOpen] = useState(true);
  const [mobileTab, setMobileTab] = useState<MobileDockTab>('telemetry');
  const [activeAmbient, setActiveAmbient] = useState<string>(initialState.mode);
  const [localNotes, setLocalNotes] = useState('');
  const [customSoundUrl, setCustomSoundUrl] = useState('');

  const extractYouTubeInfo = (url: string) => {
    const videoMatch = url.match(/(?:youtube\.com\/(?:[^/]+\/.+\/|(?:v|e(?:mbed)?)\/|.*[?&]v=)|youtu\.be\/)([^"&?/\s]{11})/);
    const videoId = videoMatch ? videoMatch[1] : null;

    const playlistMatch = url.match(/[?&]list=([^"&?/\s]+)/);
    const playlistId = playlistMatch ? playlistMatch[1] : null;

    return { videoId, playlistId };
  };

  const { videoId: youtubeId, playlistId } = extractYouTubeInfo(customSoundUrl);
  const [vol, setVol] = useState(0.4);

  useEffect(() => {
    NotificationService.requestPermission();
  }, []);

  useEffect(() => {
    (window as unknown as { __LAST_NOTES?: string }).__LAST_NOTES = localNotes;
  }, [localNotes]);

  useEffect(() => {
    onProgressChange?.(pct);
  }, [pct, onProgressChange]);

  useEffect(() => {
    onPausedChange?.(isPaused);
  }, [isPaused, onPausedChange]);

  // Auto-advance departure -> cruising
  useEffect(() => {
    if (phase !== 'departing') {
      if (departureTimerRef.current !== null) {
        window.clearTimeout(departureTimerRef.current);
        departureTimerRef.current = null;
      }
      return;
    }

    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const waitMs = reduceMotion ? 1400 : DEPARTURE_DURATION_MS;
    departureTimerRef.current = window.setTimeout(() => {
      onStartCruise();
    }, waitMs);

    return () => {
      if (departureTimerRef.current !== null) {
        window.clearTimeout(departureTimerRef.current);
        departureTimerRef.current = null;
      }
    };
  }, [phase, onStartCruise]);

  // Auto-advance arriving -> Landing summary
  useEffect(() => {
    if (phase !== 'arriving') {
      if (arrivalTimerRef.current !== null) {
        window.clearTimeout(arrivalTimerRef.current);
        arrivalTimerRef.current = null;
      }
      return;
    }

    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const waitMs = reduceMotion ? 1200 : ARRIVAL_DURATION_MS;
    arrivalTimerRef.current = window.setTimeout(() => {
      if (pendingRecordRef.current) {
        onFinish(pendingRecordRef.current);
      }
    }, waitMs);

    return () => {
      if (arrivalTimerRef.current !== null) {
        window.clearTimeout(arrivalTimerRef.current);
        arrivalTimerRef.current = null;
      }
    };
  }, [phase, onFinish]);

  const handleSkipDeparture = () => {
    if (departureTimerRef.current !== null) {
      window.clearTimeout(departureTimerRef.current);
      departureTimerRef.current = null;
    }
    onStartCruise();
  };

  const handleSkipArrival = () => {
    if (arrivalTimerRef.current !== null) {
      window.clearTimeout(arrivalTimerRef.current);
      arrivalTimerRef.current = null;
    }
    if (pendingRecordRef.current) {
      onFinish(pendingRecordRef.current);
    }
  };

  useFocusWatcher(
    phase === 'cruising' && initialState.isActive,
    isPaused,
    initialState.strictMode,
    addDistraction
  );

  const Icon = initialState.mode === 'train' ? Train : initialState.mode === 'bus' ? Bus : Plane;
  const isCinematicSequence = phase === 'departing' || phase === 'arriving';

  const getManeuverSubtitle = () => {
    if (phase === 'departing') {
      if (initialState.mode === 'flight') return 'Runway Roll & Liftoff';
      if (initialState.mode === 'train') return 'Departing Station Platform';
      return 'Pulling Out of Terminal Bay';
    }
    if (initialState.mode === 'flight') return 'Final Approach & Touchdown';
    if (initialState.mode === 'train') return 'Braking into Station';
    return 'Pulling into Arrival Bay';
  };

  const renderTelemetry = () => {
    if (initialState.mode === 'flight') {
      const alt = pct < 0.1 ? Math.round(pct * 10 * 35000) : pct > 0.9 ? Math.round((1 - pct) * 10 * 35000) : 35000;
      const spd = pct < 0.05 ? Math.round(pct * 20 * 867) : pct > 0.95 ? Math.round((1 - pct) * 20 * 867) : 867;
      return (
        <div className="grid grid-cols-2 gap-4">
          <div>
            <p className="mb-1 text-[11px] font-medium text-slate-400">Altitude</p>
            <p className="font-mono text-sm font-bold tabular-nums text-white">{alt.toLocaleString()} ft</p>
          </div>
          <div>
            <p className="mb-1 text-[11px] font-medium text-slate-400">Airspeed</p>
            <p className="font-mono text-sm font-bold tabular-nums text-white">{spd} km/h</p>
          </div>
        </div>
      );
    }

    if (initialState.mode === 'train') {
      const spd = pct < 0.05 || pct > 0.95 ? 45 : 110;
      const station = Math.min(12, Math.floor(pct * 12) + 1);
      return (
        <div className="grid grid-cols-2 gap-4">
          <div>
            <p className="mb-1 text-[11px] font-medium text-slate-400">Sector</p>
            <p className="font-mono text-sm font-bold tabular-nums text-white">{station}/12</p>
          </div>
          <div>
            <p className="mb-1 text-[11px] font-medium text-slate-400">Speed</p>
            <p className="font-mono text-sm font-bold tabular-nums text-white">{spd} km/h</p>
          </div>
        </div>
      );
    }

    const spd = pct < 0.05 || pct > 0.95 ? 30 : 82;
    const progress = Math.round(pct * 100);
    return (
      <div className="grid grid-cols-2 gap-4">
        <div>
          <p className="mb-1 text-[11px] font-medium text-slate-400">Progress</p>
          <p className="font-mono text-sm font-bold tabular-nums text-white">{progress}%</p>
        </div>
        <div>
          <p className="mb-1 text-[11px] font-medium text-slate-400">Speed</p>
          <p className="font-mono text-sm font-bold tabular-nums text-white">{spd} km/h</p>
        </div>
      </div>
    );
  };

  const getPhaseLabels = () => {
    if (initialState.mode === 'flight') return ['Taxi', 'Takeoff', 'Cruise', 'Descent', 'Land'];
    if (initialState.mode === 'train') return ['Depart', 'Accel', 'Speed', 'Brake', 'Arrive'];
    return ['Start', 'City', 'Highway', 'Approach', 'Arrive'];
  };

  const phases = getPhaseLabels();

  const audioPanel = (
    <>
      <div className="mb-3 flex items-center justify-between gap-2">
        <p className="text-xs font-medium text-slate-400">Ambience</p>
        <input
          type="range"
          min="0"
          max="1"
          step="0.1"
          value={vol}
          onChange={(e) => {
            const v = parseFloat(e.target.value);
            setVol(v);
            audioService.setVolume(v);
          }}
          className="h-6 w-24 accent-blue-500"
          aria-label="Ambience volume"
        />
      </div>
      <div className="flex flex-wrap gap-1.5">
        {['flight', 'rain', 'cafe', 'train', 'bus'].map((type) => (
          <button
            key={type}
            type="button"
            onClick={() => {
              setActiveAmbient(type);
              audioService.setAmbient(type);
              setCustomSoundUrl('');
            }}
            className={cn(
              'min-h-[38px] rounded-lg px-2.5 py-1.5 text-xs font-medium capitalize transition-colors whitespace-nowrap',
              activeAmbient === type
                ? 'bg-blue-600 text-white'
                : 'border border-white/10 text-slate-300 hover:bg-white/10 hover:text-white'
            )}
          >
            {type}
          </button>
        ))}
      </div>

      {showSounds && (
        <motion.div
          initial={{ opacity: 0, y: -4 }}
          animate={{ opacity: 1, y: 0 }}
          className="mt-4 border-t border-white/10 pt-4"
        >
          <p className="mb-2 flex items-center gap-1 text-[11px] font-medium text-slate-400">
            <Link size={11} /> Custom Audio URL
          </p>
          <input
            type="text"
            value={customSoundUrl}
            onChange={(e) => setCustomSoundUrl(e.target.value)}
            placeholder="YouTube video/playlist or MP3 URL"
            className="mb-2 w-full rounded-lg border border-white/10 bg-[#070b14] px-3 py-2.5 text-base text-slate-200 focus:border-blue-500 focus:outline-none sm:text-xs"
          />
          <button
            type="button"
            onClick={() => audioService.setAmbient('custom', customSoundUrl)}
            className="min-h-[44px] w-full rounded-lg bg-blue-600 px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-blue-500"
          >
            Apply Audio
          </button>
        </motion.div>
      )}
    </>
  );

  const focusPanel = (
    <>
      <p className="mb-3 text-xs font-medium text-slate-400">Focus Check</p>
      <div className="flex items-center justify-between">
        <p className="text-xs font-medium text-slate-300">Distractions</p>
        <span className="font-mono text-sm font-bold tabular-nums text-red-400">{distractions}</span>
      </div>
      {initialState.pomoEnabled && (
        <div className="mt-2.5 flex items-center justify-between">
          <p className="text-xs font-medium text-slate-300">Breaks Taken</p>
          <span className="font-mono text-sm font-bold tabular-nums text-emerald-400">{breaks}</span>
        </div>
      )}
    </>
  );

  return (
    <div className="relative z-10 flex min-h-[100dvh] flex-col text-white">
      <header className="flex min-h-14 items-center justify-between gap-2 border-b border-white/10 bg-[#080d19]/85 px-3 py-2 sm:px-6 [padding-top:calc(0.5rem+env(safe-area-inset-top))]">
        <div className="flex min-w-0 items-center gap-2 text-sm font-semibold sm:gap-3">
          <Icon size={18} className="shrink-0 text-blue-400" />
          <span className="font-display shrink-0 whitespace-nowrap tracking-tight">StudyTravel</span>
          <span className="text-slate-500" aria-hidden="true">·</span>
          <span className="flex min-w-0 items-center gap-1.5 truncate font-mono text-xs text-slate-300">
            <span className="truncate">{initialState.from}</span>
            <ArrowRight size={12} className="shrink-0 text-slate-500" />
            <span className="truncate">{initialState.to}</span>
          </span>
        </div>

        <div className="flex shrink-0 items-center gap-1 sm:gap-2">
          <button
            type="button"
            onClick={() => {
              setShowSounds((s) => !s);
              setMobileDockOpen(true);
              setMobileTab('audio');
            }}
            className={cn(
              'flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg transition-colors hover:bg-white/10',
              showSounds ? 'bg-blue-500/20 text-blue-300' : 'text-slate-300'
            )}
            title="Audio Ambience"
            aria-label="Audio Ambience"
          >
            <Music size={18} />
          </button>
          <button
            type="button"
            onClick={() => setShowNotes((n) => !n)}
            className={cn(
              'flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg transition-colors hover:bg-white/10',
              showNotes ? 'bg-blue-500/20 text-blue-300' : 'text-slate-300'
            )}
            title="Notes & Goals"
            aria-label="Notes and Goals"
          >
            <ClipboardList size={18} />
          </button>
          <button
            type="button"
            onClick={() => stop(true)}
            className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg text-red-400 transition-colors hover:bg-red-500/15"
            title="End Session"
            aria-label="End Session"
          >
            <XCircle size={18} />
          </button>
        </div>
      </header>

      {/* Top Place-Name HUD Banner during Departure & Arrival */}
      <AnimatePresence>
        {isCinematicSequence && (
          <motion.div
            key={phase}
            initial={{ opacity: 0, y: -12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -12 }}
            transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
            className="mx-auto mt-3 w-full max-w-xl px-3 sm:mt-4 sm:px-4"
          >
            <div className="cockpit-surface flex items-center justify-between gap-3 rounded-2xl px-4 py-3 sm:px-5">
              <div className="min-w-0">
                <p className="text-[11px] font-medium text-sky-300">{getManeuverSubtitle()}</p>
                <p className="font-display truncate text-base font-bold text-white sm:text-lg">
                  {phase === 'departing'
                    ? `Departing ${fromName}${fromName !== initialState.from ? ` (${initialState.from})` : ''}`
                    : `Arriving at ${toName}${toName !== initialState.to ? ` (${initialState.to})` : ''}`}
                </p>
              </div>
              <button
                type="button"
                onClick={phase === 'departing' ? handleSkipDeparture : handleSkipArrival}
                className="flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-xl bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-blue-500 active:scale-[0.98] whitespace-nowrap"
              >
                <span>{phase === 'departing' ? 'Skip Intro' : 'Skip Arrival'}</span>
                <FastForward size={14} />
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Center Viewport: Unobstructed during Takeoff/Departure/Landing, Focused Timer Card during Cruise */}
      <div
        className={cn(
          'flex flex-1 items-center justify-center px-4 py-4 sm:py-6',
          youtubeId && showSounds ? 'flex-col gap-4 lg:flex-row lg:gap-6' : 'flex-col'
        )}
      >
        {isCinematicSequence ? (
          <div className="mt-auto mb-4 w-full max-w-md px-2 sm:mb-8">
            <div className="cockpit-surface rounded-2xl px-4 py-3 text-center">
              <p className="text-xs font-medium text-slate-300">
                {phase === 'departing'
                  ? `Focus timer (${formatMs(timeLeft)}) begins automatically after departure.`
                  : `Session complete! Touching down at ${toName}...`}
              </p>
            </div>
          </div>
        ) : (
          <motion.div
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
            className="cockpit-surface relative w-full max-w-[430px] rounded-3xl p-5 text-center sm:p-9"
          >
            {isPaused && (
              <div className="absolute inset-0 z-20 flex items-center justify-center rounded-3xl border border-amber-400/30 bg-[#070b14]/75">
                <span className="rounded-md bg-amber-400 px-3 py-1 font-mono text-xs font-bold tracking-wider text-slate-950">
                  PAUSED
                </span>
              </div>
            )}

            <p className="mb-2 text-xs font-medium tracking-wider text-slate-400 sm:mb-3">
              {initialState.subject}
            </p>

            <h1
              className={cn(
                'mb-4 font-mono text-4xl font-bold tracking-tight tabular-nums sm:mb-5 sm:text-6xl',
                timeLeft < 60000 ? 'text-amber-400' : 'text-white'
              )}
            >
              {formatMs(timeLeft)}
            </h1>

            <div className="mb-5 flex items-center justify-center gap-2.5 font-mono text-xs text-slate-300 sm:mb-7 sm:gap-3">
              <span>{initialState.from}</span>
              <ArrowRight size={13} className="text-blue-400" />
              <span>{initialState.to}</span>
              <span className="text-slate-500">·</span>
              <span className="text-slate-400">{initialState.vehicleId}</span>
            </div>

            <motion.button
              type="button"
              whileTap={{ scale: 0.97 }}
              onClick={togglePause}
              className="relative z-30 mx-auto flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/5 px-7 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-white/10"
            >
              {isPaused ? <Play size={16} fill="currentColor" /> : <Pause size={16} fill="currentColor" />}
              {isPaused ? 'Resume' : 'Pause'}
            </motion.button>
          </motion.div>
        )}

        {youtubeId && showSounds && (
          <div className="cockpit-surface h-fit w-full max-w-[420px] rounded-2xl p-4 sm:w-64 sm:p-5">
            <p className="mb-3 text-center text-xs font-medium text-slate-400">Custom Media</p>
            <iframe
              width="100%"
              height="150"
              src={
                playlistId
                  ? `https://www.youtube.com/embed?list=${playlistId}&autoplay=1&mute=1&loop=1`
                  : `https://www.youtube.com/embed/${youtubeId}?autoplay=1&mute=1&controls=1&loop=1&playlist=${youtubeId}`
              }
              frameBorder="0"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
              className="rounded-lg"
            />
          </div>
        )}
      </div>

      {/* Mission Hub Slide-Over */}
      <div
        className={cn(
          'fixed right-0 top-14 z-50 flex h-[calc(100dvh-3.5rem)] w-full max-w-sm flex-col border-l border-white/10 bg-[#0b1120]/95 p-5 transition-transform duration-300 sm:p-6 [padding-bottom:calc(1rem+env(safe-area-inset-bottom))]',
          !showNotes && 'translate-x-full'
        )}
      >
        <div className="mb-6 flex items-center justify-between">
          <h3 className="text-sm font-semibold text-slate-200">Session Notes &amp; Goals</h3>
          <button
            type="button"
            onClick={() => setShowNotes(false)}
            className="min-h-[44px] rounded-lg px-3 py-1 text-xs font-medium text-slate-400 hover:bg-white/10 hover:text-white"
          >
            Close
          </button>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto pr-1">
          {initialState.goals.length > 0 ? (
            <div className="space-y-2.5">
              <p className="text-xs font-medium text-slate-400">Checklist</p>
              {initialState.goals.map((goal, idx) => (
                <label key={idx} className="group flex min-h-[44px] cursor-pointer items-center gap-3 rounded-xl border border-white/10 bg-white/[0.03] p-3">
                  <input type="checkbox" className="h-4 w-4 accent-blue-500" />
                  <span className="text-sm text-slate-200 transition-opacity group-has-[:checked]:line-through group-has-[:checked]:opacity-40">
                    {goal}
                  </span>
                </label>
              ))}
            </div>
          ) : (
            <p className="text-xs text-slate-400">No goals set for this session.</p>
          )}

          <div className="border-t border-white/10 pt-5">
            <p className="mb-3 text-xs font-medium text-slate-400">Notes</p>
            <textarea
              value={localNotes}
              onChange={(e) => setLocalNotes(e.target.value)}
              className="h-56 w-full resize-none rounded-xl border border-white/10 bg-[#070b14] p-4 text-base text-slate-200 transition-colors focus:border-blue-500 focus:outline-none sm:h-64 sm:text-sm"
              placeholder="Jot down your progress..."
            />
          </div>
        </div>
      </div>

      {/* Bottom Route Progress & Responsive Telemetry Dock */}
      {!isCinematicSequence && (
        <div className="mx-auto w-full max-w-4xl px-3 pb-4 sm:px-6 sm:pb-10 [padding-bottom:calc(1rem+env(safe-area-inset-bottom))]">
          <div className="relative mb-6 h-1.5 rounded-full bg-white/10 sm:mb-10">
            <div
              className="h-full rounded-full bg-gradient-to-r from-blue-500 to-sky-400 shadow-[0_0_12px_rgba(56,189,248,0.6)] transition-all duration-300"
              style={{ width: `${pct * 100}%` }}
            />
            <motion.div
              className="absolute -top-3"
              animate={{ left: `${pct * 100}%` }}
              transition={{ type: 'spring', damping: 24, stiffness: 220 }}
              style={{ transform: 'translateX(-50%)' }}
            >
              <Icon className="text-sky-400 drop-shadow-[0_0_10px_rgba(56,189,248,0.85)]" fill="currentColor" size={24} />
            </motion.div>

            <div className="absolute inset-x-0 top-4 hidden justify-between text-[11px] font-medium text-slate-400 sm:flex">
              {phases.map((p, i) => (
                <span
                  key={p}
                  className={cn(
                    'transition-colors',
                    ((pct >= i / 4 && pct < (i + 1) / 4) || (pct === 1 && i === 4)) && 'font-semibold text-sky-300'
                  )}
                >
                  {p}
                </span>
              ))}
            </div>
          </div>

          {/* Mobile Compact Tabbed & Collapsible Thumb Dock (< md) */}
          <div className="md:hidden">
            <div className="mb-2 flex items-center justify-between gap-2">
              <div className="cockpit-inset grid flex-1 grid-cols-3 gap-1 rounded-xl p-1">
                {(['telemetry', 'audio', 'focus'] as MobileDockTab[]).map((tab) => (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => {
                      setMobileTab(tab);
                      setMobileDockOpen(true);
                    }}
                    className={cn(
                      'min-h-[40px] rounded-lg px-2 text-xs font-semibold capitalize transition-colors whitespace-nowrap',
                      mobileTab === tab && mobileDockOpen
                        ? 'bg-blue-600 text-white'
                        : 'text-slate-400 hover:text-slate-200'
                    )}
                  >
                    {tab}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => setMobileDockOpen((o) => !o)}
                className="cockpit-surface flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-slate-300 hover:text-white"
                aria-label={mobileDockOpen ? 'Hide controls' : 'Show controls'}
                title={mobileDockOpen ? 'Hide controls' : 'Show controls'}
              >
                {mobileDockOpen ? <ChevronDown size={18} /> : <ChevronUp size={18} />}
              </button>
            </div>

            {mobileDockOpen && (
              <div className="cockpit-surface rounded-2xl p-4">
                {mobileTab === 'telemetry' && (
                  <>
                    <p className="mb-2.5 text-xs font-medium text-slate-400">Telemetry</p>
                    {renderTelemetry()}
                  </>
                )}
                {mobileTab === 'audio' && audioPanel}
                {mobileTab === 'focus' && focusPanel}
              </div>
            )}
          </div>

          {/* Desktop 3-Column Dock (>= md) */}
          <div className="hidden grid-cols-3 gap-4 md:grid">
            <div className="cockpit-surface rounded-2xl p-5">
              <p className="mb-3 text-xs font-medium text-slate-400">Telemetry</p>
              {renderTelemetry()}
            </div>

            <div className="cockpit-surface relative overflow-hidden rounded-2xl p-5">
              {audioPanel}
            </div>

            <div className="cockpit-surface rounded-2xl p-5">
              {focusPanel}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
