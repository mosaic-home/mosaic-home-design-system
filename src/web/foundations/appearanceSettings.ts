import { mdiCheckCircle } from '@mdi/js';
import { buttonClass } from '../actions/button.ts';
import { createSegmentedControl, type SegmentOption } from '../choice-inputs/segmentedControl.ts';
import { cx, h, uid } from '../dom.ts';
import { createIcon } from '../icons.ts';
import { appearanceOf, updateAppearance } from '../appearance.ts';
import type { PreferenceStore } from '../preferences.ts';
import { applyTheme } from '../theme.ts';
import {
  APPEARANCE_CORNERS,
  APPEARANCE_DENSITIES,
  LOOKS,
  appearanceCharacter,
  isDefaultAppearance,
  lookForAppearance,
  type Appearance,
  type Look,
} from '../../tokens/looks.ts';
import { withCharacter } from '../../tokens/themes.ts';
import type { Corners, Density, Theme } from '../../tokens/types.ts';

export interface AppearanceSettingsLabels {
  corners: string;
  density: string;
  /** The segment that keeps the look's own corners or density. */
  lookOwn: string;
  reset: string;
  automatic: string;
  dark: string;
  light: string;
  system: string;
  /** The note under the system card, from the two looks it switches between. */
  systemNote: (dark: string, light: string) => string;
  cornerNames: Record<Corners, string>;
  densityNames: Record<Density, string>;
  /** The made-up content of each preview card. */
  preview: { eyebrow: string; value: string; action: string; chip: string };
}

export const defaultAppearanceSettingsLabels: AppearanceSettingsLabels = {
  corners: 'Corners',
  density: 'Spacing',
  lookOwn: "Look's own",
  reset: 'Reset to defaults',
  automatic: 'Automatic',
  dark: 'Dark',
  light: 'Light',
  system: 'Match the system',
  systemNote: (dark, light) => `${dark} when the system is dark, ${light} when it is light`,
  cornerNames: { square: 'Square', crisp: 'Crisp', soft: 'Soft', round: 'Round', pill: 'Pill', mosaic: 'Mosaic' },
  densityNames: { compact: 'Compact', regular: 'Regular', comfortable: 'Roomy' },
  preview: { eyebrow: 'Living room', value: '21.5°', action: 'Turn on', chip: 'Evening' },
};

export interface AppearanceSettingsOptions {
  store: PreferenceStore;
  /** The looks to offer (default `LOOKS`), grouped by mode. */
  looks?: readonly Look[];
  labels?: Partial<AppearanceSettingsLabels>;
}

export interface AppearanceSettingsHandle {
  el: HTMLDivElement;
  /** Stops following the store. */
  destroy(): void;
}

/** The radio value of the system card. */
export const APPEARANCE_SYSTEM_VALUE = 'system';
/** The segment value that keeps the look's own corners or density. */
export const APPEARANCE_LOOK_OWN = 'look';
/** Heights (%) of the preview card's bars, one per chart series colour. */
export const LOOK_PREVIEW_BARS: readonly number[] = [55, 80, 35, 95, 60, 45];

/** A card's theme: the look with the person's corner and density overrides, so the card shows what they'd get. */
export function lookCardTheme(look: Look, appearance: Appearance): Theme {
  const character = appearanceCharacter(appearance);
  return Object.keys(character).length ? withCharacter(look.theme, character) : look.theme;
}

export function cornerSegments(labels: AppearanceSettingsLabels): SegmentOption[] {
  return [{ value: APPEARANCE_LOOK_OWN, label: labels.lookOwn }, ...APPEARANCE_CORNERS.map((value) => ({ value, label: labels.cornerNames[value] }))];
}

export function densitySegments(labels: AppearanceSettingsLabels): SegmentOption[] {
  return [{ value: APPEARANCE_LOOK_OWN, label: labels.lookOwn }, ...APPEARANCE_DENSITIES.map((value) => ({ value, label: labels.densityNames[value] }))];
}

/** The looks of one mode, in list order. */
export function looksOfMode(looks: readonly Look[], mode: Look['mode']): Look[] {
  return looks.filter((look) => look.mode === mode);
}

function preview(labels: AppearanceSettingsLabels): HTMLSpanElement {
  return h(
    'span',
    { class: 'mh-look-card__preview', 'aria-hidden': 'true' },
    h('span', { class: 'mh-look-card__eyebrow' }, labels.preview.eyebrow),
    h('span', { class: 'mh-look-card__value' }, labels.preview.value),
    h(
      'span',
      { class: 'mh-look-card__bars' },
      ...LOOK_PREVIEW_BARS.map((height) => {
        const bar = h('span', { class: 'mh-look-card__bar' });
        bar.style.setProperty('--_h', `${height}%`);
        return bar;
      }),
    ),
    h('span', { class: 'mh-look-card__row' }, h('span', { class: 'mh-look-card__action' }, labels.preview.action), h('span', { class: 'mh-look-card__chip' }, labels.preview.chip)),
  );
}

/**
 * `.mh-appearance-settings`: the appearance a person picks, kept in a preference store under `appearance`. A
 * `__tools` row (corners and spacing as segmented controls, each with "look's own", and a reset), then `__group`s
 * of `.mh-look-card`s: "Match the system" (`--system`, split between the default dark and light looks), the dark
 * looks and the light looks. Every card is a native radio drawn in its own theme (a local theme scope), so what
 * you see is what you get; choosing one applies at once through the store.
 */
