import type { BallSkin, CleatSkin, KitSkin, PlayerProgress } from './types';

export const KIT_SKINS: KitSkin[] = [
  {
    id: 'crimson',
    name: 'Crimson Classic',
    primary: '#a8181f',
    secondary: '#ffffff',
    shorts: '#7a1016',
    price: 0,
  },
  {
    id: 'albiceleste',
    name: 'Sky Stripes',
    primary: '#73bce8',
    secondary: '#ffffff',
    shorts: '#1c2430',
    price: 40,
  },
  {
    id: 'navy',
    name: 'Midnight Pro',
    primary: '#1e3a6d',
    secondary: '#facc15',
    shorts: '#111c36',
    price: 75,
  },
  {
    id: 'emerald',
    name: 'Pitch Emerald',
    primary: '#167d53',
    secondary: '#e7f5ee',
    shorts: '#0d4e34',
    price: 110,
  },
];

export const BALL_SKINS: BallSkin[] = [
  {
    id: 'classic',
    name: 'Classic Match',
    baseColor: '#f7f8fa',
    accentColor: '#1d222b',
    pattern: 'classic',
    price: 0,
  },
  {
    id: 'azure',
    name: 'Azure Aero',
    baseColor: '#f4f7fb',
    accentColor: '#1d76d2',
    pattern: 'geometric',
    price: 35,
  },
  {
    id: 'gold',
    name: 'Champion Gold',
    baseColor: '#f6c945',
    accentColor: '#4f3305',
    pattern: 'gold',
    price: 90,
  },
  {
    id: 'volt',
    name: 'Volt Street',
    baseColor: '#d9f23b',
    accentColor: '#141e26',
    pattern: 'volt',
    price: 120,
  },
];

export const CLEAT_SKINS: CleatSkin[] = [
  {
    id: 'silver',
    name: 'Chrome Runner',
    upperColor: '#c9cfd8',
    accentColor: '#222831',
    soleColor: '#1c2026',
    metalness: 0.72,
    roughness: 0.24,
    price: 0,
  },
  {
    id: 'crimson_boot',
    name: 'Crimson Strike',
    upperColor: '#c92a2a',
    accentColor: '#ffffff',
    soleColor: '#1a1a1d',
    metalness: 0.25,
    roughness: 0.36,
    price: 45,
  },
  {
    id: 'obsidian',
    name: 'Carbon Stealth',
    upperColor: '#1f242c',
    accentColor: '#38bdf8',
    soleColor: '#0e1116',
    metalness: 0.45,
    roughness: 0.32,
    price: 80,
  },
  {
    id: 'gold_boot',
    name: 'Golden Touch',
    upperColor: '#eab308',
    accentColor: '#1f2937',
    soleColor: '#18181b',
    metalness: 0.85,
    roughness: 0.2,
    price: 140,
  },
];

const STORAGE_KEY = 'the_real_juggle_progress_v1';

export function getDefaultProgress(): PlayerProgress {
  return {
    coins: 0,
    highestLevel: 1,
    bestEndlessStreak: 0,
    totalKicks: 0,
    unlockedKits: ['crimson'],
    unlockedBalls: ['classic'],
    unlockedCleats: ['silver'],
    equippedKit: 'crimson',
    equippedBall: 'classic',
    equippedCleats: 'silver',
    muted: false,
  };
}

export function loadProgress(): PlayerProgress {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return getDefaultProgress();
    const parsed = JSON.parse(raw) as Partial<PlayerProgress>;
    const defaults = getDefaultProgress();
    return {
      coins: typeof parsed.coins === 'number' && parsed.coins >= 0 ? Math.floor(parsed.coins) : 0,
      highestLevel:
        typeof parsed.highestLevel === 'number' && parsed.highestLevel >= 1
          ? Math.floor(parsed.highestLevel)
          : 1,
      bestEndlessStreak:
        typeof parsed.bestEndlessStreak === 'number' && parsed.bestEndlessStreak >= 0
          ? Math.floor(parsed.bestEndlessStreak)
          : 0,
      totalKicks:
        typeof parsed.totalKicks === 'number' && parsed.totalKicks >= 0
          ? Math.floor(parsed.totalKicks)
          : 0,
      unlockedKits: Array.isArray(parsed.unlockedKits) ? parsed.unlockedKits : defaults.unlockedKits,
      unlockedBalls: Array.isArray(parsed.unlockedBalls) ? parsed.unlockedBalls : defaults.unlockedBalls,
      unlockedCleats: Array.isArray(parsed.unlockedCleats)
        ? parsed.unlockedCleats
        : defaults.unlockedCleats,
      equippedKit: typeof parsed.equippedKit === 'string' ? parsed.equippedKit : defaults.equippedKit,
      equippedBall:
        typeof parsed.equippedBall === 'string' ? parsed.equippedBall : defaults.equippedBall,
      equippedCleats:
        typeof parsed.equippedCleats === 'string' ? parsed.equippedCleats : defaults.equippedCleats,
      muted: Boolean(parsed.muted),
    };
  } catch {
    return getDefaultProgress();
  }
}

export function saveProgress(progress: PlayerProgress): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
  } catch {
    // Ignore storage quota / privacy mode errors
  }
}
