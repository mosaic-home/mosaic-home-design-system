import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { lookById } from '../tokens/looks.ts';
import { TABLET_MIN_WIDTH, appearanceOf, bindAppearance, updateAppearance, viewportDeviceClass } from './appearance.ts';
import { createAppearanceSettings } from './foundations/appearanceSettings.ts';
import { createPreferenceStore, type PreferenceStore } from './preferences.ts';

/** Controllable media queries: `prefers-color-scheme: dark` and the tablet width. */
function fakeMedia(dark: boolean, wide = false) {
  const make = (matches: boolean) => {
    const listeners = new Set<() => void>();
    return {
      matches,
      listeners,
      addEventListener: (_: string, l: () => void) => listeners.add(l),
      removeEventListener: (_: string, l: () => void) => listeners.delete(l),
      set(next: boolean) {
        this.matches = next;
        for (const l of listeners) l();
      },
    };
  };
  const scheme = make(dark);
  const width = make(wide);
  vi.stubGlobal('matchMedia', (query: string) => (query.includes('prefers-color-scheme') ? scheme : query === `(min-width: ${TABLET_MIN_WIDTH}px)` ? width : make(false)));
  return { set: (next: boolean) => scheme.set(next), listeners: scheme.listeners, width };
}
const fakeScheme = (dark: boolean) => fakeMedia(dark);

let store: PreferenceStore;
let target: HTMLElement;
beforeEach(() => {
  localStorage.clear();
  document.body.replaceChildren();
  store = createPreferenceStore({ key: 'test.appearance' });
  target = document.createElement('div');
  document.body.append(target);
});
afterEach(() => {
  store.destroy();
  vi.unstubAllGlobals();
});

describe('bindAppearance', () => {
  it('follows the system while no look is chosen', () => {
    const scheme = fakeScheme(true);
    const unbind = bindAppearance(store, target);
    expect(target.dataset.mhTheme).toBe('midnight');
    expect(target.dataset.mhMode).toBe('dark');
    scheme.set(false);
    expect(target.dataset.mhTheme).toBe('daylight');
    unbind();
    expect(scheme.listeners.size).toBe(0);
    scheme.set(true);
    expect(target.dataset.mhTheme).toBe('daylight');
  });

  it('applies the chosen look and its overrides, and re-applies on change', () => {
    const scheme = fakeScheme(true);
    bindAppearance(store, target, { deviceClass: 'tablet' });
    updateAppearance(store, { look: 'paper' });
    expect(target.dataset.mhTheme).toBe('paper');
    expect(target.dataset.mhMode).toBe('light');
    expect(target.dataset.mhDevice).toBe('tablet');
    expect(target.style.getPropertyValue('--mh-canvas-top')).toBe(lookById('paper')!.theme.palette.canvasTop);
    // The system no longer matters.
    scheme.set(false);
    expect(target.dataset.mhTheme).toBe('paper');
    updateAppearance(store, { corners: 'square' });
    expect(target.dataset.mhCorners).toBe('square');
    expect(appearanceOf(store)).toEqual({ look: 'paper', corners: 'square', density: null });
  });

  it('ignores unknown stored values and unrelated preferences', () => {
    fakeScheme(false);
    store.set({ appearance: { look: 'gone', corners: 'wobbly' } });
    const seen: string[] = [];
    target.addEventListener('mh-themechange', () => seen.push(target.dataset.mhTheme!));
    bindAppearance(store, target);
    expect(target.dataset.mhTheme).toBe('daylight');
    store.set({ 'other-app.flag': true });
    expect(seen).toEqual(['daylight']);
  });

  it('follows the viewport with deviceClass auto', () => {
    const media = fakeMedia(true, false);
    const unbind = bindAppearance(store, target, { deviceClass: 'auto' });
    expect(target.dataset.mhDevice).toBe('phone');
    expect(viewportDeviceClass()).toBe('phone');
    media.width.set(true);
    expect(target.dataset.mhDevice).toBe('tablet');
    media.width.set(false);
    expect(target.dataset.mhDevice).toBe('phone');
    unbind();
    expect(media.width.listeners.size).toBe(0);
    media.width.set(true);
    expect(target.dataset.mhDevice).toBe('phone');
  });

  it('changes the device class in place, and stays a callable unbind', () => {
    const media = fakeMedia(true, true);
    const binding = bindAppearance(store, target, { deviceClass: 'phone' });
    expect(typeof binding).toBe('function');
    media.width.set(false);
    expect(target.dataset.mhDevice).toBe('phone');
    binding.setDeviceClass('tv');
    expect(target.dataset.mhDevice).toBe('tv');
    binding.setDeviceClass('auto');
    expect(target.dataset.mhDevice).toBe('phone');
    media.width.set(true);
    expect(target.dataset.mhDevice).toBe('tablet');
    binding.unbind();
    updateAppearance(store, { look: 'paper' });
    expect(target.dataset.mhTheme).toBe('midnight');
  });

  it('keeps the device class already on the target', () => {
    fakeScheme(true);
    target.dataset.mhDevice = 'tv';
    bindAppearance(store, target);
    expect(target.dataset.mhDevice).toBe('tv');
  });
});

