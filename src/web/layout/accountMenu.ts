import { mdiAccount, mdiLogout } from '@mdi/js';
import { avatarClass, avatarInitials } from '../data-display/avatar.ts';
import { cx, h } from '../dom.ts';
import { createIcon, type IconName } from '../icons.ts';
import { createMenu, type MenuEntry, type MenuHandle, type MenuPlacement } from '../overlays/menu.ts';

/** Who is signed in. */
export interface AccountUser {
  name: string;
  email?: string;
  /** A picture URL; loaded without a referrer. Initials show while it loads and when it fails. */
  pictureUrl?: string;
}

/** An app's own entry in the account menu (Settings, Appearance …): an action, a link, or a separator. */
export type AccountMenuItem = { value: string; label: string; icon?: IconName | string; href?: string } | { separator: true };

export interface AccountMenuOptions {
  /** null while it isn't known yet (loading): a neutral avatar and no name. */
  user: AccountUser | null;
  items?: readonly AccountMenuItem[];
  /** The sign-out entry, last: a plain link, so the app decides where signing out goes. */
  signOut?: { href: string; label?: string };
  onSelect?: (value: string) => void;
  /** The button's name before the user's name (default `Account`). */
  label?: string;
  /** Default `bottom-end` (the menu opens under the button, towards the start). */
  placement?: MenuPlacement;
}

export interface AccountMenuHandle {
  /** The avatar button, for the app shell's `actions`. */
  el: HTMLButtonElement;
  menu: MenuHandle;
  setUser(user: AccountUser | null): void;
  setItems(items: readonly AccountMenuItem[]): void;
  /** Closes the menu and detaches it from the button. */
  destroy(): void;
}

/** The value `onSelect` gets for the sign-out entry. */
export const ACCOUNT_SIGN_OUT = 'sign-out';

/** The button's accessible name: `Account: Sam Lee`, or the label alone while there is no user. */
export function accountMenuLabel(user: AccountUser | null, label = 'Account'): string {
  return user ? `${label}: ${user.name}` : label;
}

/** Classes of the avatar inside the button or the menu header. */
export function accountAvatarClass(user: AccountUser | null, size: 'small' | 'large' = 'small'): string {
  if (user) return cx(avatarClass(user.name, size), 'mh-account-menu__avatar');
  return cx('mh-avatar', size === 'small' ? 'mh-avatar--sm' : 'mh-avatar--lg', 'mh-account-menu__avatar', 'mh-account-menu__avatar--empty');
}

/** The avatar: initials on the name's colour under the picture (hidden when it fails), or a person icon. */
export function createAccountAvatar(user: AccountUser | null, size: 'small' | 'large' = 'small'): HTMLSpanElement {
  const el = h('span', { class: accountAvatarClass(user, size), 'aria-hidden': 'true' });
  if (!user) {
    el.append(createIcon(mdiAccount, { class: 'mh-account-menu__person' }));
    return el;
  }
  el.append(h('span', { class: 'mh-avatar__initials' }, avatarInitials(user.name)));
  if (user.pictureUrl) {
    const img = h('img', { class: 'mh-avatar__image', referrerpolicy: 'no-referrer', decoding: 'async', alt: '', src: user.pictureUrl });
    img.addEventListener('error', () => (img.hidden = true));
    el.append(img);
  }
  return el;
}

/** The menu's header: a larger avatar, the name and the email. */
export function createAccountHeader(user: AccountUser): HTMLDivElement {
  return h(
    'div',
    { class: 'mh-account-menu__header' },
    createAccountAvatar(user, 'large'),
    h(
      'span',
      { class: 'mh-account-menu__who' },
      h('span', { class: 'mh-account-menu__name' }, user.name),
      user.email ? h('span', { class: 'mh-account-menu__email' }, user.email) : null,
    ),
  );
}

/** The menu's entries: the app's items, then a separator and the sign-out link. */
export function accountMenuEntries(items: readonly AccountMenuItem[] = [], signOut?: { href: string; label?: string }): MenuEntry[] {
  const out: MenuEntry[] = [...items];
  if (signOut) {
    if (out.length) out.push({ separator: true });
    out.push({ value: ACCOUNT_SIGN_OUT, label: signOut.label ?? 'Sign out', icon: mdiLogout, href: signOut.href });
  }
  return out;
}

/**
 * Attaches the account menu to a button that already has the avatar markup (`createAccountMenu` builds both; the
 * React binding renders the button itself).
 */
export function attachAccountMenu(
  anchor: HTMLElement,
  options: Omit<AccountMenuOptions, 'label'>,
): { menu: MenuHandle; setUser(user: AccountUser | null): void; setItems(items: readonly AccountMenuItem[]): void; destroy(): void } {
  let items = options.items ?? [];
  const menu = createMenu({
    anchor,
    items: accountMenuEntries(items, options.signOut),
    header: options.user ? createAccountHeader(options.user) : undefined,
    placement: options.placement ?? 'bottom-end',
    onSelect: options.onSelect,
  });
  menu.el.classList.add('mh-account-menu__menu');
  return {
    menu,
    setUser: (user) => menu.setHeader(user ? createAccountHeader(user) : null),
    setItems(next) {
      items = next;
      menu.setItems(accountMenuEntries(items, options.signOut));
    },
    destroy: () => menu.destroy(),
  };
}

/**
 * `.mh-account-menu`: who is signed in, as an avatar button for the title bar (`.mh-app-shell__actions`). The
 * button shows the picture, or initials on a colour picked from the name (`.mh-avatar--tone-N`) when there is no
 * picture or it fails to load; `--empty` with a person icon while the user is unknown. It opens a `.mh-menu`
 * (`__menu`) with a `__header` (avatar, `__name`, `__email`), the app's items and a sign-out link, with the
 * menu-button keyboard: Enter, Space or Down opens on the first item, Up on the last, Escape closes back.
 */
export function createAccountMenu(options: AccountMenuOptions): AccountMenuHandle {
  const label = options.label ?? 'Account';
  const el = h('button', { type: 'button', class: 'mh-account-menu' });
  const paint = (user: AccountUser | null): void => {
    el.setAttribute('aria-label', accountMenuLabel(user, label));
    el.title = user ? (user.email ? `${user.name} (${user.email})` : user.name) : label;
    el.replaceChildren(createAccountAvatar(user));
  };
  paint(options.user);
  const attached = attachAccountMenu(el, options);
  return {
    el,
    menu: attached.menu,
    setUser(user) {
      paint(user);
      attached.setUser(user);
    },
    setItems: attached.setItems,
    destroy: attached.destroy,
  };
}
