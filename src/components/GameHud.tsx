import { Home, Pause, Play, RotateCcw, Shirt, Volume2, VolumeX } from 'lucide-react';
import type { HudSnapshot } from './JuggleViewport';
import { BALL_SKINS, CLEAT_SKINS, KIT_SKINS } from '../game/storage';
import type { GameMode, GamePhase, PlayerProgress, TrickType } from '../game/types';

interface GameHudProps {
  phase: GamePhase;
  mode: GameMode;
  hud: HudSnapshot;
  progress: PlayerProgress;
  lockerOpen: boolean;
  onStartPlay: () => void;
  onSelectMode: (mode: GameMode) => void;
  onPause: () => void;
  onResume: () => void;
  onRestart: () => void;
  onNextLevel: () => void;
  onReturnTitle: () => void;
  onToggleMute: () => void;
  onOpenLocker: () => void;
  onCloseLocker: () => void;
  onSelectOrUnlockKit: (id: string) => void;
  onSelectOrUnlockBall: (id: string) => void;
  onSelectOrUnlockCleats: (id: string) => void;
  lockerTab: 'kits' | 'balls' | 'cleats';
  onChangeLockerTab: (tab: 'kits' | 'balls' | 'cleats') => void;
}

const TRICK_LABELS: Record<TrickType, string> = {
  KICK: 'Clean Touch',
  SWEET_SPOT: 'Sweet Spot! +2',
  ALTERNATING: 'Alternating! +2',
  HIGH_SAVE: 'High Save! +3',
  HEADER: 'Header! +3',
  SOFT_TOUCH: 'Soft Touch! +2',
};

function TitleEmblemLockup() {
  return (
    <svg
      viewBox="0 0 460 132"
      className="w-[min(430px,88vw)] h-auto drop-shadow-[0_6px_16px_rgba(12,23,38,0.45)]"
      aria-label="The Real Juggle"
      role="img"
    >
      <defs>
        <linearGradient id="titleBlue" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#60c8ff" />
          <stop offset="100%" stopColor="#1268c4" />
        </linearGradient>
        <linearGradient id="titleGold" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#ffe156" />
          <stop offset="100%" stopColor="#f59e0b" />
        </linearGradient>
      </defs>

      {/* Top Ribbon "THE" */}
      <rect
        x="182"
        y="6"
        width="96"
        height="26"
        rx="6"
        fill="#132238"
        stroke="#ffffff"
        strokeWidth="2.5"
      />
      <text
        x="230"
        y="25"
        textAnchor="middle"
        fill="#ffffff"
        fontFamily="Outfit, sans-serif"
        fontWeight="900"
        fontSize="16"
        letterSpacing="2.5"
      >
        THE
      </text>

      {/* Main Wordmark "REAL" */}
      <text
        x="230"
        y="80"
        textAnchor="middle"
        fill="url(#titleBlue)"
        stroke="#0f1b2e"
        strokeWidth="9"
        paintOrder="stroke fill"
        fontFamily="Outfit, sans-serif"
        fontWeight="900"
        fontSize="60"
        letterSpacing="2"
      >
        REAL
      </text>

      {/* Secondary Wordmark "JUGGLE" */}
      <text
        x="230"
        y="120"
        textAnchor="middle"
        fill="url(#titleGold)"
        stroke="#0f1b2e"
        strokeWidth="7.5"
        paintOrder="stroke fill"
        fontFamily="Outfit, sans-serif"
        fontWeight="900"
        fontSize="38"
        letterSpacing="3"
      >
        JUGGLE
      </text>
    </svg>
  );
}

function CoinBadgeIcon() {
  return (
    <svg viewBox="0 0 24 24" className="w-5 h-5 shrink-0" aria-hidden="true">
      <circle cx="12" cy="12" r="10" fill="#f59e0b" stroke="#78350f" strokeWidth="2" />
      <circle cx="12" cy="12" r="6.5" fill="#fde047" />
      <path d="M12 8v8M9.8 10.2h3.4a1.6 1.6 0 0 1 0 3.2H10.5" stroke="#92400e" strokeWidth="1.8" strokeLinecap="round" fill="none" />
    </svg>
  );
}

