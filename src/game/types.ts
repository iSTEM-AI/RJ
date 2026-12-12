export type GamePhase = 'title' | 'playing' | 'paused' | 'level_clear' | 'gameover';

export type GameMode = 'levels' | 'endless';

export type FootSide = 'left' | 'right';

export type TrickType =
  | 'KICK'
  | 'SWEET_SPOT'
  | 'ALTERNATING'
  | 'HIGH_SAVE'
  | 'HEADER'
  | 'SOFT_TOUCH';

export interface BallState {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  rotX: number;
  rotZ: number;
  spinX: number;
  spinZ: number;
  squashY: number;
  hasBeenKicked: boolean;
  dropped: boolean;
}

export interface FootState {
  side: FootSide;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  restX: number;
  restY: number;
  tiltZ: number;
  tiltX: number;
  active: boolean;
  kickAnimTimer: number;
  cooldownTimer: number;
}

export interface JuggleEvent {
  type: 'kick' | 'header' | 'torso_bump' | 'ground_hit' | 'level_clear';
  side?: FootSide;
  trick?: TrickType;
  impactSpeed: number;
  worldX: number;
  worldY: number;
  coinsEarned: number;
  comboCount: number;
}

export interface SimulationState {
  mode: GameMode;
  level: number;
  targetKicks: number;
  kicks: number;
  streak: number;
  bestRunStreak: number;
  comboMultiplier: number;
  alternatingStreak: number;
  lastKickFoot: FootSide | null;
  coinsEarnedThisRun: number;
  elapsedTime: number;
  ball: BallState;
  leftFoot: FootState;
  rightFoot: FootState;
  headCooldown: number;
  torsoCooldown: number;
  headBounceTimer: number;
  runEnded: boolean;
  levelCleared: boolean;
  lastTrick: TrickType | null;
  lastTrickTimer: number;
}

export interface FootInputTarget {
  active: boolean;
  targetX: number;
  targetY: number;
}

export interface SimulationInput {
  left: FootInputTarget;
  right: FootInputTarget;
}

export interface KitSkin {
  id: string;
  name: string;
  primary: string;
  secondary: string;
  shorts: string;
  price: number;
}

export interface BallSkin {
  id: string;
  name: string;
  baseColor: string;
  accentColor: string;
  pattern: 'classic' | 'geometric' | 'gold' | 'volt';
  price: number;
}

export interface CleatSkin {
  id: string;
  name: string;
  upperColor: string;
  accentColor: string;
  soleColor: string;
  metalness: number;
  roughness: number;
  price: number;
}

export interface PlayerProgress {
  coins: number;
  highestLevel: number;
  bestEndlessStreak: number;
  totalKicks: number;
  unlockedKits: string[];
  unlockedBalls: string[];
  unlockedCleats: string[];
  equippedKit: string;
  equippedBall: string;
  equippedCleats: string;
  muted: boolean;
}