describe('createAppearanceSettings', () => {
  const radio = (el: HTMLElement, value: string): HTMLInputElement => el.querySelector<HTMLInputElement>(`.mh-look-card__input[value="${value}"]`)!;

  it('groups the looks into match-system, dark and light, each card in its own theme', () => {
    fakeScheme(true);
    const { el } = createAppearanceSettings({ store });
    const groups = [...el.querySelectorAll('fieldset')].map((f) => f.querySelector('legend')!.textContent);
    expect(groups).toEqual(['Automatic', 'Dark', 'Light']);
    expect(radio(el, 'system').checked).toBe(true);
    const forest = el.querySelector<HTMLElement>('[data-look="forest"] .mh-look-card__scope')!;
    expect(forest.dataset.mhTheme).toBe('forest');
    const halves = [...el.querySelectorAll<HTMLElement>('.mh-look-card--system .mh-look-card__half')].map((h) => h.dataset.mhTheme);
    expect(halves).toEqual(['midnight', 'daylight']);
    expect(el.querySelector<HTMLButtonElement>('.mh-appearance-settings__reset')!.disabled).toBe(true);
    // One radio group for every card.
    const names = new Set([...el.querySelectorAll<HTMLInputElement>('.mh-look-card__input')].map((i) => i.name));
    expect(names.size).toBe(1);
  });

  it('writes the choice to the store and follows changes from elsewhere', () => {
    fakeScheme(true);
    const { el, destroy } = createAppearanceSettings({ store });
    const swiss = radio(el, 'swiss');
    swiss.checked = true;
    swiss.dispatchEvent(new Event('change', { bubbles: true }));
    expect(appearanceOf(store).look).toBe('swiss');
    expect(el.querySelector<HTMLButtonElement>('.mh-appearance-settings__reset')!.disabled).toBe(false);

    const square = el.querySelector<HTMLInputElement>('.mh-segmented__input[value="square"]')!;
    square.checked = true;
    square.dispatchEvent(new Event('change', { bubbles: true }));
    expect(appearanceOf(store)).toEqual({ look: 'swiss', corners: 'square', density: null });
    // Every preview shows the override.
    expect(el.querySelector<HTMLElement>('[data-look="forest"] .mh-look-card__scope')!.dataset.mhCorners).toBe('square');

    updateAppearance(store, { look: 'mint', density: 'compact' });
    expect(radio(el, 'mint').checked).toBe(true);
    expect(radio(el, 'swiss').checked).toBe(false);
    expect(el.querySelector<HTMLInputElement>('.mh-segmented__input[value="compact"]')!.checked).toBe(true);

    el.querySelector<HTMLButtonElement>('.mh-appearance-settings__reset')!.click();
    expect(appearanceOf(store)).toEqual({ look: null, corners: null, density: null });
    expect(radio(el, 'system').checked).toBe(true);
    expect(el.querySelector<HTMLInputElement>('.mh-segmented__input[value="look"]')!.checked).toBe(true);
    destroy();
    updateAppearance(store, { look: 'mint' });
    expect(radio(el, 'system').checked).toBe(true);
  });

  it('offers only the given looks', () => {
    fakeScheme(false);
    const looks = [lookById('mono')!, lookById('ink')!];
    const { el } = createAppearanceSettings({ store, looks, labels: { system: 'Automatic look' } });
    expect([...el.querySelectorAll('[data-look]')].map((c) => c.getAttribute('data-look'))).toEqual(['system', 'ink', 'mono']);
    expect(el.querySelector('.mh-look-card--system .mh-look-card__name')!.textContent).toBe('Automatic look');
    expect(el.querySelector('.mh-look-card--system .mh-look-card__note')!.textContent).toBe('Ink when the system is dark, Mono when it is light');
  });
});
