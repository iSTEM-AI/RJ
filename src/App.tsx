import { useCallback, useEffect, useState } from 'react';
import { GameHud } from './components/GameHud';
import { type HudSnapshot, JuggleViewport } from './components/JuggleViewport';
import { juggleAudio } from './game/audio';
import { getLevelTarget } from './game/physics';
import {
  BALL_SKINS,
  CLEAT_SKINS,
  KIT_SKINS,
  loadProgress,
  saveProgress,
} from './game/storage';
import type { GameMode, GamePhase, JuggleEvent, PlayerProgress } from './game/types';

function shouldAutoStart(): boolean {
  if (typeof window === 'undefined') return false;
  return new URLSearchParams(window.location.search).get('autostart') === '1';
}

export default function App() {
  const [progress, setProgress] = useState<PlayerProgress>(() => loadProgress());
  const [phase, setPhase] = useState<GamePhase>(() => (shouldAutoStart() ? 'playing' : 'title'));
  const [mode, setMode] = useState<GameMode>('levels');
  const [level, setLevel] = useState<number>(() => loadProgress().highestLevel);
  const [runNonce, setRunNonce] = useState<number>(1);
  const [lockerOpen, setLockerOpen] = useState<boolean>(false);
  const [lockerTab, setLockerTab] = useState<'kits' | 'balls' | 'cleats'>('kits');

  const [hud, setHud] = useState<HudSnapshot>(() => ({
    level: loadProgress().highestLevel,
    targetKicks: getLevelTarget(loadProgress().highestLevel),
    kicks: 0,
    streak: 0,
    bestRunStreak: 0,
    coinsEarnedThisRun: 0,
    comboMultiplier: 1,
    lastTrick: null,
  }));

  // Sync audio mute state
  useEffect(() => {
    juggleAudio.setMuted(progress.muted);
  }, [progress.muted]);

  // Mirror game state to document.body.dataset.state
  useEffect(() => {
    const bodyState = phase === 'level_clear' ? 'gameover' : phase;
    document.body.dataset.state = bodyState;
  }, [phase]);

  const updateAndSaveProgress = useCallback(
    (updater: (prev: PlayerProgress) => PlayerProgress) => {
      setProgress((prev) => {
        const next = updater(prev);
        saveProgress(next);
        return next;
      });
    },
    [],
  );

  const startPlay = useCallback(() => {
    setLockerOpen(false);
    setRunNonce((n) => n + 1);
    setPhase('playing');
  }, []);

  const restartRun = useCallback(() => {
    setLockerOpen(false);
    setRunNonce((n) => n + 1);
    setPhase('playing');
  }, []);

  const nextLevel = useCallback(() => {
    setLockerOpen(false);
    setLevel((prev) => prev + 1);
    setRunNonce((n) => n + 1);
    setPhase('playing');
  }, []);

  const returnTitle = useCallback(() => {
    setLockerOpen(false);
    setPhase('title');
  }, []);

  const toggleMute = useCallback(() => {
    updateAndSaveProgress((prev) => ({ ...prev, muted: !prev.muted }));
  }, [updateAndSaveProgress]);

  const handleKickEvent = useCallback(
    (evt: JuggleEvent) => {
      updateAndSaveProgress((prev) => ({
        ...prev,
        coins: prev.coins + evt.coinsEarned,
        totalKicks: prev.totalKicks + 1,
        bestEndlessStreak: Math.max(prev.bestEndlessStreak, evt.comboCount),
      }));
    },
    [updateAndSaveProgress],
  );

  const handleLevelClear = useCallback(
    (snapshot: HudSnapshot) => {
      setHud(snapshot);
      updateAndSaveProgress((prev) => ({
        ...prev,
        coins: prev.coins + (snapshot.level * 5 + 10),
        highestLevel: Math.max(prev.highestLevel, snapshot.level + 1),
      }));
      setPhase('level_clear');
    },
    [updateAndSaveProgress],
  );

  const handleGameOver = useCallback(
    (snapshot: HudSnapshot) => {
      setHud(snapshot);
      updateAndSaveProgress((prev) => ({
        ...prev,
        bestEndlessStreak: Math.max(prev.bestEndlessStreak, snapshot.bestRunStreak),
      }));
      setPhase('gameover');
    },
    [updateAndSaveProgress],
  );

  // Global keyboard shortcuts (Enter/Space on Title/Modal, Esc/P Pause, R Restart, M Mute)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return;
      if (lockerOpen) {
        if (e.code === 'Escape') setLockerOpen(false);
        return;
      }

      if (e.code === 'KeyM') {
        toggleMute();
        return;
      }

      if (phase === 'title') {
        if (e.code === 'Enter' || e.code === 'Space') {
          e.preventDefault();
          startPlay();
        }
      } else if (phase === 'playing') {
        if (e.code === 'Escape' || e.code === 'KeyP') {
          e.preventDefault();
          setPhase('paused');
        } else if (e.code === 'KeyR') {
          e.preventDefault();
          restartRun();
        }
      } else if (phase === 'paused') {
        if (e.code === 'Escape' || e.code === 'KeyP') {
          e.preventDefault();
          setPhase('playing');
        } else if (e.code === 'KeyR') {
          e.preventDefault();
          restartRun();
        }
      } else if (phase === 'level_clear') {
        if (e.code === 'Enter' || e.code === 'Space') {
          e.preventDefault();
          nextLevel();
        }
      } else if (phase === 'gameover') {
        if (e.code === 'Enter' || e.code === 'Space' || e.code === 'KeyR') {
          e.preventDefault();
          restartRun();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [lockerOpen, nextLevel, phase, restartRun, startPlay, toggleMute]);

  const handleSelectOrUnlockKit = useCallback(
    (id: string) => {
      const kit = KIT_SKINS.find((k) => k.id === id);
      if (!kit) return;
      updateAndSaveProgress((prev) => {
        if (prev.unlockedKits.includes(id)) {
          return { ...prev, equippedKit: id };
        }
        if (prev.coins < kit.price) return prev;
        juggleAudio.playCoin();
        return {
          ...prev,
          coins: prev.coins - kit.price,
          unlockedKits: [...prev.unlockedKits, id],
          equippedKit: id,
        };
      });
    },
    [updateAndSaveProgress],
  );

  const handleSelectOrUnlockBall = useCallback(
    (id: string) => {
      const ball = BALL_SKINS.find((b) => b.id === id);
      if (!ball) return;
      updateAndSaveProgress((prev) => {
        if (prev.unlockedBalls.includes(id)) {
          return { ...prev, equippedBall: id };
        }
        if (prev.coins < ball.price) return prev;
        juggleAudio.playCoin();
        return {
          ...prev,
          coins: prev.coins - ball.price,
          unlockedBalls: [...prev.unlockedBalls, id],
          equippedBall: id,
        };
      });
    },
    [updateAndSaveProgress],
  );

  const handleSelectOrUnlockCleats = useCallback(
    (id: string) => {
      const cleat = CLEAT_SKINS.find((c) => c.id === id);
      if (!cleat) return;
      updateAndSaveProgress((prev) => {
        if (prev.unlockedCleats.includes(id)) {
          return { ...prev, equippedCleats: id };
        }
        if (prev.coins < cleat.price) return prev;
        juggleAudio.playCoin();
        return {
          ...prev,
          coins: prev.coins - cleat.price,
          unlockedCleats: [...prev.unlockedCleats, id],
          equippedCleats: id,
        };
      });
    },
    [updateAndSaveProgress],
  );

  return (
    <main className="relative w-screen h-screen overflow-hidden">
      <JuggleViewport
        phase={phase}
        mode={mode}
        level={level}
        runNonce={runNonce}
        equippedKitId={progress.equippedKit}
        equippedBallId={progress.equippedBall}
        equippedCleatsId={progress.equippedCleats}
        onHudUpdate={setHud}
        onKickEvent={handleKickEvent}
        onLevelClear={handleLevelClear}
        onGameOver={handleGameOver}
      />
      <GameHud
        phase={phase}
        mode={mode}
        hud={hud}
        progress={progress}
        lockerOpen={lockerOpen}
        onStartPlay={startPlay}
        onSelectMode={(nextMode) => {
          setMode(nextMode);
          if (nextMode === 'levels') setLevel(progress.highestLevel);
        }}
        onPause={() => setPhase('paused')}
        onResume={() => setPhase('playing')}
        onRestart={restartRun}
        onNextLevel={nextLevel}
        onReturnTitle={returnTitle}
        onToggleMute={toggleMute}
        onOpenLocker={() => setLockerOpen(true)}
        onCloseLocker={() => setLockerOpen(false)}
        onSelectOrUnlockKit={handleSelectOrUnlockKit}
        onSelectOrUnlockBall={handleSelectOrUnlockBall}
        onSelectOrUnlockCleats={handleSelectOrUnlockCleats}
        lockerTab={lockerTab}
        onChangeLockerTab={setLockerTab}
      />
    </main>
  );
}
