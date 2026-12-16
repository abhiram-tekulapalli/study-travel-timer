import React from 'react';
import { motion } from 'motion/react';
import { TravelMode } from '../types';
import { cn } from '../lib/utils';
import { Plane, Train, Bus } from 'lucide-react';

interface BoardingPassProps {
  mode: TravelMode;
  from: string;
  to: string;
  fromFull: string;
  toFull: string;
  passenger: string;
  subject: string;
  durationMs: number;
  vehicleId: string;
}

export const BoardingPass: React.FC<BoardingPassProps> = ({
  mode, from, to, fromFull, toFull, passenger, subject, durationMs, vehicleId
}) => {
  const Icon = mode === 'train' ? Train : mode === 'bus' ? Bus : Plane;
  const title = mode === 'train' ? 'STUDYRAIL' : mode === 'bus' ? 'STUDYBUS' : 'STUDYAIR';

  const hr = Math.floor(durationMs / 3600000);
  const min = Math.floor((durationMs % 3600000) / 60000);

  const now = new Date();
  const dTime = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  now.setMinutes(now.getMinutes() + (durationMs / 60000));
  const aTime = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

  const getHeaderColor = () => {
    if (mode === 'train') return 'bg-[#1B6B3A]';
    if (mode === 'bus') return 'bg-[#92400E]';
    return 'bg-[#0C447C]';
  };

  return (
    <motion.div
      id="boarding-pass"
      initial={{ perspective: 900, rotateY: 22, opacity: 0, y: 12 }}
      animate={{ rotateY: 0, opacity: 1, y: 0 }}
      whileHover={{ y: -3 }}
      transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
      className="cockpit-surface relative w-full max-w-[440px] overflow-hidden rounded-[20px]"
    >
      <div className={cn('flex items-center justify-between px-4 py-3 text-white sm:px-6 sm:py-4', getHeaderColor())}>
        <span className="font-display font-bold tracking-tight">{title}</span>
        <span className="text-[11px] font-semibold tracking-wider opacity-85">Boarding Pass</span>
      </div>

      <div className="p-4 sm:p-6">
        <div className="mb-2 flex items-center justify-between gap-2">
          <span className="min-w-0 truncate font-mono text-2xl font-bold sm:text-4xl">{from}</span>
          <div className="relative mx-2 flex min-w-[48px] flex-1 items-center justify-center sm:mx-4">
            <div className="h-[2px] w-full bg-white/15" />
            <Icon className="absolute z-10 h-6 w-6 rounded bg-[#0e1526] px-1 text-blue-300" />
          </div>
          <span className="min-w-0 truncate text-right font-mono text-2xl font-bold sm:text-4xl">{to}</span>
        </div>

        <div className="mb-5 flex justify-between gap-3 text-xs text-slate-400 sm:mb-6 sm:text-sm">
          <span className="min-w-0 truncate">{fromFull}</span>
          <span className="min-w-0 truncate text-right">{toFull}</span>
        </div>

        <div className="grid grid-cols-3 gap-2 text-left sm:gap-4">
          <div className="min-w-0">
            <span className="mb-1 block text-[11px] font-medium text-slate-400">Passenger</span>
            <span className="block truncate text-sm font-semibold text-slate-100">{passenger}</span>
          </div>
          <div className="min-w-0">
            <span className="mb-1 block text-[11px] font-medium text-slate-400">Subject</span>
            <span className="block truncate text-sm font-semibold text-slate-100">{subject}</span>
          </div>
          <div className="text-right">
            <span className="mb-1 block text-[11px] font-medium text-slate-400">Duration</span>
            <span className="font-mono text-sm font-semibold tabular-nums text-slate-100">{hr}h {min}m</span>
          </div>
        </div>
      </div>

      <div className="relative mx-4 h-0 border-t-2 border-dashed border-white/15 sm:mx-6">
        <div className="absolute -left-7 -top-[13px] h-6 w-6 rounded-full border-r border-white/10 bg-[#070b14] sm:-left-9" />
        <div className="absolute -right-7 -top-[13px] h-6 w-6 rounded-full border-l border-white/10 bg-[#070b14] sm:-right-9" />
      </div>

      <div className="grid grid-cols-3 gap-2 bg-white/[0.02] p-4 font-mono text-xs tabular-nums sm:flex sm:justify-between sm:p-6 sm:text-sm">
        <div>
          <span className="mb-1 block font-sans text-[11px] font-medium text-slate-400">Departs</span>
          <span className="text-slate-100">{dTime}</span>
        </div>
        <div>
          <span className="mb-1 block font-sans text-[11px] font-medium text-slate-400">Arrives</span>
          <span className="text-slate-100">{aTime}</span>
        </div>
        <div className="text-right">
          <span className="mb-1 block font-sans text-[11px] font-medium text-slate-400">ID</span>
          <span className="text-slate-100">{vehicleId}</span>
        </div>
      </div>
    </motion.div>
  );
};
