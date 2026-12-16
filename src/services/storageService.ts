import { JourneyRecord, Profile, TravelMode } from '../types';
import { BUS_ROUTES, FLIGHT_CITIES, TRAIN_CITIES } from '../constants/data';

const PROFILE_KEY = 'studytravel_profile_v1';
const HISTORY_KEY = 'studytravel_history_v1';

export const DEFAULT_PROFILE: Profile = {
  xp: 0,
  streak: 0,
  lastLogin: new Date().toISOString(),
  totalMs: 0,
  distractions: 0,
  sessions: 0,
  username: 'Pilot',
  ach1: false,
  ach2: false,
  ach3: false,
  ach4: false,
};

function toDayKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function loadStoredProfile(): Profile {
  try {
    const raw = window.localStorage.getItem(PROFILE_KEY);
    if (!raw) return { ...DEFAULT_PROFILE };
    const parsed = JSON.parse(raw) as Partial<Profile>;
    return {
      xp: typeof parsed.xp === 'number' && Number.isFinite(parsed.xp) ? Math.max(0, parsed.xp) : 0,
      streak: typeof parsed.streak === 'number' && Number.isFinite(parsed.streak) ? Math.max(0, parsed.streak) : 0,
      lastLogin: typeof parsed.lastLogin === 'string' ? parsed.lastLogin : new Date().toISOString(),
      totalMs: typeof parsed.totalMs === 'number' && Number.isFinite(parsed.totalMs) ? Math.max(0, parsed.totalMs) : 0,
      distractions:
        typeof parsed.distractions === 'number' && Number.isFinite(parsed.distractions)
          ? Math.max(0, parsed.distractions)
          : 0,
      sessions:
        typeof parsed.sessions === 'number' && Number.isFinite(parsed.sessions) ? Math.max(0, parsed.sessions) : 0,
      username: typeof parsed.username === 'string' && parsed.username.trim() ? parsed.username.trim() : 'Pilot',
      ach1: Boolean(parsed.ach1),
      ach2: Boolean(parsed.ach2),
      ach3: Boolean(parsed.ach3),
      ach4: Boolean(parsed.ach4),
    };
  } catch {
    return { ...DEFAULT_PROFILE };
  }
}

export function saveStoredProfile(profile: Profile): void {
  try {
    window.localStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
  } catch {
    // Ignore storage quota or private-mode restrictions.
  }
}

export function loadStoredHistory(): JourneyRecord[] {
  try {
    const raw = window.localStorage.getItem(HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is JourneyRecord =>
        Boolean(item) &&
        typeof item.id === 'string' &&
        typeof item.mode === 'string' &&
        typeof item.duration === 'number' &&
        typeof item.score === 'number'
    );
  } catch {
    return [];
  }
}

export function saveStoredHistory(history: JourneyRecord[]): void {
  try {
    window.localStorage.setItem(HISTORY_KEY, JSON.stringify(history.slice(0, 100)));
  } catch {
    // Ignore storage quota or private-mode restrictions.
  }
}

export function applyCompletedJourney(prev: Profile, record: JourneyRecord, passengerName?: string): Profile {
  const now = new Date();
  const todayKey = toDayKey(now);

  const prevDate = new Date(prev.lastLogin);
  const prevKey = Number.isNaN(prevDate.getTime()) ? '' : toDayKey(prevDate);

  const yesterday = new Date(now);
  yesterday.setDate(yesterday.getDate() - 1);
  const yesterdayKey = toDayKey(yesterday);

  let nextStreak = prev.streak;
  if (prev.sessions === 0) {
    nextStreak = 1;
  } else if (prevKey === todayKey) {
    nextStreak = Math.max(1, prev.streak);
  } else if (prevKey === yesterdayKey) {
    nextStreak = Math.max(1, prev.streak) + 1;
  } else {
    nextStreak = 1;
  }

  const gainedXp = Math.max(1, Math.round(record.duration / 60000));
  const nextXp = prev.xp + gainedXp;
  const nextSessions = prev.sessions + 1;

  return {
    xp: nextXp,
    streak: nextStreak,
    lastLogin: now.toISOString(),
    totalMs: prev.totalMs + record.duration,
    distractions: prev.distractions + record.distractions,
    sessions: nextSessions,
    username: passengerName?.trim() || prev.username || 'Pilot',
    ach1: prev.ach1 || nextSessions >= 1,
    ach2: prev.ach2 || nextSessions >= 5,
    ach3: prev.ach3 || (record.distractions === 0 && record.duration >= 600000),
    ach4: prev.ach4 || nextXp >= 100,
  };
}

export function resolvePlaceName(mode: TravelMode, code: string): string {
  if (mode === 'flight') {
    return FLIGHT_CITIES.find((c) => c.code === code)?.name ?? code;
  }
  if (mode === 'train') {
    return TRAIN_CITIES.find((c) => c.code === code)?.name ?? code;
  }
  const busCity = BUS_ROUTES.find((r) => r.from === code || r.to === code);
  if (!busCity) return code;
  return busCity.from === code ? busCity.from : busCity.to;
}