export function createAppearanceSettings(options: AppearanceSettingsOptions): AppearanceSettingsHandle {
  const { store } = options;
  const looks = options.looks ?? LOOKS;
  const labels: AppearanceSettingsLabels = { ...defaultAppearanceSettingsLabels, ...options.labels };
  const name = uid('mh-look');
  let appearance = appearanceOf(store, looks);

  const corners = createSegmentedControl({
    label: labels.corners,
    size: 'small',
    options: cornerSegments(labels),
    value: appearance.corners ?? APPEARANCE_LOOK_OWN,
    onChange: (value) => updateAppearance(store, { corners: value === APPEARANCE_LOOK_OWN ? null : (value as Corners) }, looks),
  });
  const density = createSegmentedControl({
    label: labels.density,
    size: 'small',
    options: densitySegments(labels),
    value: appearance.density ?? APPEARANCE_LOOK_OWN,
    onChange: (value) => updateAppearance(store, { density: value === APPEARANCE_LOOK_OWN ? null : (value as Density) }, looks),
  });
  const reset = h('button', { type: 'button', class: cx(buttonClass('text', 'small'), 'mh-appearance-settings__reset') }, h('span', { class: 'mh-button__label' }, labels.reset));
  reset.addEventListener('click', () => updateAppearance(store, { look: null, corners: null, density: null }, looks));
  const tool = (text: string, control: HTMLElement, kind: 'corners' | 'density'): HTMLDivElement => h('div', { class: `mh-appearance-settings__tool mh-appearance-settings__tool--${kind}` }, h('span', { class: 'mh-appearance-settings__tool-label', 'aria-hidden': 'true' }, text), control);

  const cards: { input: HTMLInputElement; paint: () => void }[] = [];
  const card = (value: string, title: string, note: string, themed: HTMLElement[], paint: () => void, modifier?: string): HTMLLabelElement => {
    const input = h('input', { type: 'radio', class: 'mh-look-card__input mh-visually-hidden', name, value });
    input.addEventListener('change', () => {
      if (input.checked) updateAppearance(store, { look: value === APPEARANCE_SYSTEM_VALUE ? null : value }, looks);
    });
    const el = h(
      'label',
      { class: cx('mh-look-card', modifier), 'data-look': value },
      input,
      ...themed,
      h('span', { class: 'mh-look-card__text' }, h('span', { class: 'mh-look-card__name' }, title), h('span', { class: 'mh-look-card__note' }, note)),
      createIcon(mdiCheckCircle, { class: 'mh-look-card__check' }),
    );
    cards.push({ input, paint });
    return el;
  };

  const lookCard = (look: Look): HTMLLabelElement => {
    const scope = h('span', { class: 'mh-look-card__scope' }, preview(labels));
    return card(look.id, look.name, look.note, [scope], () => applyTheme(lookCardTheme(look, appearance), { deviceClass: 'phone' }, scope));
  };

  const darkLook = lookForAppearance({ look: null, corners: null, density: null }, true, looks);
  const lightLook = lookForAppearance({ look: null, corners: null, density: null }, false, looks);
  const halves = [darkLook, lightLook].map((look) => ({ look, el: h('span', { class: 'mh-look-card__scope mh-look-card__half' }, preview(labels)) }));
  const systemCard = card(
    APPEARANCE_SYSTEM_VALUE,
    labels.system,
    labels.systemNote(darkLook.name, lightLook.name),
    [h('span', { class: 'mh-look-card__split' }, ...halves.map((half) => half.el))],
    () => {
      for (const half of halves) applyTheme(lookCardTheme(half.look, appearance), { deviceClass: 'phone' }, half.el);
    },
    'mh-look-card--system',
  );

  const group = (title: string, items: HTMLElement[], wide = false): HTMLFieldSetElement =>
    h(
      'fieldset',
      { class: 'mh-appearance-settings__group' },
      h('legend', { class: 'mh-appearance-settings__heading' }, title),
      h('div', { class: cx('mh-appearance-settings__looks', wide && 'mh-appearance-settings__looks--wide') }, ...items),
    );

  const dark = looksOfMode(looks, 'dark');
  const light = looksOfMode(looks, 'light');
  const el = h(
    'div',
    { class: 'mh-appearance-settings' },
    h('div', { class: 'mh-appearance-settings__tools' }, tool(labels.corners, corners.el, 'corners'), tool(labels.density, density.el, 'density'), reset),
    group(labels.automatic, [systemCard], true),
    dark.length ? group(labels.dark, dark.map(lookCard)) : null,
    light.length ? group(labels.light, light.map(lookCard)) : null,
  );

  let painted = '';
  const sync = (): void => {
    appearance = appearanceOf(store, looks);
    const selected = appearance.look ?? APPEARANCE_SYSTEM_VALUE;
    for (const c of cards) c.input.checked = c.input.value === selected;
    corners.setValue(appearance.corners ?? APPEARANCE_LOOK_OWN);
    density.setValue(appearance.density ?? APPEARANCE_LOOK_OWN);
    reset.disabled = isDefaultAppearance(appearance);
    // Re-theme the cards only when the overrides they show changed.
    const character = JSON.stringify(appearanceCharacter(appearance));
    if (character !== painted) {
      painted = character;
      for (const c of cards) c.paint();
    }
  };
  sync();
  const unsubscribe = store.subscribe(sync);
  return { el, destroy: unsubscribe };
}
