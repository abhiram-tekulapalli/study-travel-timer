import React from 'react';
import { Profile, JourneyRecord } from '../../types';
import { ArrowLeft, ArrowRight, Flame, Download, Award, CheckCircle2 } from 'lucide-react';
import { PilotLicense } from '../PilotLicense';
import { BarChart, Bar, XAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell, PieChart, Pie } from 'recharts';
import { toPng } from 'html-to-image';
import { cn } from '../../lib/utils';

interface AnalyticsProps {
  onBack: () => void;
  profile: Profile;
  history: JourneyRecord[];
}

interface SubjectSlice {
  name: string;
  value: number;
}

export const Analytics: React.FC<AnalyticsProps> = ({ onBack, profile, history }) => {
  const totalHrs = (profile.totalMs / 3600000).toFixed(1);

  const downloadLicense = async () => {
    const node = document.getElementById('pilot-license');
    if (!node) return;

    try {
      const dataUrl = await toPng(node);
      const link = document.createElement('a');
      link.download = 'study-travel-license.png';
      link.href = dataUrl;
      link.click();
    } catch (error) {
      console.error('Failed to export pilot license image:', error);
    }
  };

  const chartData = history.slice(0, 7).reverse().map((h) => ({
    date: h.date,
    mins: Math.round(h.duration / 60000),
    subject: h.subject,
  }));

  const subjectMap = history.reduce<Map<string, number>>((acc, record) => {
    const current = acc.get(record.subject) || 0;
    acc.set(record.subject, current + 1);
    return acc;
  }, new Map());

  const subjectData: SubjectSlice[] = Array.from(subjectMap.entries())
    .map(([name, value]) => ({ name, value }))
    .sort((a, b) => b.value - a.value)
    .slice(0, 5);

  const colors = ['#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6'];

  const milestones = [
    { key: 'ach1', title: 'First Departure', desc: 'Complete 1 focus journey', unlocked: Boolean(profile.ach1) },
    { key: 'ach2', title: 'Frequent Flyer', desc: 'Log 5 total sessions', unlocked: Boolean(profile.ach2) },
    { key: 'ach3', title: 'Zero Turbulence', desc: '10m+ session with 0 distractions', unlocked: Boolean(profile.ach3) },
    { key: 'ach4', title: 'Century Club', desc: 'Reach 100 total XP', unlocked: Boolean(profile.ach4) },
  ];

  return (
    <div className="relative z-10 min-h-[100dvh] bg-[#070b14]/75 px-3 py-4 text-white sm:p-6 [padding-bottom:calc(1.5rem+env(safe-area-inset-bottom))]">
      <div className="mx-auto max-w-3xl py-2 sm:py-8">
        <div className="mb-6 flex items-center justify-between sm:mb-10">
          <h2 className="font-display text-2xl font-bold tracking-tight sm:text-3xl">Pilot Analytics</h2>
          <button
            type="button"
            onClick={onBack}
            className="cockpit-surface flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl transition-colors hover:bg-white/10"
            aria-label="Back to booking"
          >
            <ArrowLeft size={20} />
          </button>
        </div>

        <div className="mb-8 flex flex-col items-center gap-6 md:mb-10 md:flex-row md:items-start md:gap-8">
          <div className="w-full max-w-sm flex-1">
            <div className="mb-3 flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-400">Digital Pilot License</span>
              <button
                type="button"
                onClick={downloadLicense}
                className="flex min-h-[40px] items-center gap-1.5 rounded-lg px-2 text-xs font-semibold text-blue-400 transition-colors hover:text-blue-300 active:scale-95"
              >
                <Download size={14} /> Export
              </button>
            </div>
            <PilotLicense profile={profile} history={history} />
          </div>

          <div className="grid w-full flex-1 grid-cols-2 gap-3 sm:gap-4">
            <div className="cockpit-surface rounded-2xl p-4 text-center sm:p-5">
              <span className="mb-2 block text-xs font-medium text-slate-400">Flight Time</span>
              <p className="mb-1 font-mono text-2xl font-bold tabular-nums sm:text-3xl">{totalHrs}h</p>
              <p className="text-xs text-slate-400">Logged</p>
            </div>
            <div className="cockpit-surface rounded-2xl p-4 text-center sm:p-5">
              <span className="mb-2 block text-xs font-medium text-slate-400">Streak</span>
              <p className="mb-1 flex items-center justify-center gap-1.5 font-mono text-2xl font-bold tabular-nums text-orange-400 sm:text-3xl">
                {profile.streak} <Flame size={20} fill="currentColor" />
              </p>
              <p className="text-xs text-slate-400">Active Days</p>
            </div>
            <div className="cockpit-surface rounded-2xl p-4 text-center sm:p-5">
              <span className="mb-2 block text-xs font-medium text-slate-400">Sessions</span>
              <p className="mb-1 font-mono text-2xl font-bold tabular-nums sm:text-3xl">{profile.sessions}</p>
              <p className="text-xs text-slate-400">Journeys</p>
            </div>
            <div className="cockpit-surface rounded-2xl p-4 text-center sm:p-5">
              <span className="mb-2 block text-xs font-medium text-slate-400">XP</span>
              <p className="mb-1 font-mono text-2xl font-bold tabular-nums text-emerald-400 sm:text-3xl">{profile.xp}</p>
              <p className="text-xs text-slate-400">Total Points</p>
            </div>
          </div>
        </div>

        {/* Saved Milestones */}
        <div className="cockpit-surface mb-6 rounded-2xl p-4 sm:mb-8 sm:p-6">
          <div className="mb-4 flex items-center gap-2 text-xs font-semibold text-slate-300">
            <Award size={15} className="text-amber-400" />
            <span>Achievements</span>
          </div>
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {milestones.map((m) => (
              <div
                key={m.key}
                className={cn(
                  'flex items-center justify-between gap-3 rounded-xl border px-3.5 py-3',
                  m.unlocked
                    ? 'border-emerald-500/30 bg-emerald-500/10 text-white'
                    : 'border-white/10 bg-white/[0.02] text-slate-400'
                )}
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold">{m.title}</p>
                  <p className="truncate text-xs opacity-80">{m.desc}</p>
                </div>
                <CheckCircle2
                  size={18}
                  className={cn('shrink-0', m.unlocked ? 'text-emerald-400' : 'text-slate-600')}
                />
              </div>
            ))}
          </div>
        </div>

        <div className="mb-6 grid grid-cols-1 gap-4 md:mb-8 md:grid-cols-2 md:gap-6">
          <div className="cockpit-surface rounded-2xl p-4 sm:p-6">
            <h3 className="mb-4 text-xs font-semibold text-slate-300">Recent Activity (Minutes)</h3>
            <div className="h-44 w-full sm:h-48">
              {chartData.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#ffffff10" vertical={false} />
                    <XAxis dataKey="date" hide />
                    <Tooltip
                      contentStyle={{ backgroundColor: '#111827', border: '1px solid #ffffff15', borderRadius: '8px' }}
                      itemStyle={{ color: '#60a5fa', fontSize: '12px' }}
                    />
                    <Bar dataKey="mins" fill="#3b82f6" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <div className="flex h-full items-center justify-center text-xs text-slate-400">
                  Complete a session to see minutes logged.
                </div>
              )}
            </div>
          </div>

          <div className="cockpit-surface rounded-2xl p-4 sm:p-6">
            <h3 className="mb-4 text-xs font-semibold text-slate-300">Subject Distribution</h3>
            <div className="h-44 w-full sm:h-48">
              {subjectData.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={subjectData}
                      innerRadius={45}
                      outerRadius={68}
                      paddingAngle={5}
                      dataKey="value"
                    >
                      {subjectData.map((entry, index) => (
                        <Cell key={`${entry.name}-${index}`} fill={colors[index % colors.length]} />
                      ))}
                    </Pie>
                    <Tooltip
                      contentStyle={{ backgroundColor: '#111827', border: '1px solid #ffffff15', borderRadius: '8px' }}
                      itemStyle={{ color: '#fff', fontSize: '12px' }}
                    />
                  </PieChart>
                </ResponsiveContainer>
              ) : (
                <div className="flex h-full items-center justify-center text-xs text-slate-400">
                  Subjects will chart here automatically.
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="cockpit-surface mb-4 rounded-2xl p-4 sm:p-6">
          <h3 className="mb-4 border-b border-white/10 pb-3 text-xs font-semibold text-slate-300">Journey History</h3>
          <div className="space-y-3">
            {history.length > 0 ? (
              history.slice(0, 10).map((h) => (
                <div
                  key={`${h.id}-${h.timestamp}`}
                  className="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-white/[0.03] p-3.5 transition-colors hover:border-white/20"
                >
                  <div className="min-w-0">
                    <p className="flex items-center gap-1.5 font-mono text-sm font-bold tracking-tight">
                      <span className="truncate">{h.from}</span>
                      <ArrowRight size={12} className="shrink-0 text-slate-500" />
                      <span className="truncate">{h.to}</span>
                    </p>
                    <p className="truncate text-xs capitalize text-slate-400">
                      {h.date} · {h.mode} · {h.subject}
                    </p>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="font-mono text-base font-bold tabular-nums text-blue-400">
                      {Math.floor(h.duration / 60000)}m
                    </p>
                    <p className="font-mono text-[11px] tabular-nums text-slate-400">{h.score}/100</p>
                  </div>
                </div>
              ))
            ) : (
              <p className="py-4 text-center text-sm text-slate-400">No journeys recorded yet.</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
