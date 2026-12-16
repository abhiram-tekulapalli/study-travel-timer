import React, { useEffect, useState } from 'react';
import { cn } from '../lib/utils';

export const Sky: React.FC<{ mode: 'flight' | 'train' | 'bus'; weather?: 'clear' | 'rain' | 'cloudy' }> = ({
  weather = 'clear',
}) => {
  const [phase, setPhase] = useState<'dawn' | 'morning' | 'day' | 'dusk' | 'evening' | 'night'>('day');

  useEffect(() => {
    const updatePhase = () => {
      const hr = new Date().getHours();
      if (hr >= 5 && hr < 6.5) setPhase('dawn');
      else if (hr >= 6.5 && hr < 10) setPhase('morning');
      else if (hr >= 10 && hr < 16) setPhase('day');
      else if (hr >= 16 && hr < 18.5) setPhase('dusk');
      else if (hr >= 18.5 && hr < 20) setPhase('evening');
      else setPhase('night');
    };

    updatePhase();
    const interval = setInterval(updatePhase, 60000);
    return () => clearInterval(interval);
  }, []);

  const isRainy = weather === 'rain';

  return (
    <div
      aria-hidden="true"
      className={cn(
        'fixed inset-0 z-0 overflow-hidden transition-colors duration-[3000ms]',
        phase === 'dawn' && 'bg-gradient-to-b from-[#131533] via-[#3a2f5c] to-[#d98c4a]',
        phase === 'morning' && 'bg-gradient-to-b from-[#1e4e8c] via-[#4a8bc2] to-[#98c8ec]',
        phase === 'day' && 'bg-gradient-to-b from-[#0e3a73] via-[#266db3] to-[#68aee0]',
        phase === 'dusk' && 'bg-gradient-to-b from-[#141738] via-[#4c2e73] to-[#d47a46]',
        phase === 'evening' && 'bg-gradient-to-b from-[#080f24] via-[#132042] to-[#27203d]',
        phase === 'night' && 'bg-gradient-to-b from-[#040712] via-[#090f21] to-[#111b33]',
        isRainy && 'brightness-75 saturate-50'
      )}
    />
  );
};
