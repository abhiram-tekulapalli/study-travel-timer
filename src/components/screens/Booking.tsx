import React, { useState } from 'react';
import { motion } from 'motion/react';
import { SessionState, TravelMode } from '../../types';
import { FLIGHT_CITIES, TRAIN_CITIES, BUS_ROUTES, DURATIONS } from '../../constants/data';
import { Plane, Train, Bus, ArrowRightLeft, Info, Sun, Cloud, CloudRain, BarChart3 } from 'lucide-react';
import { cn } from '../../lib/utils';

interface BookingProps {
  onBook: (state: SessionState) => void;
  weather?: 'clear' | 'rain' | 'cloudy';
  onWeatherChange?: (weather: 'clear' | 'rain' | 'cloudy') => void;
  onModeChange?: (mode: TravelMode) => void;
  onAbout?: () => void;
  onAnalytics?: () => void;
  defaultPassenger?: string;
  sessionsCount?: number;
}

const WEATHER_ORDER: Array<'clear' | 'cloudy' | 'rain'> = ['clear', 'cloudy', 'rain'];

export const Booking: React.FC<BookingProps> = ({
  onBook,
  weather = 'clear',
  onWeatherChange,
  onModeChange,
  onAbout,
  onAnalytics,
  defaultPassenger,
  sessionsCount = 0,
}) => {
  const [mode, setMode] = useState<TravelMode>('flight');
  const [from, setFrom] = useState('DEL');
  const [to, setTo] = useState('BOM');
  const [durationMode, setDurationMode] = useState<'route' | 'custom'>('route');
  const [customHr, setCustomHr] = useState(1);
  const [customMin, setCustomMin] = useState(30);
  const [passenger, setPassenger] = useState(defaultPassenger || 'Student');
  const [subject, setSubject] = useState('');
  const [strictMode, setStrictMode] = useState(true);
  const [pomoEnabled, setPomoEnabled] = useState(false);
  const [pomoFocus] = useState(25);
  const [pomoBreak] = useState(5);
  const [goalInputs, setGoalInputs] = useState(['', '']);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const cities = mode === 'flight'
    ? FLIGHT_CITIES
    : mode === 'train'
      ? TRAIN_CITIES
      : Array.from(
        new Map(
          BUS_ROUTES.flatMap((route) => [
            [route.from, { code: route.from, name: route.from }],
            [route.to, { code: route.to, name: route.to }],
          ])
        ).values()
      );

  const getEstDuration = () => {
    if (mode === 'flight' || mode === 'train') {
      return DURATIONS[`${from}-${to}`] || DURATIONS[`${to}-${from}`] || 120;
    }

    const route = BUS_ROUTES.find((r) => (r.from === from && r.to === to) || (r.from === to && r.to === from));
    return route ? route.duration : 180;
  };

  const estMin = getEstDuration();
  const estHr = Math.floor(estMin / 60);
  const estM = estMin % 60;

  const updateGoal = (index: number, value: string) => {
    setGoalInputs((prev) => prev.map((goal, idx) => (idx === index ? value : goal)));
  };

  const handleModeSwitch = (nextMode: TravelMode) => {
    setMode(nextMode);
    setErrorMsg(null);
    onModeChange?.(nextMode);
    setFrom(nextMode === 'flight' ? 'DEL' : nextMode === 'train' ? 'NDLS' : BUS_ROUTES[0].from);
    setTo(nextMode === 'flight' ? 'BOM' : nextMode === 'train' ? 'CSTM' : BUS_ROUTES[0].to);
  };

  const cycleWeather = () => {
    if (!onWeatherChange) return;
    const idx = WEATHER_ORDER.indexOf(weather);
    const next = WEATHER_ORDER[(idx + 1) % WEATHER_ORDER.length];
    onWeatherChange(next);
  };

  const WeatherIcon = weather === 'rain' ? CloudRain : weather === 'cloudy' ? Cloud : Sun;

  const handleBook = () => {
    if (from === to) {
      setErrorMsg('Origin and destination cannot be the same.');
      return;
    }

    const trimmedSubject = subject.trim();
    if (!trimmedSubject) {
      setErrorMsg('Please enter a study subject before boarding.');
      return;
    }

    const goals = goalInputs.map((item) => item.trim()).filter((item) => item.length > 0);
    const normalizedHr = Number.isFinite(customHr) && customHr >= 0 ? customHr : 0;
    const normalizedMin = Number.isFinite(customMin) && customMin >= 0 ? customMin : 0;
    const minutes = durationMode === 'route' ? estMin : normalizedHr * 60 + normalizedMin;

    if (durationMode === 'custom' && minutes <= 0) {
      setErrorMsg('Choose a custom focus duration greater than 0 minutes.');
      return;
    }

    setErrorMsg(null);

    const vehicleId = mode === 'flight'
      ? `SA-${Math.floor(Math.random() * 900 + 100)}`
      : mode === 'train'
        ? `TR-${Math.floor(Math.random() * 89000 + 10000)}`
        : `BUS-${Math.floor(Math.random() * 900 + 100)}`;

    onBook({
      isActive: false,
      isPaused: false,
      mode,
      from,
      to,
      subject: trimmedSubject,
      passenger: passenger.trim() || 'Student',
      durationMs: minutes * 60000,
      endTime: Date.now() + minutes * 60000,
      totalTimeMs: minutes * 60000,
      goals,
      goalsMet: 0,
      distractions: 0,
      manualPauses: 0,
      strictMode,
      pomoEnabled,
      pomoFocus,
      pomoBreak,
      nextBreakTime: null,
      breakUntil: null,
      vehicleId,
    });
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
      className="mx-auto w-full max-w-lg px-2 py-2 sm:px-4 sm:py-8"
    >
      <div className="mb-4 flex items-center justify-between sm:mb-7">
        <div>
          <h1 className="font-display flex items-center gap-2.5 text-2xl font-bold tracking-tight text-white">
            <Plane className="h-6 w-6 text-blue-400" />
            StudyTravel
          </h1>
          <div className="mt-1 flex items-center gap-2 text-xs text-slate-300/80">
            <button
              type="button"
              onClick={cycleWeather}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded font-medium capitalize transition-colors hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
              title="Switch 3D atmosphere weather"
            >
              <WeatherIcon size={14} className="text-sky-300" />
              <span>Atmosphere: {weather}</span>
            </button>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {onAnalytics && (
            <button
              type="button"
              onClick={onAnalytics}
              className="flex min-h-[44px] min-w-[44px] items-center justify-center gap-1.5 rounded-lg border border-white/15 bg-[#0f172a]/80 px-2.5 text-xs font-semibold text-slate-200 transition-colors hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
              title="Pilot License & Analytics"
              aria-label="Pilot License and Analytics"
            >
              <BarChart3 size={17} className="text-blue-400" />
              {sessionsCount > 0 && <span className="hidden font-mono tabular-nums sm:inline">{sessionsCount}</span>}
            </button>
          )}
          <button
            type="button"
            onClick={onAbout}
            className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg border border-white/15 bg-[#0f172a]/80 text-slate-300 transition-colors hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
            title="About StudyTravel"
            aria-label="About StudyTravel"
          >
            <Info size={18} />
          </button>
        </div>
      </div>

      <div className="cockpit-surface rounded-2xl p-4 sm:p-6 [padding-bottom:calc(1.25rem+env(safe-area-inset-bottom))]">
        {/* Animated Segmented Mode Selector */}
        <div className="cockpit-inset mb-5 grid grid-cols-3 gap-1.5 rounded-xl p-1.5 sm:mb-6">
          {(['flight', 'train', 'bus'] as TravelMode[]).map((m) => {
            const active = mode === m;
            return (
              <button
                key={m}
                type="button"
                onClick={() => handleModeSwitch(m)}
                className={cn(
                  'relative flex min-h-[44px] shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-lg py-2 text-sm font-semibold capitalize transition-colors',
                  active ? 'text-white' : 'text-slate-400 hover:text-slate-200'
                )}
              >
                {active && (
                  <motion.span
                    layoutId="booking-mode-pill"
                    transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                    className="absolute inset-0 rounded-lg bg-blue-600 shadow-[0_6px_20px_-4px_rgba(37,99,235,0.65)]"
                  />
                )}
                <span className="relative z-10 flex items-center gap-2">
                  {m === 'flight' ? <Plane size={16} /> : m === 'train' ? <Train size={16} /> : <Bus size={16} />}
                  {m}
                </span>
              </button>
            );
          })}
        </div>

        <div className="space-y-4">
          <div className="grid grid-cols-[1fr_auto_1fr] items-end gap-1.5 sm:gap-3">
            <div className="min-w-0">
              <label className="mb-1.5 block text-xs font-medium text-slate-400">Origin</label>
              <select
                value={from}
                onChange={(e) => setFrom(e.target.value)}
                className="min-h-[44px] w-full truncate rounded-lg border border-white/10 bg-[#080e1a] p-2.5 text-base text-slate-100 focus:border-blue-500 focus:outline-none sm:p-3 sm:text-sm"
              >
                {cities.map((city) => (
                  <option key={city.code} value={city.code}>
                    {city.code} - {city.name}
                  </option>
                ))}
              </select>
            </div>
            <motion.button
              type="button"
              whileTap={{ rotate: 180 }}
              transition={{ duration: 0.2 }}
              onClick={() => {
                const nextFrom = to;
                const nextTo = from;
                setFrom(nextFrom);
                setTo(nextTo);
              }}
              className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg border border-white/10 bg-[#080e1a] text-slate-400 transition-colors hover:border-white/20 hover:text-white"
              title="Swap origin and destination"
              aria-label="Swap origin and destination"
            >
              <ArrowRightLeft size={16} />
            </motion.button>
            <div className="min-w-0">
              <label className="mb-1.5 block text-xs font-medium text-slate-400">Destination</label>
              <select
                value={to}
                onChange={(e) => setTo(e.target.value)}
                className="min-h-[44px] w-full truncate rounded-lg border border-white/10 bg-[#080e1a] p-2.5 text-base text-slate-100 focus:border-blue-500 focus:outline-none sm:p-3 sm:text-sm"
              >
                {cities
                  .filter((city) => city.code !== from)
                  .map((city) => (
                    <option key={city.code} value={city.code}>
                      {city.code} - {city.name}
                    </option>
                  ))}
              </select>
            </div>
          </div>

          <div className="border-t border-white/10 pt-4">
            <label className="mb-2.5 block text-xs font-medium text-slate-400">Focus Duration</label>
            <div className="space-y-1.5">
              <label className="flex min-h-[44px] cursor-pointer items-center gap-3 rounded-lg px-1">
                <input
                  type="radio"
                  checked={durationMode === 'route'}
                  onChange={() => setDurationMode('route')}
                  className="h-4 w-4 accent-blue-500"
                />
                <span className="text-sm text-slate-200">
                  Route estimate: <span className="font-mono tabular-nums text-blue-300">{estHr}h {estM}m</span>
                </span>
              </label>
              <label className="flex min-h-[44px] cursor-pointer items-center gap-3 rounded-lg px-1">
                <input
                  type="radio"
                  checked={durationMode === 'custom'}
                  onChange={() => setDurationMode('custom')}
                  className="h-4 w-4 accent-blue-500"
                />
                <span className="text-sm text-slate-200">Custom focus duration</span>
              </label>
              {durationMode === 'custom' && (
                <motion.div
                  initial={{ opacity: 0, y: -4 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="ml-6 flex flex-wrap items-center gap-2 pt-1 text-sm text-slate-300"
                >
                  <input
                    type="number"
                    min={0}
                    value={customHr}
                    onChange={(e) => setCustomHr(Math.max(0, parseInt(e.target.value, 10) || 0))}
                    className="min-h-[44px] w-16 rounded-lg border border-white/10 bg-[#080e1a] p-2 text-center font-mono text-base tabular-nums text-white focus:border-blue-500 focus:outline-none sm:text-sm"
                  />
                  <span>hr</span>
                  <input
                    type="number"
                    min={0}
                    max={59}
                    value={customMin}
                    onChange={(e) => setCustomMin(Math.max(0, Math.min(59, parseInt(e.target.value, 10) || 0)))}
                    className="min-h-[44px] w-16 rounded-lg border border-white/10 bg-[#080e1a] p-2 text-center font-mono text-base tabular-nums text-white focus:border-blue-500 focus:outline-none sm:text-sm"
                  />
                  <span>min</span>
                </motion.div>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 border-t border-white/10 pt-4 sm:grid-cols-2 sm:gap-4">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-400">Passenger</label>
              <input
                type="text"
                value={passenger}
                onChange={(e) => setPassenger(e.target.value)}
                className="min-h-[44px] w-full rounded-lg border border-white/10 bg-[#080e1a] px-3 py-2.5 text-base text-slate-100 transition-colors focus:border-blue-500 focus:outline-none sm:text-sm"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-400">Subject</label>
              <input
                type="text"
                placeholder="e.g. Calculus"
                value={subject}
                onChange={(e) => {
                  setSubject(e.target.value);
                  if (errorMsg) setErrorMsg(null);
                }}
                className="min-h-[44px] w-full rounded-lg border border-white/10 bg-[#080e1a] px-3 py-2.5 text-base text-slate-100 transition-colors focus:border-blue-500 focus:outline-none sm:text-sm"
              />
            </div>
          </div>

          <div className="pt-1">
            <label className="mb-2 block text-xs font-medium text-slate-400">Session Goals (Optional)</label>
            <div className="space-y-2">
              {goalInputs.map((goal, idx) => (
                <input
                  key={idx}
                  type="text"
                  value={goal}
                  onChange={(e) => updateGoal(idx, e.target.value)}
                  placeholder={`Goal ${idx + 1}`}
                  className="min-h-[44px] w-full rounded-lg border border-white/10 bg-[#080e1a] px-3 py-2.5 text-base text-slate-100 transition-colors focus:border-blue-500 focus:outline-none sm:text-sm"
                />
              ))}
            </div>
          </div>

          <div className="space-y-2 border-t border-white/10 pt-3">
            <label className="flex min-h-[48px] cursor-pointer items-center justify-between gap-3">
              <div>
                <p className="text-sm font-semibold text-slate-100">Strict Mode</p>
                <p className="text-xs text-slate-400">Logs a distraction when switching tabs</p>
              </div>
              <input
                type="checkbox"
                checked={strictMode}
                onChange={(e) => setStrictMode(e.target.checked)}
                className="h-5 w-9 shrink-0 accent-blue-500"
              />
            </label>
            <label className="flex min-h-[48px] cursor-pointer items-center justify-between gap-3">
              <div>
                <p className="text-sm font-semibold text-slate-100">Pomodoro Breaks</p>
                <p className="text-xs text-slate-400">Automatic mid-session rests</p>
              </div>
              <input
                type="checkbox"
                checked={pomoEnabled}
                onChange={(e) => setPomoEnabled(e.target.checked)}
                className="h-5 w-9 shrink-0 accent-blue-500"
              />
            </label>
          </div>
        </div>

        {errorMsg && (
          <p role="alert" className="mt-4 rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs font-medium text-red-300">
            {errorMsg}
          </p>
        )}

        <motion.button
          type="button"
          whileHover={{ y: -1 }}
          whileTap={{ scale: 0.985 }}
          transition={{ duration: 0.16 }}
          onClick={handleBook}
          className="mt-5 flex min-h-[50px] w-full items-center justify-center gap-2 rounded-xl bg-blue-600 py-3.5 text-base font-bold text-white shadow-[0_12px_28px_-8px_rgba(37,99,235,0.75)] transition-colors hover:bg-blue-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
        >
          <span>Confirm Route &amp; Get Boarding Pass</span>
          {mode === 'train' ? <Train size={18} /> : mode === 'bus' ? <Bus size={18} /> : <Plane size={18} />}
        </motion.button>
      </div>
    </motion.div>
  );
};
