import React from 'react';
import { Profile, JourneyRecord } from '../types';
import { getLevel } from '../lib/utils';
import { motion } from 'motion/react';
import { Shield, MapPin, Globe } from 'lucide-react';

interface PilotLicenseProps {
  profile: Profile;
  history: JourneyRecord[];
}

export const PilotLicense: React.FC<PilotLicenseProps> = ({ profile, history }) => {
  const level = getLevel(profile.xp);
  const cities = Array.from(new Set(history.map((h) => h.to).filter(Boolean)));

  return (
    <motion.div
      id="pilot-license"
      initial={{ perspective: 900, rotateY: 20, opacity: 0, y: 10 }}
      animate={{ rotateY: 0, opacity: 1, y: 0 }}
      whileHover={{ y: -3 }}
      transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
      className="relative aspect-[1.6/1] w-full max-w-sm overflow-hidden rounded-[22px] border border-white/20 bg-gradient-to-br from-indigo-950 via-blue-900 to-slate-950 p-4 shadow-2xl sm:p-6"
    >
      <div className="pointer-events-none absolute inset-0 opacity-10">
        <Globe className="h-full w-full -translate-x-1/4 translate-y-1/4 scale-150" />
      </div>

      <div className="relative z-10 flex h-full flex-col justify-between">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <h3 className="mb-0.5 truncate text-[9px] font-bold uppercase tracking-wider text-blue-300">
              StudyTravel Authority
            </h3>
            <h2 className="font-display text-lg font-extrabold tracking-tight text-white sm:text-xl">
              Pilot License
            </h2>
          </div>
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-white/20 bg-white/10 sm:h-12 sm:w-12">
            <Shield className="text-blue-400" size={20} />
          </div>
        </div>

        <div className="flex items-center gap-3 sm:gap-4">
          <div className="relative flex h-14 w-12 shrink-0 items-center justify-center overflow-hidden rounded border border-white/20 bg-slate-800 sm:h-20 sm:w-16">
            <div className="h-full w-full bg-gradient-to-b from-transparent via-blue-500/10 to-blue-500/20" />
            <div className="absolute inset-0 flex items-center justify-center">
              <span className="rotate-45 text-[9px] font-bold uppercase text-white/45 sm:text-[10px]">VALID</span>
            </div>
          </div>
          <div className="min-w-0 flex-1 space-y-1.5 sm:space-y-2">
            <div>
              <p className="text-[9px] font-semibold text-blue-300/70">Passenger ID</p>
              <p className="truncate text-sm font-bold tracking-tight text-white">{profile.username || 'Pilot'}</p>
            </div>
            <div>
              <p className="text-[9px] font-semibold text-blue-300/70">Current Rank</p>
              <p className="truncate text-xs font-extrabold uppercase tracking-tight text-amber-400">{level.rank}</p>
            </div>
          </div>
        </div>

        <div className="mt-1 flex items-end justify-between border-t border-white/10 pt-2.5 sm:mt-2 sm:pt-4">
          <div className="flex -space-x-2">
            {cities.slice(0, 5).map((city) => (
              <div key={city} className="flex h-6 w-6 items-center justify-center rounded-full border border-emerald-500/40 bg-emerald-500/20" title={city}>
                <MapPin size={10} className="text-emerald-400" />
              </div>
            ))}
            {cities.length > 5 && (
              <div className="flex h-6 w-6 items-center justify-center rounded-full border border-white/10 bg-white/5 text-[9px] text-slate-300">
                +{cities.length - 5}
              </div>
            )}
          </div>
          <div className="text-right">
            <p className="text-[9px] font-semibold text-blue-300/70">Sessions Logged</p>
            <p className="font-mono text-base font-bold tabular-nums text-white sm:text-lg">{profile.sessions || 0}</p>
          </div>
        </div>
      </div>
    </motion.div>
  );
};
