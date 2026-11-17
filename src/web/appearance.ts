// The appearance a person chose, kept in a preference store under `appearance`, applied to the page.

import type { AccentName } from '../tokens/accents.ts';
import { DEVICE_CLASSES } from '../tokens/resolve.ts';
import { LOOKS, normaliseAppearance, resolveAppearance, type Appearance, type Look } from '../tokens/looks.ts';
import type { DeviceClass } from '../tokens/types.ts';
import type { PreferenceStore } from './preferences.ts';
import { applyTheme } from './theme.ts';

/** The preference key every app reads the appearance from. */
export const APPEARANCE_KEY = 'appearance';

/** The appearance in a store (normalised: unknown looks and values become null). */
export function appearanceOf(store: PreferenceStore, looks: readonly Look[] = LOOKS): Appearance {
  return normaliseAppearance(store.get()[APPEARANCE_KEY], looks);
}

/** Changes part of the appearance in a store. */
export function updateAppearance(store: PreferenceStore, patch: Partial<Appearance>, looks: readonly Look[] = LOOKS): void {
  store.set({ [APPEARANCE_KEY]: { ...appearanceOf(store, looks), ...patch } });
}

/** True when the system asks for a dark scheme (also when it can't say: the dark default). */
export function systemPrefersDark(): boolean {
  return globalThis.matchMedia?.('(prefers-color-scheme: dark)').matches ?? true;
}

/** The viewport width (px) from which `deviceClass: 'auto'` picks `tablet` rather than `phone`; the same breakpoint the overlays use. */
export const TABLET_MIN_WIDTH = 640;
const TABLET_QUERY = `(min-width: ${TABLET_MIN_WIDTH}px)`;

/** The device class for the current viewport: `tablet` from `TABLET_MIN_WIDTH`, else `phone`. */
export function viewportDeviceClass(): DeviceClass {
  return globalThis.matchMedia?.(TABLET_QUERY).matches ? 'tablet' : 'phone';
}

export interface BindAppearanceOptions {
  /**
   * A device class, or `auto` to follow the viewport (`phone` below `TABLET_MIN_WIDTH`, `tablet` from it), re-applied
   * when it crosses. Default: the target's `data-mh-device`, else `phone`.
   */
  deviceClass?: DeviceClass | 'auto';
  accent?: AccentName | 'default';
  /** The looks the stored id may name (default `LOOKS`). */
  looks?: readonly Look[];
}

/** What `bindAppearance` returns: call it (or `unbind`) to stop; `setDeviceClass` changes the device class in place. */
export type AppearanceBinding = (() => void) & {
  unbind(): void;
  setDeviceClass(deviceClass: DeviceClass | 'auto'): void;
};

/**
 * Applies the store's appearance to `target` (default `<html>`) with `applyTheme`, again whenever it changes, and
 * follows the system's light or dark scheme while the look is null. With `deviceClass: 'auto'` it also follows the
 * viewport across `TABLET_MIN_WIDTH`. Returns the unbind (a function, with `setDeviceClass`).
 */
export function bindAppearance(store: PreferenceStore, target: HTMLElement = document.documentElement, options: BindAppearanceOptions = {}): AppearanceBinding {
  const looks = options.looks ?? LOOKS;
  const device = target.dataset.mhDevice as DeviceClass | undefined;
  let wanted: DeviceClass | 'auto' = options.deviceClass ?? (device && DEVICE_CLASSES.includes(device) ? device : 'phone');
  const scheme = globalThis.matchMedia?.('(prefers-color-scheme: dark)');
  const viewport = globalThis.matchMedia?.(TABLET_QUERY);
  let applied = '';

  const apply = (): void => {
    const appearance = appearanceOf(store, looks);
    const dark = scheme?.matches ?? true;
    const deviceClass: DeviceClass = wanted === 'auto' ? (viewport?.matches ? 'tablet' : 'phone') : wanted;
    // Other preferences change too: re-apply only when the result would differ.
    const signature = JSON.stringify([appearance, appearance.look === null && dark, deviceClass]);
    if (signature === applied) return;
    applied = signature;
    applyTheme(resolveAppearance(appearance, dark, looks), { deviceClass, accent: options.accent }, target);
  };

  apply();
  const unsubscribe = store.subscribe(apply);
  scheme?.addEventListener?.('change', apply);
  viewport?.addEventListener?.('change', apply);
  const unbind = (): void => {
    unsubscribe();
    scheme?.removeEventListener?.('change', apply);
    viewport?.removeEventListener?.('change', apply);
  };
  return Object.assign(() => unbind(), {
    unbind,
    setDeviceClass(next: DeviceClass | 'auto') {
      wanted = next;
      apply();
    },
  });
}
