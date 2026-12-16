import { useCallback, useEffect, useRef, useState } from 'react';
import { JourneyRecord, SessionState } from '../types';
import { audioService } from '../services/audioService';
import { NotificationService } from '../services/notificationService';

export function useTimer(initialState: SessionState | null, onFinish: (record: JourneyRecord) => void) {
  const [session, setSession] = useState<SessionState | null>(initialState);
  const [timeLeft, setTimeLeft] = useState(initialState?.totalTimeMs ?? 0);
  const [distractions, setDistractions] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [pct, setPct] = useState(0);
  const [breaks, setBreaks] = useState(0);

  const rAFRef = useRef<number | null>(null);
  const pauseTimeRef = useRef(0);
  const halfwayNotifiedRef = useRef(false);
  const finishedNotifiedRef = useRef(false);
  const lastUiSyncRef = useRef(0);

  // The rAF loop and stop() read live values through refs. Putting them in
  // dependency arrays instead would recreate stop() on every tick, which tears
  // down and rebuilds the rAF effect (and restarts audio) once per frame.
  const sessionRef = useRef<SessionState | null>(initialState);
  const timeLeftRef = useRef(initialState?.totalTimeMs ?? 0);
  const distractionsRef = useRef(0);
  const breaksRef = useRef(0);
  const onFinishRef = useRef(onFinish);
  onFinishRef.current = onFinish;

  useEffect(() => {
    sessionRef.current = session;
  }, [session]);

  useEffect(() => {
    timeLeftRef.current = timeLeft;
  }, [timeLeft]);

  useEffect(() => {
    distractionsRef.current = distractions;
  }, [distractions]);

  useEffect(() => {
    setSession(initialState);
    setTimeLeft(initialState?.totalTimeMs ?? 0);
    setDistractions(0);
    setIsPaused(false);
    setPct(0);
    halfwayNotifiedRef.current = false;
    finishedNotifiedRef.current = false;
    breaksRef.current = 0;
    lastUiSyncRef.current = 0;
    setBreaks(0);
  }, [initialState]);

  const stop = useCallback((isManual = false) => {
    const session = sessionRef.current;
    if (!session) return;

    if (rAFRef.current !== null) {
      cancelAnimationFrame(rAFRef.current);
      rAFRef.current = null;
    }

    audioService.stopAll();

    if (!isManual && !finishedNotifiedRef.current) {
      NotificationService.notifyArrival(session.from, session.to);
      finishedNotifiedRef.current = true;
    }

    const distractions = distractionsRef.current;
    const timeLeft = timeLeftRef.current;
    const actualDurMs = isManual ? Math.max(0, session.totalTimeMs - timeLeft) : session.totalTimeMs;
    const scoreRaw = 100 - distractions * 10 - session.manualPauses * 5;
    const focusScore = Math.max(0, Math.min(100, scoreRaw));

    const record: JourneyRecord = {
      id: session.vehicleId,
      date: new Date().toLocaleDateString(),
      mode: session.mode,
      from: session.from,
      to: session.to,
      subject: session.subject,
      duration: actualDurMs,
      goals: session.goals.length,
      goalsMet: session.goalsMet,
      breaks: breaksRef.current,
      distractions,
      pauses: session.manualPauses,
      score: focusScore,
      timestamp: Date.now(),
      notes: (window as any).__LAST_NOTES || '',
      weather: (window as any).__LAST_WEATHER || 'clear'
    };

    onFinishRef.current(record);
  }, []);

  useEffect(() => {
    if (!session || !session.isActive || isPaused) return;

    audioService.playAmbient(session.mode);
    const procPromise = audioService.startProceduralEngine(session.mode);

    const loop = () => {
      const now = Date.now();
      const left = session.endTime - now;

      if (left <= 0) {
        setTimeLeft(0);
        setPct(1);
        stop(false);
        return;
      }

      if (session.pomoEnabled) {
        if (session.nextBreakTime === null) {
          session.nextBreakTime = now + session.pomoFocus * 60000;
        } else if (session.breakUntil === null && now >= session.nextBreakTime) {
          breaksRef.current += 1;
          setBreaks(breaksRef.current);
          session.breakUntil = now + session.pomoBreak * 60000;
          session.nextBreakTime = session.breakUntil + session.pomoFocus * 60000;
          NotificationService.notify('Break time', {
            body: 'Step away for a few minutes, then resume your focus block.',
            tag: 'pomo-break'
          });
          audioService.stopAll();
        } else if (session.breakUntil !== null && now >= session.breakUntil) {
          session.breakUntil = null;
          audioService.playAmbient(session.mode);
        }
      }

      const currentPct = 1 - left / session.totalTimeMs;
      if (currentPct >= 0.5 && !halfwayNotifiedRef.current) {
        NotificationService.notifyHalfway(session.to);
        halfwayNotifiedRef.current = true;
      }

      timeLeftRef.current = left;
      if (now - lastUiSyncRef.current >= 250) {
        lastUiSyncRef.current = now;
        setTimeLeft(left);
        setPct(currentPct);
      }
      rAFRef.current = requestAnimationFrame(loop);
    };

    rAFRef.current = requestAnimationFrame(loop);

    return () => {
      if (rAFRef.current !== null) {
        cancelAnimationFrame(rAFRef.current);
      }
      procPromise.then((proc) => proc?.stop()).catch(() => undefined);
      audioService.stopAll();
    };
  }, [isPaused, session, stop]);

  const togglePause = useCallback(() => {
    const current = sessionRef.current;

    if (!current || !current.isActive) return;

    if (isPaused) {
      const diff = Date.now() - pauseTimeRef.current;
      setSession((prev) => {
        if (!prev) return null;
        return {
          ...prev,
          isPaused: false,
          endTime: prev.endTime + diff,
          nextBreakTime: prev.nextBreakTime === null ? null : prev.nextBreakTime + diff,
          breakUntil: prev.breakUntil === null ? null : prev.breakUntil + diff
        };
      });
      setIsPaused(false);
      audioService.playAmbient(current.mode);
      return;
    }

    pauseTimeRef.current = Date.now();
    setIsPaused(true);
    setSession((prev) => {
      if (!prev) return null;
      return {
        ...prev,
        isPaused: true,
        manualPauses: prev.manualPauses + 1
      };
    });
    audioService.stopAll();
  }, [isPaused]);

  const addDistraction = useCallback(() => {
    setDistractions((prev) => prev + 1);
  }, []);

  return {
    timeLeft,
    pct,
    isPaused,
    togglePause,
    distractions,
    breaks,
    addDistraction,
    setSession,
    stop
  };
}
