/**
 * Snake levels: total XP maps to a level badge on the home screen.
 * Tune names and thresholds here; everything else derives from this table.
 * Must stay sorted by ascending threshold, first entry at 0.
 */

export interface SnakeLevel {
  /** Total XP required to reach this level. */
  threshold: number;
  name: string;
  /** Its name on the screen (locales/*.json). */
  key: `level.${0 | 150 | 400 | 800 | 1500}`;
  emoji: string;
}

export const SNAKE_LEVELS: readonly SnakeLevel[] = [
  { threshold: 0, name: "Hatchling", key: "level.0", emoji: "🥚" },
  { threshold: 150, name: "Grass Snake", key: "level.150", emoji: "🌱" },
  { threshold: 400, name: "Tree Snake", key: "level.400", emoji: "🐍" },
  { threshold: 800, name: "Cobra", key: "level.800", emoji: "👑" },
  { threshold: 1500, name: "Naga", key: "level.1500", emoji: "✨" },
];

export function levelForXp(xp: number): SnakeLevel {
  let current = SNAKE_LEVELS[0];
  for (const level of SNAKE_LEVELS) {
    if (xp >= level.threshold) current = level;
    else break;
  }
  return current;
}

/** The next level to reach, or null at the top of the ladder. */
export function nextLevelFor(xp: number): SnakeLevel | null {
  for (const level of SNAKE_LEVELS) {
    if (xp < level.threshold) return level;
  }
  return null;
}

/**
 * The level newly reached by going from `beforeXp` to `afterXp`, or null
 * if no threshold was crossed. Crossing several at once reports the
 * highest one.
 */
export function levelUpBetween(
  beforeXp: number,
  afterXp: number,
): SnakeLevel | null {
  const before = levelForXp(beforeXp);
  const after = levelForXp(afterXp);
  return after.threshold > before.threshold ? after : null;
}
