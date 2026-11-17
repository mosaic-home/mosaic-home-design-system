import { cx, h, uid } from '../dom.ts';
import { createIcon, type IconName } from '../icons.ts';
import { overlayHost, placeFloating, type FloatingPlacement } from './layer.ts';

export interface MenuItem {
  value: string;
  label: string;
  icon?: IconName | string;
  /** Shown on the right, e.g. "Ctrl+D". Display only. */
  shortcut?: string;
  danger?: boolean;
  disabled?: boolean;
  /** Makes the item a link (`<a role="menuitem">`) that goes there when chosen; `onSelect` still runs first. */
  href?: string;
}

export interface MenuSeparator {
  separator: true;
}

export type MenuEntry = MenuItem | MenuSeparator;

export type MenuPlacement = Extract<FloatingPlacement, 'bottom-start' | 'bottom-end' | 'top-start' | 'top-end'>;

export interface MenuOptions {
  /** The button that opens the menu; it gets `aria-haspopup`, `aria-expanded` and `aria-controls`. */
  anchor: HTMLElement;
  items: readonly MenuEntry[];
  onSelect?: (value: string) => void;
  /** Default `bottom-start`; flips when there's no room. */
  placement?: MenuPlacement;
  /** Portals into the nearest `[data-mh-theme]` ancestor of this element (default: the anchor's). */
  container?: HTMLElement | null;
  /** Shown above the items (`role="none"`, not focusable): who is signed in, a short note. */
  header?: HTMLElement;
}

export interface MenuHandle {
  el: HTMLElement;
  open(focus?: 'first' | 'last'): void;
  close(): void;
  isOpen(): boolean;
  setItems(items: readonly MenuEntry[]): void;
  /** Replaces the header (null removes it). */
  setHeader(header: HTMLElement | null): void;
  /** Detaches the menu and its listeners from the anchor. */
  destroy(): void;
}

const isItem = (e: MenuEntry): e is MenuItem => !('separator' in e);

export function menuItemClass(item: MenuItem): string {
  return cx('mh-menu__item', item.danger && 'mh-menu__item--danger');
}

/**
 * `.mh-menu` (`role="menu"`): a list of `.mh-menu__item` actions (`--danger`, `aria-disabled`) and
 * `.mh-menu__separator`s (items with `href` are links), under an optional `header`, anchored to a button. Arrow
 * keys, Home and End move a roving focus, typing a letter jumps to the next item starting with it, Enter or Space
 * chooses, Escape closes back to the button, Tab closes.
 */
