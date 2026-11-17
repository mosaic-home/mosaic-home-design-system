import { mdiCog } from '@mdi/js';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { avatarTone } from '../data-display/avatar.ts';
import { createAccountMenu } from './accountMenu.ts';
import { appGridMove, createAppSwitcher, type AppLink } from './appSwitcher.ts';

const key = (el: Element, k: string): void => {
  el.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true }));
};

beforeEach(() => document.body.replaceChildren());

const SAM = { name: 'Sam Lee', email: 'sam@example.org', pictureUrl: 'https://images.example.org/sam.png' };

describe('createAccountMenu', () => {
  it('shows the picture without a referrer, over the initials', () => {
    const { el } = createAccountMenu({ user: SAM });
    const img = el.querySelector('img')!;
    expect(img.getAttribute('referrerpolicy')).toBe('no-referrer');
    expect(img.getAttribute('src')).toBe(SAM.pictureUrl);
    expect(img.alt).toBe('');
    expect(el.querySelector('.mh-avatar__initials')!.textContent).toBe('SL');
    expect(el.getAttribute('aria-label')).toBe('Account: Sam Lee');
  });

  it('falls back to initials on a colour from the name when the picture fails or is missing', () => {
    const { el } = createAccountMenu({ user: SAM });
    const avatar = el.querySelector('.mh-avatar')!;
    expect(avatar.classList.contains(`mh-avatar--tone-${avatarTone('Sam Lee')}`)).toBe(true);
    el.querySelector('img')!.dispatchEvent(new Event('error'));
    expect(el.querySelector('img')!.hidden).toBe(true);
    const bare = createAccountMenu({ user: { name: 'Alex' } }).el;
    expect(bare.querySelector('img')).toBeNull();
    expect(bare.querySelector('.mh-avatar__initials')!.textContent).toBe('A');
    // The same name always gets the same colour.
    expect(createAccountMenu({ user: { name: 'Sam Lee' } }).el.querySelector('.mh-avatar')!.className).toBe(avatar.className);
  });

  it('shows a neutral avatar while the user is unknown, then the user', () => {
    const menu = createAccountMenu({ user: null, signOut: { href: '/sign-out' } });
    expect(menu.el.getAttribute('aria-label')).toBe('Account');
    expect(menu.el.querySelector('.mh-account-menu__avatar--empty .mh-icon')).not.toBeNull();
    menu.setUser(SAM);
    expect(menu.el.getAttribute('aria-label')).toBe('Account: Sam Lee');
    document.body.append(menu.el);
    menu.el.click();
    expect(menu.menu.el.querySelector('.mh-account-menu__name')!.textContent).toBe('Sam Lee');
    expect(menu.menu.el.querySelector('.mh-account-menu__email')!.textContent).toBe('sam@example.org');
  });

  it('follows the menu-button pattern', () => {
    const picked: string[] = [];
    const menu = createAccountMenu({
      user: SAM,
      items: [{ value: 'settings', label: 'Settings', icon: mdiCog }, { separator: true }, { value: 'help', label: 'Help', href: '/help' }],
      signOut: { href: '/sign-out?next=%2F' },
      onSelect: (v) => picked.push(v),
    });
    document.body.append(menu.el);
    const button = menu.el;
    expect(button.getAttribute('aria-haspopup')).toBe('menu');
    expect(button.getAttribute('aria-expanded')).toBe('false');

    key(button, 'ArrowDown');
    const list = menu.menu.el;
    expect(button.getAttribute('aria-expanded')).toBe('true');
    expect(button.getAttribute('aria-controls')).toBe(list.id);
    expect(list.getAttribute('role')).toBe('menu');
    const items = [...list.querySelectorAll<HTMLElement>('[role="menuitem"]')];
    expect(items.map((i) => i.textContent)).toEqual(['Settings', 'Help', 'Sign out']);
    expect(document.activeElement).toBe(items[0]);
    expect(list.querySelector('.mh-account-menu__header')!.getAttribute('role')).toBe('none');

    key(document.activeElement!, 'ArrowDown');
    expect(document.activeElement).toBe(items[1]);
    key(document.activeElement!, 'End');
    expect(document.activeElement).toBe(items[2]);
    key(document.activeElement!, 'ArrowDown');
    expect(document.activeElement).toBe(items[0]);
    key(document.activeElement!, 's');
    expect(document.activeElement).toBe(items[2]);

    // Sign out is a plain link the app chose.
    const signOut = items[2] as HTMLAnchorElement;
    expect(signOut.tagName).toBe('A');
    expect(signOut.getAttribute('href')).toBe('/sign-out?next=%2F');

    key(document.activeElement!, 'Escape');
    expect(button.getAttribute('aria-expanded')).toBe('false');
    expect(document.activeElement).toBe(button);
    expect(list.isConnected).toBe(false);

    key(button, 'ArrowUp');
    expect(document.activeElement).toBe(menu.menu.el.querySelectorAll('[role="menuitem"]')[2]);
    (menu.menu.el.querySelector('[data-value="settings"]') as HTMLElement).click();
    expect(picked).toEqual(['settings']);
    expect(menu.menu.isOpen()).toBe(false);
  });

  it('keeps the focus in an open menu when the user arrives', () => {
    const menu = createAccountMenu({ user: null, items: [{ value: 'a', label: 'A' }], signOut: { href: '/out' } });
    document.body.append(menu.el);
    key(menu.el, 'ArrowDown');
    const first = document.activeElement;
    menu.setUser(SAM);
    expect(document.activeElement).toBe(first);
    expect(menu.menu.el.firstElementChild!.classList.contains('mh-account-menu__header')).toBe(true);
    menu.setUser(null);
    expect(menu.menu.el.querySelector('.mh-account-menu__header')).toBeNull();
    expect(document.activeElement).toBe(first);
  });

  it('chooses a link item with Space', () => {
    const menu = createAccountMenu({ user: SAM, signOut: { href: '#signed-out' } });
    document.body.append(menu.el);
    menu.el.click();
    const link = menu.menu.el.querySelector<HTMLAnchorElement>('a[role="menuitem"]')!;
    const clicked = vi.fn((e: Event) => e.preventDefault());
    link.addEventListener('click', clicked);
    key(link, ' ');
    expect(clicked).toHaveBeenCalledTimes(1);
  });

  it('replaces the app items, keeping sign out last', () => {
    const menu = createAccountMenu({ user: SAM, items: [{ value: 'a', label: 'A' }], signOut: { href: '/out', label: 'Log out' } });
    menu.setItems([{ value: 'b', label: 'B' }, { value: 'c', label: 'C' }]);
    document.body.append(menu.el);
    menu.el.click();
    expect([...menu.menu.el.querySelectorAll('[role="menuitem"]')].map((i) => i.textContent)).toEqual(['B', 'C', 'Log out']);
    expect(menu.menu.el.querySelectorAll('[role="separator"]')).toHaveLength(1);
  });
});

