import React from 'react';
import { BoardingPass } from '../BoardingPass';
import { SessionState } from '../../types';
import { resolvePlaceName } from '../../services/storageService';
import { toPng } from 'html-to-image';
import { Share2, ArrowRight, ShieldAlert } from 'lucide-react';

interface PassScreenProps {
  session: SessionState;
  onBoard: () => void;
}

export const PassScreen: React.FC<PassScreenProps> = ({ session, onBoard }) => {
  const exportPass = async () => {
    const node = document.getElementById('boarding-pass');
    if (!node) return;

    try {
      const dataUrl = await toPng(node);
      const link = document.createElement('a');
      link.download = `boarding-pass-${session.vehicleId}.png`;
      link.href = dataUrl;
      link.click();
    } catch (error) {
      console.error('Failed to export boarding pass image:', error);
    }
  };

  const fromFull = resolvePlaceName(session.mode, session.from);
  const toFull = resolvePlaceName(session.mode, session.to);

  return (
    <div className="relative z-10 flex min-h-[100dvh] flex-col items-center justify-center px-3 py-5 sm:p-6 [padding-bottom:calc(1.25rem+env(safe-area-inset-bottom))]">
      <div className="mb-5 text-center sm:mb-8">
        <h2 className="font-display mb-1.5 text-2xl font-bold text-white">Your boarding pass is ready</h2>
        <p className="text-sm text-slate-300">Review your route details before departure.</p>
      </div>

      <BoardingPass
        mode={session.mode}
        from={session.from}
        to={session.to}
        fromFull={fromFull}
        toFull={toFull}
        passenger={session.passenger}
        subject={session.subject}
        durationMs={session.durationMs}
        vehicleId={session.vehicleId}
      />

      <div className="mt-6 w-full max-w-[440px] space-y-3 sm:mt-10">
        <button
          type="button"
          onClick={onBoard}
          className="flex min-h-[52px] w-full items-center justify-center gap-2 rounded-xl bg-blue-600 py-3.5 text-base font-bold text-white shadow-[0_12px_28px_-8px_rgba(37,99,235,0.75)] transition-all hover:bg-blue-500 active:scale-[0.985] sm:text-lg"
        >
          Board &amp; Start Journey
          <ArrowRight size={18} />
        </button>

        <button
          type="button"
          onClick={exportPass}
          className="cockpit-surface flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl py-3 text-sm font-semibold text-slate-200 transition-colors hover:bg-white/10 active:scale-[0.985]"
        >
          <Share2 size={16} /> Save Pass Image
        </button>

        {session.strictMode && (
          <p className="flex items-center justify-center gap-1.5 pt-1 text-center text-xs font-medium text-amber-300">
            <ShieldAlert size={13} />
            Strict mode active: switching tabs logs a distraction
          </p>
        )}
      </div>
    </div>
  );
};