export function createMenu(options: MenuOptions): MenuHandle {
  const anchor = options.anchor;
  if (!anchor.id) anchor.id = uid('mh-menu-button');
  const el = h('div', { class: 'mh-menu', role: 'menu', id: uid('mh-menu'), 'aria-labelledby': anchor.id, tabindex: -1 });
  anchor.setAttribute('aria-haspopup', 'menu');
  anchor.setAttribute('aria-expanded', 'false');
  let items: HTMLElement[] = [];
  let opened = false;
  let header: HTMLElement | null = null;
  let entries: readonly MenuEntry[] = [];

  const render = (): void => {
    items = [];
    if (header) header.setAttribute('role', 'none');
    el.replaceChildren(
      ...(header ? [header] : []),
      ...entries.map((entry) => {
        if (!isItem(entry)) return h('div', { class: 'mh-menu__separator', role: 'separator' });
        const content = [
          entry.icon ? createIcon(entry.icon, { class: 'mh-menu__icon' }) : null,
          h('span', { class: 'mh-menu__label' }, entry.label),
          entry.shortcut ? h('kbd', { class: 'mh-menu__shortcut' }, entry.shortcut) : null,
        ];
        const attrs = { class: menuItemClass(entry), role: 'menuitem', tabindex: -1, 'aria-disabled': entry.disabled ? 'true' : null, 'data-value': entry.value };
        const item: HTMLElement =
          entry.href !== undefined && !entry.disabled ? h('a', { ...attrs, href: entry.href }, ...content) : h('button', { ...attrs, type: 'button' }, ...content);
        item.addEventListener('click', (event) => {
          if (entry.disabled) {
            event.preventDefault();
            return;
          }
          // A link navigates on its own; focus stays where the page puts it.
          close(entry.href === undefined);
          options.onSelect?.(entry.value);
        });
        items.push(item);
        return item;
      }),
    );
  };

  const enabled = (): HTMLElement[] => items.filter((b) => b.getAttribute('aria-disabled') !== 'true');
  const focusItem = (btn: HTMLElement | undefined): void => {
    if (!btn) return;
    for (const b of items) b.tabIndex = b === btn ? 0 : -1;
    btn.focus({ preventScroll: true });
  };
  const place = (): void => placeFloating(el, anchor, options.placement ?? 'bottom-start', 4);

  const onOutside = (e: Event): void => {
    const t = e.target as Node;
    if (!el.contains(t) && !anchor.contains(t)) close(false);
  };
  const onViewport = (): void => {
    if (opened) place();
  };

  function open(focus: 'first' | 'last' = 'first'): void {
    if (!opened) {
      opened = true;
      overlayHost(options.container ?? anchor).append(el);
      anchor.setAttribute('aria-expanded', 'true');
      anchor.setAttribute('aria-controls', el.id);
      place();
      document.addEventListener('pointerdown', onOutside, true);
      window.addEventListener('resize', onViewport);
      window.addEventListener('scroll', onViewport, true);
    }
    const list = enabled();
    focusItem(focus === 'first' ? list[0] : list[list.length - 1]);
    if (list.length === 0) el.focus({ preventScroll: true });
  }

  function close(refocus: boolean): void {
    if (!opened) return;
    opened = false;
    document.removeEventListener('pointerdown', onOutside, true);
    window.removeEventListener('resize', onViewport);
    window.removeEventListener('scroll', onViewport, true);
    anchor.setAttribute('aria-expanded', 'false');
    anchor.removeAttribute('aria-controls');
    const hadFocus = el.contains(document.activeElement);
    el.remove();
    if (refocus || hadFocus) anchor.focus({ preventScroll: true });
  }

  const onAnchorClick = (): void => (opened ? close(true) : open('first'));
  const onAnchorKey = (e: KeyboardEvent): void => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      open(e.key === 'ArrowDown' ? 'first' : 'last');
    }
  };
  anchor.addEventListener('click', onAnchorClick);
  anchor.addEventListener('keydown', onAnchorKey);

  el.addEventListener('keydown', (e) => {
    const list = enabled();
    const i = list.indexOf(document.activeElement as HTMLElement);
    switch (e.key) {
      case ' ':
        // Space chooses a link item too (buttons do it natively).
        if (document.activeElement instanceof HTMLAnchorElement && list[i]) {
          e.preventDefault();
          list[i].click();
        }
        break;
      case 'ArrowDown':
        e.preventDefault();
        focusItem(list[(i + 1) % list.length]);
        break;
      case 'ArrowUp':
        e.preventDefault();
        focusItem(list[(i - 1 + list.length) % list.length]);
        break;
      case 'Home':
        e.preventDefault();
        focusItem(list[0]);
        break;
      case 'End':
        e.preventDefault();
        focusItem(list[list.length - 1]);
        break;
      case 'Escape':
        e.preventDefault();
        e.stopPropagation();
        close(true);
        break;
      case 'Tab':
        // Back to the button first, so Tab carries on from there in the page order.
        close(true);
        break;
      default:
        if (e.key.length === 1 && /\S/.test(e.key) && !e.ctrlKey && !e.metaKey && !e.altKey) {
          const ch = e.key.toLowerCase();
          const n = list.length;
          for (let k = 1; k <= n; k += 1) {
            const cand = list[(i + k + n) % n]!;
            if (cand.textContent?.trim().toLowerCase().startsWith(ch)) {
              focusItem(cand);
              break;
            }
          }
        }
    }
  });
  el.addEventListener('focusout', (e) => {
    const next = e.relatedTarget as Node | null;
    if (opened && next && !el.contains(next) && next !== anchor) close(false);
  });

  header = options.header ?? null;
  entries = options.items;
  render();
  return {
    el,
    open,
    close: () => close(true),
    isOpen: () => opened,
    setItems(next) {
      entries = next;
      render();
    },
    setHeader(next) {
      // Only the header changes: the items (and the focus on one) stay.
      next?.setAttribute('role', 'none');
      if (header && next) header.replaceWith(next);
      else if (header) header.remove();
      else if (next) el.prepend(next);
      header = next;
    },
    destroy() {
      close(false);
      anchor.removeEventListener('click', onAnchorClick);
      anchor.removeEventListener('keydown', onAnchorKey);
      anchor.removeAttribute('aria-haspopup');
      anchor.removeAttribute('aria-expanded');
    },
  };
}