const APPS: AppLink[] = [
  { id: 'home', label: 'Home', href: '/home/', icon: mdiCog, description: 'Rooms and devices' },
  { id: 'money', label: 'Money', href: 'https://money.example.org/', iconUrl: 'https://money.example.org/icon.png' },
  { id: 'lists', label: 'Lists', href: '/lists/' },
  { id: 'notes', label: 'Notes', href: '/notes/' },
];

describe('createAppSwitcher', () => {
  it('opens a popover of app tiles from a labelled button and marks the current app', () => {
    const sw = createAppSwitcher({ apps: APPS, current: 'lists' });
    document.body.append(sw.el);
    expect(sw.el.getAttribute('aria-label')).toBe('Apps');
    expect(sw.el.getAttribute('aria-haspopup')).toBe('dialog');
    sw.el.click();
    expect(sw.el.getAttribute('aria-expanded')).toBe('true');
    const panel = sw.popover.el;
    expect(panel.getAttribute('role')).toBe('dialog');
    expect(panel.getAttribute('aria-label')).toBe('Apps');
    const tiles = [...panel.querySelectorAll<HTMLAnchorElement>('.mh-app-switcher__tile')];
    expect(tiles.map((t) => t.getAttribute('href'))).toEqual(['/home/', 'https://money.example.org/', '/lists/', '/notes/']);
    expect(tiles.map((t) => t.getAttribute('aria-current'))).toEqual([null, null, 'page', null]);
    expect(tiles.every((t) => !t.target)).toBe(true);
    expect(tiles[0]!.querySelector('.mh-app-switcher__description')!.textContent).toBe('Rooms and devices');
    expect(tiles[0]!.querySelector('svg')).not.toBeNull();
    expect(tiles[1]!.querySelector('img')!.getAttribute('referrerpolicy')).toBe('no-referrer');
    expect(tiles[2]!.querySelector('.mh-app-switcher__letter')!.textContent).toBe('L');
    expect(document.activeElement).toBe(tiles[0]);
    sw.setCurrent('home');
    expect(panel.querySelector('[aria-current="page"]')!.getAttribute('data-id')).toBe('home');
  });

  it('shows the first letter when an app image fails', () => {
    const sw = createAppSwitcher({ apps: APPS });
    const img = sw.popover.body.querySelector('img')!;
    img.dispatchEvent(new Event('error'));
    const icon = sw.popover.body.querySelectorAll('.mh-app-switcher__icon')[1]!;
    expect(icon.querySelector('img')).toBeNull();
    expect(icon.textContent).toBe('M');
    expect(icon.className).toContain('mh-app-switcher__icon--tone-');
  });

  it('moves across the grid with the arrow keys and closes back to the button', () => {
    const sw = createAppSwitcher({ apps: APPS });
    document.body.append(sw.el);
    key(sw.el, 'ArrowDown');
    const tiles = [...sw.popover.el.querySelectorAll<HTMLElement>('.mh-app-switcher__tile')];
    expect(document.activeElement).toBe(tiles[0]);
    key(document.activeElement!, 'ArrowRight');
    expect(document.activeElement).toBe(tiles[1]);
    key(document.activeElement!, 'ArrowDown');
    expect(document.activeElement).toBe(tiles[1]); // nothing below in a 3-column grid of 4
    key(document.activeElement!, 'ArrowLeft');
    key(document.activeElement!, 'ArrowDown');
    expect(document.activeElement).toBe(tiles[3]);
    key(document.activeElement!, 'Home');
    expect(document.activeElement).toBe(tiles[0]);
    key(document.activeElement!, 'End');
    expect(document.activeElement).toBe(tiles[3]);
    key(document.activeElement!, 'Escape');
    expect(sw.popover.isOpen()).toBe(false);
    expect(document.activeElement).toBe(sw.el);
    key(sw.el, 'ArrowUp');
    expect(document.activeElement).toBe(tiles[3]);
  });

  it('computes grid moves', () => {
    expect(appGridMove('ArrowRight', 2, 3, 3)).toBe(2);
    expect(appGridMove('ArrowUp', 4, 6, 3)).toBe(1);
    expect(appGridMove('ArrowDown', 1, 6, 3)).toBe(4);
    expect(appGridMove('Enter', 0, 6, 3)).toBe(-1);
  });

  it('replaces the apps', () => {
    const sw = createAppSwitcher({ apps: APPS });
    sw.setApps(APPS.slice(0, 2));
    expect(sw.popover.body.querySelectorAll('.mh-app-switcher__tile')).toHaveLength(2);
    expect(sw.popover.body.querySelector<HTMLElement>('.mh-app-switcher__grid')!.style.getPropertyValue('--_cols')).toBe('2');
    sw.setApps([]);
    expect(sw.popover.body.textContent).toBe('No apps');
  });
});
