import { describe, expect, it } from 'vitest';
import { checkContrast } from './custom.ts';
import { DEFAULT_APPEARANCE, LOOKS, isDefaultAppearance, lookById, lookForAppearance, normaliseAppearance, resolveAppearance } from './looks.ts';
import { THEMES } from './themes.ts';
import type { Look } from './looks.ts';

describe('looks', () => {
  it('have unique, well-formed ids that are also their theme ids', () => {
    expect(new Set(LOOKS.map((l) => l.id)).size).toBe(LOOKS.length);
    for (const look of LOOKS) {
      expect(look.id).toMatch(/^[a-z][a-z0-9-]{0,31}$/);
      expect(look.theme.id).toBe(look.id);
      expect(look.theme.name).toBe(look.name);
      expect(look.note.length).toBeGreaterThan(0);
    }
  });

  it('say their mode from the theme', () => {
    for (const look of LOOKS) expect(look.mode, look.id).toBe(look.theme.dark ? 'dark' : 'light');
    expect(LOOKS.filter((l) => l.mode === 'dark').length).toBeGreaterThan(5);
    expect(LOOKS.filter((l) => l.mode === 'light').length).toBeGreaterThan(5);
  });

  it('include every built-in theme under its own id', () => {
    for (const theme of THEMES) expect(lookById(theme.id)?.theme.palette).toEqual(theme.palette);
  });

  it('keep text readable in every derived look', () => {
    for (const look of LOOKS) {
      const failing = checkContrast(look.theme)
        .filter((c) => !c.ok && c.fg !== 'accent' && c.fg !== 'focus')
        .map((c) => `${c.label} ${c.ratio.toFixed(2)}`);
      expect(failing, look.id).toEqual([]);
    }
  });

  it('finds a look by id, in a custom list too', () => {
    expect(lookById('graphite')?.name).toBe('Graphite');
    expect(lookById('nope')).toBeUndefined();
    expect(lookById('graphite', [])).toBeUndefined();
  });
});

describe('normaliseAppearance', () => {
  it('keeps known values', () => {
    expect(normaliseAppearance({ look: 'forest', corners: 'square', density: 'compact' })).toEqual({ look: 'forest', corners: 'square', density: 'compact' });
  });

  it('turns unknown or malformed values into null', () => {
    expect(normaliseAppearance({ look: 'fo-forest', corners: 'wobbly', density: 3 })).toEqual(DEFAULT_APPEARANCE);
    expect(normaliseAppearance({ look: 7, corners: null })).toEqual(DEFAULT_APPEARANCE);
    for (const raw of [null, undefined, 'midnight', 42, [], ['midnight']]) expect(normaliseAppearance(raw)).toEqual(DEFAULT_APPEARANCE);
  });

  it('keeps the parts that are valid', () => {
    expect(normaliseAppearance({ look: 'gone', corners: 'pill', extra: true })).toEqual({ look: null, corners: 'pill', density: null });
  });

  it('checks the look against the given list', () => {
    const only: Look[] = [lookById('mono')!];
    expect(normaliseAppearance({ look: 'forest' }, only).look).toBeNull();
    expect(normaliseAppearance({ look: 'mono' }, only).look).toBe('mono');
  });

  it('knows the default', () => {
    expect(isDefaultAppearance(DEFAULT_APPEARANCE)).toBe(true);
    expect(isDefaultAppearance({ look: null, corners: 'soft', density: null })).toBe(false);
  });
});

describe('resolveAppearance', () => {
  it('follows the system when no look is chosen', () => {
    expect(resolveAppearance(DEFAULT_APPEARANCE, true).id).toBe('midnight');
    expect(resolveAppearance(DEFAULT_APPEARANCE, false).id).toBe('daylight');
  });

  it('uses the chosen look whatever the system says', () => {
    const a = { look: 'swiss', corners: null, density: null };
    expect(resolveAppearance(a, true).id).toBe('swiss');
    expect(resolveAppearance(a, false)).toBe(lookById('swiss')!.theme);
  });

  it('applies corner and density overrides over the look', () => {
    const theme = resolveAppearance({ look: 'terminal', corners: 'round', density: null }, true);
    expect(theme.character.corners).toBe('round');
    expect(theme.character.density).toBe('compact');
    expect(theme.palette).toEqual(lookById('terminal')!.theme.palette);
    expect(resolveAppearance({ look: null, corners: null, density: 'comfortable' }, false).character.density).toBe('comfortable');
  });

  it('falls back within a custom list without the defaults', () => {
    const custom = [lookById('mono')!, lookById('ink')!];
    expect(lookForAppearance(DEFAULT_APPEARANCE, true, custom).id).toBe('ink');
    expect(lookForAppearance(DEFAULT_APPEARANCE, false, custom).id).toBe('mono');
    expect(lookForAppearance({ look: 'gone', corners: null, density: null }, false, [lookById('ink')!]).id).toBe('ink');
  });
});
