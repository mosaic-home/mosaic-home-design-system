// Looks: ready-made themes a person can pick from, and the appearance they choose (a look, or "follow the system",
// plus corner and density overrides). Pure data: an app stores an `Appearance` wherever it keeps preferences and
// turns it into a theme with `resolveAppearance`.

import { luminance } from './color.ts';
import { deriveTheme } from './custom.ts';
import { CORNERS, DENSITIES } from './resolve.ts';
import { themeById, withCharacter } from './themes.ts';
import type { Character, Corners, Density, Hex, Theme } from './types.ts';

/** A named theme to pick from: one of the built-in themes with its own character, or one derived from a few colours. */
export interface Look {
  /** Lowercase letters, digits and dashes; also the theme's id. */
  id: string;
  name: string;
  /** One line on what it looks like. */
  note: string;
  mode: 'dark' | 'light';
  theme: Theme;
}

const FLAT: Partial<Character> = { depth: 'flat', backdrop: false };
const LINED: Partial<Character> = { depth: 'flat', backdrop: false, outlined: true };

function builtIn(id: string, base: string, name: string, note: string, character: Partial<Character> = {}): Look {
  const theme = withCharacter(themeById(base)!, character);
  return { id, name, note, mode: theme.dark ? 'dark' : 'light', theme: { ...theme, id, name, description: note } };
}

function derived(id: string, name: string, note: string, canvas: Hex, ink: Hex, accent: Hex, character: Partial<Character>): Look {
  // A light canvas starts from the light built-in theme, so its alphas and status colours are tuned for it.
  const base = luminance(canvas) < luminance(ink) ? 'midnight' : 'daylight';
  const theme = deriveTheme({ id, name, description: note, base, canvas, ink, accent, character });
  return { id, name, note, mode: theme.dark ? 'dark' : 'light', theme };
}

/** Every look, dark ones first. The four built-in themes are among them under their own ids. */
export const LOOKS: readonly Look[] = [
  // Dark
  builtIn('midnight', 'midnight', 'Midnight', 'Blue-black and rounded, as it comes'),
  builtIn('midnight-crisp', 'midnight', 'Midnight Crisp', 'The same colours with tight corners', { corners: 'crisp' }),
  builtIn('midnight-square', 'midnight', 'Midnight Square', 'No radius, no shadows', { corners: 'square', ...FLAT }),
  derived('graphite', 'Graphite', 'Neutral grey, flat, blue accent', '#16181b', '#e8eaed', '#8ab4ff', { corners: 'crisp', ...FLAT }),
  derived('carbon', 'Carbon', 'Near black, white accent, outlined', '#0e0e0e', '#f2f2f2', '#e6e6e6', { corners: 'square', ...LINED }),
  derived('ink', 'Ink', 'True black for OLED screens', '#000000', '#ededed', '#4f9dff', { corners: 'crisp', ...FLAT }),
  derived('slate', 'Slate', 'Blue-grey with a teal accent', '#1e2530', '#dfe5ee', '#5eead4', { corners: 'crisp', ...FLAT }),
  derived('navy-gold', 'Navy & Gold', 'Deep navy, gold accent', '#101820', '#e6edf3', '#f2c14e', { corners: 'crisp' }),
  derived('blueprint', 'Blueprint', 'Deep blue, outlined panels', '#0d2a4a', '#dbe9f8', '#7fd1ff', { corners: 'square', ...LINED }),
  derived('arctic', 'Arctic', 'Cool grey-blue, frosty accent', '#2e3440', '#eceff4', '#88c0d0', { corners: 'soft', ...FLAT }),
  derived('deep-teal', 'Deep Teal', 'Dark teal with warm text', '#002b36', '#eee8d5', '#2aa198', { corners: 'crisp', ...FLAT }),
  derived('forest', 'Forest', 'Dark green, soft corners', '#0f1a14', '#e3efe6', '#7bd88f', { corners: 'soft' }),
  derived('terminal', 'Terminal', 'Green on black, compact', '#0b0f0b', '#c9e7c9', '#5fe37a', { corners: 'square', density: 'compact', ...LINED }),
  derived('amber-desk', 'Amber Desk', 'Amber on black, compact', '#0a0a0a', '#ffc766', '#ff9d2e', { corners: 'square', density: 'compact', ...LINED }),
  derived('espresso', 'Espresso', 'Warm brown, caramel accent', '#1c1614', '#efe6dd', '#e0a458', { corners: 'soft' }),
  derived('oxblood', 'Oxblood', 'Dark red-black, coral accent', '#1a0f12', '#f1e4e6', '#ff6b81', { corners: 'crisp', ...FLAT }),
  derived('aubergine', 'Aubergine', 'Dark purple, lilac accent', '#1f1a2e', '#ebe6f7', '#c9a0ff', { corners: 'soft' }),
  builtIn('nightstand', 'nightstand', 'Nightstand', 'Dim and warm, for late evenings', { corners: 'soft' }),
  builtIn('contrast', 'contrast', 'High Contrast', 'Black, white outlines, yellow accent', { corners: 'crisp' }),
  // Light
  builtIn('daylight', 'daylight', 'Daylight', 'Warm paper and rounded, as it comes'),
  builtIn('daylight-crisp', 'daylight', 'Daylight Crisp', 'The same colours with tight corners', { corners: 'crisp' }),
  builtIn('daylight-square', 'daylight', 'Daylight Square', 'No radius, no shadows', { corners: 'square', ...FLAT }),
  derived('mono', 'Mono', 'White, black ink, outlined', '#ffffff', '#111111', '#111111', { corners: 'square', ...LINED }),
  derived('swiss', 'Swiss', 'White, black, one red', '#ffffff', '#0a0a0a', '#e30613', { corners: 'square', ...FLAT }),
  derived('newsprint', 'Newsprint', 'Off-white, compact, red accent', '#f2f0eb', '#222222', '#c1121f', { corners: 'square', density: 'compact', ...FLAT }),
  derived('ledger', 'Ledger', 'Cream paper, ruled panels, navy', '#fbf7ec', '#2b2a26', '#1d4e89', { corners: 'square', ...LINED }),
  derived('paper', 'Paper', 'Warm paper, terracotta accent', '#f7f5f0', '#1f1d1a', '#b4532a', { corners: 'crisp', ...FLAT }),
  derived('sage', 'Sage', 'Pale grey-green, deep green accent', '#f3f5f4', '#14251d', '#0b6b4f', { corners: 'crisp' }),
  derived('fog', 'Fog', 'Cool grey, indigo accent', '#eef1f5', '#1c2430', '#3b5bdb', { corners: 'soft' }),
  derived('sand', 'Sand', 'Sandy beige, burnt orange', '#f4ece0', '#33291f', '#bd5317', { corners: 'soft' }),
  derived('mint', 'Mint', 'Pale mint, green accent', '#eef7f2', '#12261d', '#0c8564', { corners: 'soft', ...FLAT }),
  derived('lavender', 'Lavender', 'Pale violet, purple accent', '#f3f1fb', '#1f1b33', '#6741d9', { corners: 'crisp' }),
  derived('rose', 'Rose', 'Blush, raspberry accent', '#fbf1f3', '#2c1a1f', '#c2255c', { corners: 'soft' }),
];

