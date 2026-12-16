import React from 'react';
import { JourneyRecord } from '../../types';
import { cn } from '../../lib/utils';
import { motion } from 'motion/react';
import { Trophy, Home, CloudRain, Plane, Award, Download, BarChart3, ArrowRight, Loader2 } from 'lucide-react';
import { getSessionFeedback } from '../../services/geminiService';
import { toPng } from 'html-to-image';

interface LandingProps {
  record: JourneyRecord;
  onHome: () => void;
  onAnalytics: () => void;
}

export const Landing: React.FC<LandingProps> = ({ record, onHome, onAnalytics }) => {
  const [feedback, setFeedback] = React.useState<string | null>(null);
  const [loadingAI, setLoadingAI] = React.useState(false);
  const cardRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    let isMounted = true;

    const fetchAI = async () => {
      setLoadingAI(true);
      const res = await getSessionFeedback(record.subject, record.duration, record.notes || '', record.distractions);
      if (isMounted) {
        setFeedback(res);
        setLoadingAI(false);
      }
    };

    fetchAI();
    return () => {
      isMounted = false;
    };
  }, [record]);

  const downloadPass = async () => {
    if (!cardRef.current) return;

    try {
      const dataUrl = await toPng(cardRef.current, { quality: 0.95 });
      const link = document.createElement('a');
      link.download = `studytravel-pass-${record.date.replace(/\//g, '-')}.png`;
      link.href = dataUrl;
      link.click();
    } catch (error) {
      console.error('Error generating pass:', error);
    }
  };

  const getGrade = () => {
    if (record.score >= 90) return { letter: 'A', color: 'text-emerald-400' };
    if (record.score >= 75) return { letter: 'B', color: 'text-blue-400' };
    if (record.score >= 60) return { letter: 'C', color: 'text-amber-400' };
    return { letter: 'D', color: 'text-red-400' };
  };

  const grade = getGrade();

  return (
    <div className="relative z-10 flex min-h-[100dvh] items-center justify-center px-3 py-5 sm:p-6 [padding-bottom:calc(1.25rem+env(safe-area-inset-bottom))]">
      <motion.div
        ref={cardRef}
        initial={{ y: 20, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
        className="cockpit-surface w-full max-w-md rounded-3xl p-5 text-center sm:p-8"
      >
        <div className="mb-5 sm:mb-6">
          <div className="mb-3 inline-flex rounded-full bg-blue-500/15 p-3.5 sm:mb-4 sm:p-4">
            <Trophy className="h-7 w-7 text-amber-400 sm:h-8 sm:w-8" />
          </div>
          <h2 className="font-display text-2xl font-bold text-white">Journey Complete</h2>
          <p className="mt-1.5 flex flex-wrap items-center justify-center gap-1.5 text-sm text-slate-300">
            <span className="font-mono">{record.from}</span>
            <ArrowRight size={13} className="text-slate-500" />
            <span className="font-mono">{record.to}</span>
            <span className="text-slate-500" aria-hidden="true">·</span>
            <span>{record.subject}</span>
          </p>
        </div>

        <div className="cockpit-inset mb-5 flex items-center justify-between rounded-2xl p-4 sm:mb-6 sm:p-5">
          <div className="text-left">
            <p className="text-xs font-medium text-slate-400">Focus Grade</p>
            <p className="font-mono text-xs tabular-nums text-slate-300">Score: {record.score}/100</p>
          </div>
          <div className={cn('font-display text-4xl font-extrabold sm:text-5xl', grade.color)}>{grade.letter}</div>
        </div>

        <div className="mb-5 grid grid-cols-3 gap-2 sm:mb-6 sm:gap-4">
          <div className="flex flex-col items-center">
            <span className="text-xs font-medium text-slate-400">Time</span>
            <span className="font-mono text-lg font-bold tabular-nums text-white">{Math.floor(record.duration / 60000)}m</span>
          </div>
          <div className="flex flex-col items-center border-x border-white/10 px-2">
            <span className="text-xs font-medium text-slate-400">XP Gained</span>
            <span className="font-mono text-lg font-bold tabular-nums text-blue-400">+{Math.max(1, Math.round(record.duration / 60000))}</span>
          </div>
          <div className="flex flex-col items-center">
            <span className="text-xs font-medium text-slate-400">Penalty</span>
            <span className="font-mono text-lg font-bold tabular-nums text-red-400">{record.distractions}</span>
          </div>
        </div>

        <div className="group relative mb-5 overflow-hidden rounded-2xl border border-blue-500/15 bg-blue-500/5 p-4 text-left sm:mb-6 sm:p-5">
          <div className="pointer-events-none absolute right-0 top-0 p-2 opacity-10">
            <Plane size={36} className="-rotate-45" />
          </div>
          <p className="mb-2 flex items-center gap-2 text-xs font-semibold text-blue-300">
            <Award size={14} /> Cabin Crew Feedback
          </p>
          {loadingAI ? (
            <div className="flex h-10 items-center gap-2 text-xs text-slate-400">
              <Loader2 size={14} className="animate-spin text-blue-400" />
              <span>Analyzing your journey logs...</span>
            </div>
          ) : (
            <p className="text-xs leading-relaxed text-blue-100/85">
              "{feedback || 'Safe travels, passenger. You completed your journey cleanly. Ready for your next departure?'}"
            </p>
          )}
        </div>

        <div className="cockpit-inset mb-5 flex items-center justify-center gap-2.5 rounded-xl px-4 py-3 text-xs capitalize text-slate-300 sm:mb-6 sm:text-sm">
          <CloudRain size={16} className="text-blue-400" />
          <span>Atmospheric conditions: {record.weather || 'Clear skies'}</span>
        </div>

        <div className="relative my-3 flex h-28 items-center justify-center overflow-hidden sm:my-4 sm:h-32">
          <motion.svg
            initial={{ scale: 2, rotate: -15, opacity: 0 }}
            animate={{ scale: 1, rotate: 0, opacity: 1 }}
            transition={{ type: 'spring', damping: 15, delay: 0.4 }}
            className="h-24 w-24"
            viewBox="0 0 100 100"
          >
            <circle cx="50" cy="50" r="45" fill="none" stroke="#10b981" strokeWidth="4" strokeDasharray="4 2" />
            <circle cx="50" cy="50" r="38" fill="none" stroke="#10b981" strokeWidth="1" />
            <text x="50" y="40" textAnchor="middle" fill="#10b981" fontSize="10" fontWeight="bold" fontFamily="monospace">{record.from} to {record.to}</text>
            <text x="50" y="55" textAnchor="middle" fill="#10b981" fontSize="14" fontWeight="bold">ARRIVED</text>
            <text x="50" y="70" textAnchor="middle" fill="#10b981" fontSize="8" fontFamily="monospace">{record.date}</text>
          </motion.svg>
        </div>

        <button
          type="button"
          onClick={downloadPass}
          className="mb-3 flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl bg-emerald-600 py-3 text-sm font-bold text-white transition-colors hover:bg-emerald-500 active:scale-[0.985]"
        >
          <Download size={18} /> Download Exit Pass
        </button>

        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={onHome}
            className="flex min-h-[48px] items-center justify-center gap-2 rounded-2xl border border-white/10 bg-white/5 py-3 text-sm font-bold text-white transition-colors hover:bg-white/10"
          >
            <Home size={18} /> Exit
          </button>
          <button
            type="button"
            onClick={onAnalytics}
            className="flex min-h-[48px] items-center justify-center gap-2 rounded-2xl bg-blue-600 py-3 text-sm font-bold text-white transition-colors hover:bg-blue-500"
          >
            <BarChart3 size={18} /> Analytics
          </button>
        </div>
      </motion.div>
    </div>
  );
};
