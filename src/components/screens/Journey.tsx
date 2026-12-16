import React, { useEffect, useState } from 'react';
import { JourneyRecord, SessionState } from '../../types';
import { useTimer } from '../../hooks/useTimer';
import { useFocusWatcher } from '../../hooks/useFocusWatcher';
import { formatMs, cn } from '../../lib/utils';
import { motion } from 'motion/react';
import { Plane, Train, Bus, ClipboardList, XCircle, Pause, Play, Music, Link, ArrowRight } from 'lucide-react';
import { audioService } from '../../services/audioService';
import { NotificationService } from '../../services/notificationService';

interface JourneyProps {
  initialState: SessionState;
  onFinish: (record: JourneyRecord) => void;
  onEarlyExit: () => void;
  onProgressChange?: (pct: number) => void;
  onPausedChange?: (paused: boolean) => void;
}

export const Journey: React.FC<JourneyProps> = ({
  initialState,
  onFinish,
  onProgressChange,
  onPausedChange,
}) => {
  const { timeLeft, pct, isPaused, togglePause, distractions, breaks, addDistraction, stop } = useTimer(
    initialState,
    onFinish
  );
  const [showNotes, setShowNotes] = useState(false);
  const [showSounds, setShowSounds] = useState(false);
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
    (window as any).__LAST_NOTES = localNotes;
  }, [localNotes]);

  useEffect(() => {
    onProgressChange?.(pct);
  }, [pct, onProgressChange]);

  useEffect(() => {
    onPausedChange?.(isPaused);
  }, [isPaused, onPausedChange]);

  useFocusWatcher(initialState.isActive, isPaused, initialState.strictMode, addDistraction);

  const Icon = initialState.mode === 'train' ? Train : initialState.mode === 'bus' ? Bus : Plane;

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

  return (
    <div className="relative z-10 flex min-h-[100dvh] flex-col text-white">
      <header className="flex min-h-14 items-center justify-between gap-4 border-b border-white/10 bg-[#080d19]/85 px-4 py-2 sm:px-6 [padding-top:calc(0.5rem+env(safe-area-inset-top))]">
        <div className="flex min-w-0 items-center gap-3 text-sm font-semibold">
          <Icon size={18} className="text-blue-400 shrink-0" />
          <span className="font-display tracking-tight whitespace-nowrap shrink-0">StudyTravel</span>
          <span className="text-slate-500" aria-hidden="true">·</span>
          <span className="flex items-center gap-1.5 font-mono text-xs text-slate-300 truncate">
            <span>{initialState.from}</span>
            <ArrowRight size={12} className="text-slate-500 shrink-0" />
            <span>{initialState.to}</span>
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            onClick={() => setShowSounds(!showSounds)}
            className={cn(
              'rounded-lg p-2.5 transition-colors hover:bg-white/10',
              showSounds ? 'bg-blue-500/20 text-blue-300' : 'text-slate-300'
            )}
            title="Audio Ambience"
          >
            <Music size={18} />
          </button>
          <button
            onClick={() => setShowNotes(!showNotes)}
            className={cn(
              'rounded-lg p-2.5 transition-colors hover:bg-white/10',
              showNotes ? 'bg-blue-500/20 text-blue-300' : 'text-slate-300'
            )}
            title="Notes & Goals"
          >
            <ClipboardList size={18} />
          </button>
          <button
            onClick={() => stop(true)}
            className="rounded-lg p-2.5 text-red-400 transition-colors hover:bg-red-500/15"
            title="End Session"
          >
            <XCircle size={18} />
          </button>
        </div>
      </header>

      <div
        className={cn(
          'flex flex-1 items-center justify-center px-4 py-6',
          youtubeId && showSounds ? 'flex-col gap-5 lg:flex-row lg:gap-6' : 'flex-col'
        )}
      >
        <motion.div
          initial={{ opacity: 0, scale: 0.96 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
          className="cockpit-surface relative w-full max-w-[430px] rounded-3xl p-7 text-center sm:p-10"
        >
          {isPaused && (
            <div className="absolute inset-0 z-20 flex items-center justify-center rounded-3xl border border-amber-400/30 bg-[#070b14]/75">
              <span className="rounded-md bg-amber-400 px-3 py-1 font-mono text-xs font-bold tracking-wider text-slate-950">
                PAUSED
              </span>
            </div>
          )}

          <p className="mb-3 text-xs font-medium tracking-wider text-slate-400">
            {initialState.subject}
          </p>

          <h1
            className={cn(
              'mb-5 font-mono text-5xl font-bold tracking-tight tabular-nums sm:text-6xl',
              timeLeft < 60000 ? 'text-amber-400' : 'text-white'
            )}
          >
            {formatMs(timeLeft)}
          </h1>

          <div className="mb-7 flex items-center justify-center gap-3 text-xs font-mono text-slate-300">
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
            className="relative z-30 mx-auto flex items-center gap-2 rounded-xl border border-white/15 bg-white/5 px-7 py-3 text-sm font-semibold text-white transition-colors hover:bg-white/10"
          >
            {isPaused ? <Play size={16} fill="currentColor" /> : <Pause size={16} fill="currentColor" />}
            {isPaused ? 'Resume' : 'Pause'}
          </motion.button>
        </motion.div>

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
          <button onClick={() => setShowNotes(false)} className="rounded-lg px-2 py-1 text-xs font-medium text-slate-400 hover:bg-white/10 hover:text-white">
            Close
          </button>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto pr-1">
          {initialState.goals.length > 0 ? (
            <div className="space-y-2.5">
              <p className="text-xs font-medium text-slate-400">Checklist</p>
              {initialState.goals.map((goal, idx) => (
                <label key={idx} className="group flex cursor-pointer items-center gap-3 rounded-xl border border-white/10 bg-white/[0.03] p-3">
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
              className="h-64 w-full resize-none rounded-xl border border-white/10 bg-[#070b14] p-4 text-sm text-slate-200 transition-colors focus:border-blue-500 focus:outline-none"
              placeholder="Jot down your progress..."
            />
          </div>
        </div>
      </div>

      {/* Bottom Route Progress & Telemetry Dock */}
      <div className="mx-auto w-full max-w-4xl px-4 pb-6 sm:px-6 sm:pb-10 [padding-bottom:calc(1.5rem+env(safe-area-inset-bottom))]">
        <div className="relative mb-10 h-1.5 rounded-full bg-white/10">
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
                  ((pct >= i / 4 && pct < (i + 1) / 4) || (pct === 1 && i === 4)) && 'text-sky-300 font-semibold'
                )}
              >
                {p}
              </span>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <div className="cockpit-surface rounded-2xl p-5">
            <p className="mb-3 text-xs font-medium text-slate-400">Telemetry</p>
            {renderTelemetry()}
          </div>

          <div className="cockpit-surface relative overflow-hidden rounded-2xl p-5">
            <div className="mb-3 flex items-center justify-between">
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
                className="w-16 accent-blue-500"
              />
            </div>
            <div className="flex flex-wrap gap-1.5">
              {['flight', 'rain', 'cafe', 'train'].map((type) => (
                <button
                  key={type}
                  onClick={() => {
                    setActiveAmbient(type);
                    audioService.setAmbient(type);
                    setCustomSoundUrl('');
                  }}
                  className={cn(
                    'rounded-lg px-2.5 py-1 text-xs font-medium capitalize transition-colors',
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
                  className="mb-2 w-full rounded-lg border border-white/10 bg-[#070b14] px-3 py-2 text-xs text-slate-200 focus:border-blue-500 focus:outline-none"
                />
                <button
                  onClick={() => audioService.setAmbient('custom', customSoundUrl)}
                  className="w-full rounded-lg bg-blue-600 px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-blue-500"
                >
                  Apply Audio
                </button>
              </motion.div>
            )}
          </div>

          <div className="cockpit-surface rounded-2xl p-5">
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
          </div>
        </div>
      </div>
    </div>
  );
};
