// Preference store hooks: the store's values, and the appearance in them, as React state.
import { useMemo, useSyncExternalStore } from 'react';
import { LOOKS, normaliseAppearance, type Appearance, type Look } from '../tokens/looks.ts';
import { APPEARANCE_KEY } from '../web/appearance.ts';
import type { PreferenceStore } from '../web/preferences.ts';

/** The store's current values; re-renders when they change (here, in another tab, or loaded from storage). */
export function usePreferences(store: PreferenceStore): Record<string, unknown> {
  return useSyncExternalStore(store.subscribe, store.get, store.get);
}

/** The appearance in the store (normalised); change it with `updateAppearance(store, patch)`. */
export function useAppearance(store: PreferenceStore, looks: readonly Look[] = LOOKS): Appearance {
  const raw = usePreferences(store)[APPEARANCE_KEY];
  return useMemo(() => normaliseAppearance(raw, looks), [raw, looks]);
}

export { createPreferenceStore, type PreferenceStorage, type PreferenceStore, type PreferenceStoreOptions } from '../web/preferences.ts';
export { APPEARANCE_KEY, appearanceOf, bindAppearance, updateAppearance, TABLET_MIN_WIDTH, viewportDeviceClass, type AppearanceBinding, type BindAppearanceOptions } from '../web/appearance.ts';