/** The look used when the appearance follows the system and it is dark, or light. */
export const DEFAULT_DARK_LOOK = 'midnight';
export const DEFAULT_LIGHT_LOOK = 'daylight';

/** The corner choices an appearance picker offers (`pill` is left out: it suits controls, not whole screens). */
export const APPEARANCE_CORNERS: readonly Corners[] = ['square', 'crisp', 'soft', 'round', 'mosaic'];
export const APPEARANCE_DENSITIES: readonly Density[] = DENSITIES;

export function lookById(id: string, looks: readonly Look[] = LOOKS): Look | undefined {
  return looks.find((look) => look.id === id);
}

/** What a person chooses. Every field null is "as it comes": the system's light or dark look, its own character. */
export interface Appearance {
  /** A look id, or null to follow the system (the default dark or light look). */
  look: string | null;
  /** Overrides the look's corners; null keeps the look's own. */
  corners: Corners | null;
  /** Overrides the look's density; null keeps the look's own. */
  density: Density | null;
}

export const DEFAULT_APPEARANCE: Appearance = Object.freeze({ look: null, corners: null, density: null });

/**
 * An `Appearance` from anything (stored JSON, another app's value, an older version): unknown look ids, corners and
 * densities become null, so a bad value never breaks the page. `looks` is the list the look id must be in.
 */
export function normaliseAppearance(raw: unknown, looks: readonly Look[] = LOOKS): Appearance {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return DEFAULT_APPEARANCE;
  const { look, corners, density } = raw as Record<string, unknown>;
  return {
    look: typeof look === 'string' && looks.some((item) => item.id === look) ? look : null,
    corners: (CORNERS as readonly unknown[]).includes(corners) ? (corners as Corners) : null,
    density: (DENSITIES as readonly unknown[]).includes(density) ? (density as Density) : null,
  };
}

/** True when nothing is chosen: the system's look with its own character. */
export function isDefaultAppearance(a: Appearance): boolean {
  return a.look === null && a.corners === null && a.density === null;
}

/**
 * The look an appearance shows: the chosen one, or the default dark or light look when it follows the system (in a
 * custom list without the defaults, its first look of that mode, then its first look).
 */
export function lookForAppearance(a: Appearance, systemDark: boolean, looks: readonly Look[] = LOOKS): Look {
  const chosen = a.look === null ? undefined : lookById(a.look, looks);
  if (chosen) return chosen;
  const mode = systemDark ? 'dark' : 'light';
  return lookById(systemDark ? DEFAULT_DARK_LOOK : DEFAULT_LIGHT_LOOK, looks) ?? looks.find((look) => look.mode === mode) ?? looks[0] ?? LOOKS[0]!;
}

/** The character overrides an appearance sets (only the ones it sets). */
export function appearanceCharacter(a: Appearance): Partial<Character> {
  return { ...(a.corners ? { corners: a.corners } : {}), ...(a.density ? { density: a.density } : {}) };
}

/** The theme to draw: the appearance's look with its corner and density overrides. */
export function resolveAppearance(a: Appearance, systemDark: boolean, looks: readonly Look[] = LOOKS): Theme {
  const theme = lookForAppearance(a, systemDark, looks).theme;
  const character = appearanceCharacter(a);
  return Object.keys(character).length ? withCharacter(theme, character) : theme;
}