export function GameHud({
  phase,
  mode,
  hud,
  progress,
  lockerOpen,
  onStartPlay,
  onSelectMode,
  onPause,
  onResume,
  onRestart,
  onNextLevel,
  onReturnTitle,
  onToggleMute,
  onOpenLocker,
  onCloseLocker,
  onSelectOrUnlockKit,
  onSelectOrUnlockBall,
  onSelectOrUnlockCleats,
  lockerTab,
  onChangeLockerTab,
}: GameHudProps) {
  return (
    <div className="fixed inset-0 pointer-events-none z-10 flex flex-col justify-between p-3 sm:p-6">
      {/* Top Bar: Compact Perimeter Clusters */}
      <div className="flex items-start justify-between gap-2 sm:gap-3 w-full">
        {/* Top-Left Utility Buttons */}
        <div className="flex items-center gap-1.5 sm:gap-2 pointer-events-auto shrink-0">
          {phase !== 'title' && (
            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onReturnTitle();
              }}
              aria-label="Return to Title"
              className="hidden sm:flex w-11 h-11 rounded-xl bg-[#132238]/90 hover:bg-[#1b3050] border-2 border-white/25 text-white items-center justify-center shadow-lg transition-transform active:scale-95 cursor-pointer"
            >
              <Home className="w-5 h-5" />
            </button>
          )}
          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleMute();
            }}
            aria-label={progress.muted ? 'Unmute Audio' : 'Mute Audio'}
            className="w-9 h-9 sm:w-11 sm:h-11 rounded-xl bg-[#132238]/90 hover:bg-[#1b3050] border-2 border-white/25 text-white flex items-center justify-center shadow-lg transition-transform active:scale-95 cursor-pointer"
          >
            {progress.muted ? <VolumeX className="w-4 h-4 sm:w-5 sm:h-5" /> : <Volume2 className="w-4 h-4 sm:w-5 sm:h-5" />}
          </button>
          {phase === 'playing' && (
            <>
              <button
                type="button"
                tabIndex={-1}
                onClick={(e) => {
                  e.currentTarget.blur();
                  onPause();
                }}
                aria-label="Pause Game"
                className="w-9 h-9 sm:w-11 sm:h-11 rounded-xl bg-[#132238]/90 hover:bg-[#1b3050] border-2 border-white/25 text-white flex items-center justify-center shadow-lg transition-transform active:scale-95 cursor-pointer"
              >
                <Pause className="w-4 h-4 sm:w-5 sm:h-5" />
              </button>
              <button
                type="button"
                tabIndex={-1}
                onClick={(e) => {
                  e.currentTarget.blur();
                  onRestart();
                }}
                aria-label="Restart Run"
                className="hidden sm:flex w-11 h-11 rounded-xl bg-[#132238]/90 hover:bg-[#1b3050] border-2 border-white/25 text-white items-center justify-center shadow-lg transition-transform active:scale-95 cursor-pointer"
              >
                <RotateCcw className="w-5 h-5" />
              </button>
            </>
          )}
        </div>

        {/* Top-Center Live Score / Level Cluster (Playing only) */}
        {phase === 'playing' && (
          <div className="flex flex-col items-center text-center select-none mt-0.5 min-w-0">
            <div className="font-display font-extrabold text-xs sm:text-base tracking-wider uppercase text-amber-300 hud-text-shadow whitespace-nowrap">
              {mode === 'levels' ? `Level ${hud.level}` : 'Endless Freestyle'}
            </div>
            <div
              data-testid="hud-kicks"
              className="font-numeric font-extrabold text-2xl sm:text-4xl text-white hud-text-shadow leading-none mt-0.5 whitespace-nowrap"
            >
              {mode === 'levels' ? `Kicks ${hud.kicks} / ${hud.targetKicks}` : `Streak ${hud.streak}`}
            </div>
            {hud.lastTrick && hud.lastTrick !== 'KICK' && (
              <div className="mt-1.5 font-display font-bold text-xs sm:text-base text-sky-200 hud-text-shadow whitespace-nowrap">
                {TRICK_LABELS[hud.lastTrick]}
              </div>
            )}
          </div>
        )}

        {/* Top-Right Coin & Best Counter */}
        <div className="flex flex-col items-end gap-1 pointer-events-auto shrink-0">
          <div className="flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-3.5 py-1.5 sm:py-2 rounded-xl bg-[#132238]/90 border-2 border-white/25 shadow-lg">
            <CoinBadgeIcon />
            <span data-testid="hud-coins" className="font-numeric font-bold text-sm sm:text-base text-amber-300">
              {progress.coins}
            </span>
          </div>
          {phase === 'playing' && mode === 'endless' && (
            <div className="font-numeric text-xs font-semibold text-white/95 hud-text-shadow pr-1 whitespace-nowrap">
              Best {Math.max(progress.bestEndlessStreak, hud.bestRunStreak)}
            </div>
          )}
        </div>
      </div>

      {/* Title Screen Overlay (Upper negative space lockup + bottom controls, center clear for live juggling) */}
      {phase === 'title' && !lockerOpen && (
        <div className="flex-1 flex flex-col items-center justify-between py-1 sm:py-2">
          <div className="-mt-2 sm:mt-0 flex flex-col items-center">
            <TitleEmblemLockup />
          </div>

          <div className="flex flex-col items-center gap-2.5 sm:gap-3 pointer-events-auto mb-0">
            {/* Mode Switcher */}
            <div className="flex items-center gap-1 p-1 rounded-xl bg-[#132238]/90 border-2 border-white/20 shadow-lg">
              <button
                type="button"
                onClick={() => onSelectMode('levels')}
                className={`px-4 py-2 rounded-lg text-sm font-display font-bold transition-colors whitespace-nowrap cursor-pointer ${
                  mode === 'levels'
                    ? 'bg-sky-500 text-white shadow'
                    : 'text-slate-200 hover:text-white'
                }`}
              >
                Level {progress.highestLevel}
              </button>
              <button
                type="button"
                onClick={() => onSelectMode('endless')}
                className={`px-4 py-2 rounded-lg text-sm font-display font-bold transition-colors whitespace-nowrap cursor-pointer ${
                  mode === 'endless'
                    ? 'bg-amber-500 text-slate-950 shadow'
                    : 'text-slate-200 hover:text-white'
                }`}
              >
                Endless · Best {progress.bestEndlessStreak}
              </button>
            </div>

            {/* Primary Play CTA + Locker */}
            <div className="flex items-center gap-3">
              <button
                type="button"
                data-start="true"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onStartPlay();
                }}
                className="flex items-center gap-2.5 px-8 py-3.5 rounded-2xl bg-emerald-500 hover:bg-emerald-400 active:scale-95 text-slate-950 font-display font-black text-xl tracking-wide shadow-[0_6px_0_#047857,0_12px_24px_rgba(0,0,0,0.35)] transition-transform cursor-pointer"
              >
                <Play className="w-6 h-6 fill-current" />
                <span>Play</span>
              </button>
              <button
                type="button"
                onClick={() => onOpenLocker()}
                className="flex items-center gap-2 px-5 py-3.5 rounded-2xl bg-[#132238]/95 hover:bg-[#1c3252] active:scale-95 text-white border-2 border-white/25 font-display font-bold text-base shadow-lg transition-transform cursor-pointer"
              >
                <Shirt className="w-5 h-5 text-sky-300" />
                <span>Locker</span>
              </button>
            </div>

            <p className="text-xs sm:text-sm font-medium text-white hud-text-shadow tracking-wide text-center">
              Click &amp; Drag Foot to Juggle · A/D/W/S or Arrows · Esc Pause
            </p>
          </div>
        </div>
      )}

      {/* Subtle First-Kick Hint in Playing */}
      {phase === 'playing' && hud.kicks === 0 && (
        <div className="flex justify-center pb-2">
          <div className="font-display font-bold text-sm sm:text-base text-white hud-text-shadow text-center">
            Hold &amp; move a foot under the ball to juggle
          </div>
        </div>
      )}

      {/* Pause Modal */}
      {phase === 'paused' && !lockerOpen && (
        <div className="fixed inset-0 flex items-center justify-center p-4 bg-slate-950/55 pointer-events-auto">
          <div className="w-full max-w-sm rounded-2xl bg-[#142238] border-2 border-white/20 p-6 shadow-2xl text-center">
            <h2 className="font-display font-black text-3xl text-white">Paused</h2>
            <p className="mt-1 text-sm text-sky-200">
              {mode === 'levels' ? `Level ${hud.level} · ${hud.kicks} / ${hud.targetKicks} Kicks` : `Current Streak ${hud.streak}`}
            </p>
            <div className="mt-6 flex flex-col gap-3">
              <button
                type="button"
                onClick={onResume}
                className="w-full py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-display font-black text-lg cursor-pointer"
              >
                Resume
              </button>
              <button
                type="button"
                onClick={onRestart}
                className="w-full py-3 rounded-xl bg-[#1f3454] hover:bg-[#29446e] text-white font-display font-bold text-base cursor-pointer"
              >
                Restart
              </button>
              <button
                type="button"
                onClick={onOpenLocker}
                className="w-full py-3 rounded-xl bg-[#1f3454] hover:bg-[#29446e] text-white font-display font-bold text-base cursor-pointer"
              >
                Locker
              </button>
              <button
                type="button"
                onClick={onReturnTitle}
                className="w-full py-2.5 rounded-xl bg-transparent hover:bg-white/10 text-slate-200 font-display font-semibold text-sm cursor-pointer"
              >
                Back to Title
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Level Clear Modal */}
      {phase === 'level_clear' && !lockerOpen && (
        <div className="fixed inset-0 flex items-center justify-center p-4 bg-slate-950/50 pointer-events-auto">
          <div className="w-full max-w-sm rounded-2xl bg-[#142238] border-2 border-amber-300/60 p-6 shadow-2xl text-center">
            <div className="font-display font-bold text-sm uppercase tracking-widest text-emerald-400">
              Level {hud.level} Complete
            </div>
            <h2 className="mt-1 font-display font-black text-3xl text-white">Nice Control!</h2>

            <div className="mt-5 grid grid-cols-2 gap-3">
              <div className="rounded-xl bg-[#0e1829] p-3 border border-white/10">
                <div className="text-xs text-slate-300">Kicks</div>
                <div className="font-numeric font-bold text-2xl text-white mt-0.5">
                  {hud.kicks}
                </div>
              </div>
              <div className="rounded-xl bg-[#0e1829] p-3 border border-white/10">
                <div className="text-xs text-slate-300">Coins Earned</div>
                <div className="font-numeric font-bold text-2xl text-amber-300 mt-0.5">
                  +{hud.coinsEarnedThisRun}
                </div>
              </div>
            </div>

            <div className="mt-6 flex flex-col gap-3">
              <button
                type="button"
                data-start="true"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onNextLevel();
                }}
                className="w-full py-3.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-display font-black text-lg shadow-lg cursor-pointer"
              >
                Next Level ({hud.level + 1})
              </button>
              <button
                type="button"
                onClick={onRestart}
                className="w-full py-2.5 rounded-xl bg-[#1f3454] hover:bg-[#29446e] text-white font-display font-bold text-sm cursor-pointer"
              >
                Replay Level
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Game Over Modal */}
      {phase === 'gameover' && !lockerOpen && (
        <div className="fixed inset-0 flex items-center justify-center p-4 bg-slate-950/55 pointer-events-auto">
          <div className="w-full max-w-sm rounded-2xl bg-[#142238] border-2 border-white/20 p-6 shadow-2xl text-center">
            <div className="font-display font-bold text-sm uppercase tracking-widest text-amber-300">
              {mode === 'levels' ? `Level ${hud.level}` : 'Endless Run'}
            </div>
            <h2 className="mt-1 font-display font-black text-3xl text-white">Ball Dropped!</h2>

            <div className="mt-5 grid grid-cols-3 gap-2.5">
              <div className="rounded-xl bg-[#0e1829] p-3 border border-white/10">
                <div className="text-xs text-slate-300">Kicks</div>
                <div className="font-numeric font-bold text-xl text-white mt-0.5">
                  {hud.kicks}
                </div>
              </div>
              <div className="rounded-xl bg-[#0e1829] p-3 border border-white/10">
                <div className="text-xs text-slate-300">Best</div>
                <div className="font-numeric font-bold text-xl text-sky-300 mt-0.5">
                  {mode === 'levels' ? `${hud.kicks}/${hud.targetKicks}` : progress.bestEndlessStreak}
                </div>
              </div>
              <div className="rounded-xl bg-[#0e1829] p-3 border border-white/10">
                <div className="text-xs text-slate-300">Coins</div>
                <div className="font-numeric font-bold text-xl text-amber-300 mt-0.5">
                  +{hud.coinsEarnedThisRun}
                </div>
              </div>
            </div>

            <div className="mt-6 flex flex-col gap-3">
              <button
                type="button"
                data-start="true"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onRestart();
                }}
                className="w-full py-3.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-display font-black text-lg shadow-lg cursor-pointer"
              >
                Try Again
              </button>
              <div className="flex gap-2.5">
                <button
                  type="button"
                  onClick={onOpenLocker}
                  className="flex-1 py-2.5 rounded-xl bg-[#1f3454] hover:bg-[#29446e] text-white font-display font-bold text-sm cursor-pointer"
                >
                  Locker
                </button>
                <button
                  type="button"
                  onClick={onReturnTitle}
                  className="flex-1 py-2.5 rounded-xl bg-[#1f3454] hover:bg-[#29446e] text-white font-display font-bold text-sm cursor-pointer"
                >
                  Title
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Locker Customization Modal */}
      {lockerOpen && (
        <div className="fixed inset-0 flex items-center justify-center p-4 bg-slate-950/60 pointer-events-auto">
          <div className="w-full max-w-md rounded-2xl bg-[#142238] border-2 border-white/20 p-5 shadow-2xl">
            <div className="flex items-center justify-between">
              <h2 className="font-display font-black text-2xl text-white">Locker</h2>
              <div className="flex items-center gap-2 px-3 py-1 rounded-lg bg-[#0e1829] border border-white/10">
                <CoinBadgeIcon />
                <span className="font-numeric font-bold text-sm text-amber-300">
                  {progress.coins}
                </span>
              </div>
            </div>

            {/* Category Tabs */}
            <div className="mt-4 grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-[#0e1829]">
              {(['kits', 'balls', 'cleats'] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => onChangeLockerTab(tab)}
                  className={`py-2 rounded-lg font-display font-bold text-sm capitalize transition-colors cursor-pointer ${
                    lockerTab === tab
                      ? 'bg-sky-500 text-white'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {tab}
                </button>
              ))}
            </div>

            {/* Items Grid */}
            <div className="mt-4 grid grid-cols-2 gap-3">
              {lockerTab === 'kits' &&
                KIT_SKINS.map((kit) => {
                  const unlocked = progress.unlockedKits.includes(kit.id);
                  const equipped = progress.equippedKit === kit.id;
                  const canAfford = progress.coins >= kit.price;
                  return (
                    <button
                      key={kit.id}
                      type="button"
                      onClick={() => onSelectOrUnlockKit(kit.id)}
                      disabled={!unlocked && !canAfford}
                      className={`p-3 rounded-xl border-2 text-left transition-colors cursor-pointer disabled:opacity-55 disabled:cursor-not-allowed ${
                        equipped
                          ? 'bg-[#1c3557] border-emerald-400'
                          : 'bg-[#0e1829] border-white/10 hover:border-white/30'
                      }`}
                    >
                      <div className="flex items-center gap-2.5">
                        <span
                          className="w-7 h-7 rounded-lg border border-white/30 shrink-0"
                          style={{
                            background: `linear-gradient(135deg, ${kit.primary} 55%, ${kit.secondary} 55%)`,
                          }}
                        />
                        <div className="min-w-0">
                          <div className="font-display font-bold text-sm text-white truncate">
                            {kit.name}
                          </div>
                          <div className="text-xs font-numeric text-amber-300">
                            {equipped ? 'Equipped' : unlocked ? 'Select' : `${kit.price} Coins`}
                          </div>
                        </div>
                      </div>
                    </button>
                  );
                })}

              {lockerTab === 'balls' &&
                BALL_SKINS.map((ball) => {
                  const unlocked = progress.unlockedBalls.includes(ball.id);
                  const equipped = progress.equippedBall === ball.id;
                  const canAfford = progress.coins >= ball.price;
                  return (
                    <button
                      key={ball.id}
                      type="button"
                      onClick={() => onSelectOrUnlockBall(ball.id)}
                      disabled={!unlocked && !canAfford}
                      className={`p-3 rounded-xl border-2 text-left transition-colors cursor-pointer disabled:opacity-55 disabled:cursor-not-allowed ${
                        equipped
                          ? 'bg-[#1c3557] border-emerald-400'
                          : 'bg-[#0e1829] border-white/10 hover:border-white/30'
                      }`}
                    >
                      <div className="flex items-center gap-2.5">
                        <span
                          className="w-7 h-7 rounded-full border border-white/30 shrink-0"
                          style={{
                            background: `radial-gradient(circle at 35% 35%, ${ball.baseColor} 45%, ${ball.accentColor} 100%)`,
                          }}
                        />
                        <div className="min-w-0">
                          <div className="font-display font-bold text-sm text-white truncate">
                            {ball.name}
                          </div>
                          <div className="text-xs font-numeric text-amber-300">
                            {equipped ? 'Equipped' : unlocked ? 'Select' : `${ball.price} Coins`}
                          </div>
                        </div>
                      </div>
                    </button>
                  );
                })}

              {lockerTab === 'cleats' &&
                CLEAT_SKINS.map((cleat) => {
                  const unlocked = progress.unlockedCleats.includes(cleat.id);
                  const equipped = progress.equippedCleats === cleat.id;
                  const canAfford = progress.coins >= cleat.price;
                  return (
                    <button
                      key={cleat.id}
                      type="button"
                      onClick={() => onSelectOrUnlockCleats(cleat.id)}
                      disabled={!unlocked && !canAfford}
                      className={`p-3 rounded-xl border-2 text-left transition-colors cursor-pointer disabled:opacity-55 disabled:cursor-not-allowed ${
                        equipped
                          ? 'bg-[#1c3557] border-emerald-400'
                          : 'bg-[#0e1829] border-white/10 hover:border-white/30'
                      }`}
                    >
                      <div className="flex items-center gap-2.5">
                        <span
                          className="w-7 h-7 rounded-lg border border-white/30 shrink-0"
                          style={{
                            background: `linear-gradient(135deg, ${cleat.upperColor} 60%, ${cleat.accentColor} 60%)`,
                          }}
                        />
                        <div className="min-w-0">
                          <div className="font-display font-bold text-sm text-white truncate">
                            {cleat.name}
                          </div>
                          <div className="text-xs font-numeric text-amber-300">
                            {equipped ? 'Equipped' : unlocked ? 'Select' : `${cleat.price} Coins`}
                          </div>
                        </div>
                      </div>
                    </button>
                  );
                })}
            </div>

            <button
              type="button"
              onClick={onCloseLocker}
              className="mt-5 w-full py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-display font-black text-base cursor-pointer"
            >
              Done
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
