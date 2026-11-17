import { mdiApps } from '@mdi/js';
import { iconButtonClass } from '../actions/iconButton.ts';
import { avatarTone } from '../data-display/avatar.ts';
import { cx, h } from '../dom.ts';
import { createIcon } from '../icons.ts';
import { createPopover, type PopoverHandle } from '../overlays/popover.ts';

/** One app in the switcher. */
export interface AppLink {
  id: string;
  label: string;
  href: string;
  /** An icon path (`@mdi/js`). */
  icon?: string;
  /** An image instead of `icon` (the app's own icon); its first letter shows when it fails. */
  iconUrl?: string;
  description?: string;
}

export interface AppSwitcherOptions {
  apps: readonly AppLink[];
  /** The id of the app this is: its tile is marked `aria-current="page"`. */
  current?: string;
  /** The button's and the panel's accessible name (default `Apps`). */
  label?: string;
}

export interface AppSwitcherHandle {
  /** The grid button, for the app shell's `actions`. */
  el: HTMLButtonElement;
  popover: PopoverHandle;
  setApps(apps: readonly AppLink[]): void;
  setCurrent(id?: string): void;
  destroy(): void;
}

/** Columns of the tile grid: up to three. */
export function appSwitcherColumns(count: number): number {
  return Math.max(1, Math.min(3, count));
}

export function appSwitcherButtonClass(): string {
  return cx(iconButtonClass(), 'mh-app-switcher');
}

/** The tile's icon: the image, the path, or the label's first letter on a colour picked from the id. */
function tileIcon(app: AppLink): HTMLSpanElement {
  const letter = (): HTMLSpanElement => h('span', { class: 'mh-app-switcher__letter' }, Array.from(app.label.trim())[0]?.toUpperCase() ?? '?');
  const el = h('span', { class: cx('mh-app-switcher__icon', !app.iconUrl && !app.icon && `mh-app-switcher__icon--tone-${avatarTone(app.id)}`), 'aria-hidden': 'true' });
  if (app.iconUrl) {
    const img = h('img', { class: 'mh-app-switcher__image', referrerpolicy: 'no-referrer', decoding: 'async', alt: '', src: app.iconUrl });
    img.addEventListener('error', () => {
      el.classList.add(`mh-app-switcher__icon--tone-${avatarTone(app.id)}`);
      img.replaceWith(app.icon ? createIcon(app.icon) : letter());
    });
    el.append(img);
  } else el.append(app.icon ? createIcon(app.icon) : letter());
  return el;
}

/** The tile grid: one `__tile` link per app in a `__grid` list. */
export function createAppGrid(apps: readonly AppLink[], current?: string): HTMLUListElement {
  const grid = h(
    'ul',
    { class: 'mh-app-switcher__grid', role: 'list' },
    ...apps.map((app) =>
      h(
        'li',
        { class: 'mh-app-switcher__cell' },
        h(
          'a',
          { class: 'mh-app-switcher__tile', href: app.href, 'aria-current': app.id === current ? 'page' : null, 'data-id': app.id },
          tileIcon(app),
          h('span', { class: 'mh-app-switcher__label' }, app.label),
          app.description ? h('span', { class: 'mh-app-switcher__description' }, app.description) : null,
        ),
      ),
    ),
  );
  grid.style.setProperty('--_cols', String(appSwitcherColumns(apps.length)));
  return grid;
}

/** Where an arrow key moves in a grid of `count` tiles in `cols` columns; -1 when it doesn't. */
export function appGridMove(key: string, index: number, count: number, cols: number): number {
  switch (key) {
    case 'ArrowRight':
      return Math.min(count - 1, index + 1);
    case 'ArrowLeft':
      return Math.max(0, index - 1);
    case 'ArrowDown':
      return index + cols < count ? index + cols : index;
    case 'ArrowUp':
      return index - cols >= 0 ? index - cols : index;
    case 'Home':
      return 0;
    case 'End':
      return count - 1;
    default:
      return -1;
  }
}

/**
 * Attaches the switcher's popover to a button (`createAppSwitcher` builds both; the React binding renders the
 * button itself).
 */
export function attachAppSwitcher(anchor: HTMLElement, options: AppSwitcherOptions): Omit<AppSwitcherHandle, 'el'> {
  let apps = options.apps;
  let current = options.current;
  const popover = createPopover({ anchor, label: options.label ?? 'Apps', placement: 'bottom-end' });
  popover.el.classList.add('mh-app-switcher__popover');
  const render = (): void => {
    popover.setContent(apps.length ? createAppGrid(apps, current) : h('p', { class: 'mh-app-switcher__empty' }, 'No apps'));
    if (popover.isOpen()) popover.reposition();
  };
  const tiles = (): HTMLAnchorElement[] => [...popover.body.querySelectorAll<HTMLAnchorElement>('.mh-app-switcher__tile')];
  popover.body.addEventListener('keydown', (e) => {
    const list = tiles();
    const i = list.indexOf(document.activeElement as HTMLAnchorElement);
    if (i < 0) return;
    const next = appGridMove(e.key, i, list.length, appSwitcherColumns(list.length));
    if (next < 0) {
      // Space follows the link, as in a menu.
      if (e.key === ' ') {
        e.preventDefault();
        list[i]!.click();
      }
      return;
    }
    e.preventDefault();
    list[next]!.focus({ preventScroll: true });
  });
  const onAnchorKey = (e: KeyboardEvent): void => {
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    e.preventDefault();
    popover.open();
    const list = tiles();
    (e.key === 'ArrowDown' ? list[0] : list[list.length - 1])?.focus({ preventScroll: true });
  };
  anchor.addEventListener('keydown', onAnchorKey);
  render();
  return {
    popover,
    setApps(next) {
      apps = next;
      render();
    },
    setCurrent(id) {
      current = id;
      render();
    },
    destroy() {
      anchor.removeEventListener('keydown', onAnchorKey);
      popover.destroy();
    },
  };
}

/**
 * `.mh-app-switcher`: an icon button (a grid of dots) for the title bar that opens a `.mh-popover` (`__popover`) of
 * app tiles: `__grid` of `__tile` links with an `__icon` (a path, an image or a letter on `--tone-N`), `__label` and
 * `__description`; the current app's tile has `aria-current="page"`. Plain links, same tab. Down or Up on the button
 * opens on the first or last tile, arrow keys move across the grid, Escape closes back to the button.
 */
export function createAppSwitcher(options: AppSwitcherOptions): AppSwitcherHandle {
  const label = options.label ?? 'Apps';
  const el = h('button', { type: 'button', class: appSwitcherButtonClass(), 'aria-label': label, title: label }, createIcon(mdiApps));
  return { el, ...attachAppSwitcher(el, options) };
}
