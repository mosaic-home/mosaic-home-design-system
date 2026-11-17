import { act, type ReactElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createAccountMenu, createAppearanceSettings, createAppSwitcher, createPreferenceStore, updateAppearance, type PreferenceStore } from '../web/index.ts';
import { AccountMenu, AppearanceSettings, AppSwitcher, useAppearance, usePreferences } from './index.ts';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const ID_REFS = new Set(['aria-controls', 'aria-labelledby', 'aria-describedby']);

/** Tag, classes, role, ARIA, `hidden`, `tabindex` and own text of every element, in document order (ids as positions). */
function shape(root: Element): string[] {
  const all = [root, ...root.querySelectorAll('*')];
  const at = new Map(all.filter((el) => el.id).map((el) => [el.id, all.indexOf(el)]));
  const keep = (name: string): boolean =>
    name === 'class' || name === 'role' || name === 'hidden' || name === 'tabindex' || name === 'href' || name === 'referrerpolicy' || name === 'data-look' || name.startsWith('aria-');
  return all.map((el) => {
    const attrs = Array.from(el.attributes)
      .filter((a) => keep(a.name))
      .map((a) => `${a.name}=${ID_REFS.has(a.name) ? a.value.split(' ').map((ref) => `#${at.get(ref) ?? '?'}`).join(' ') : a.value}`)
      .sort();
    const text = Array.from(el.childNodes)
      .filter((n) => n.nodeType === 3)
      .map((n) => n.textContent)
      .join('');
    return `${el.tagName.toLowerCase()} ${attrs.join(' ')} ${text}`.trim();
  });
}

let host: HTMLElement;
let root: Root;
let store: PreferenceStore;
beforeEach(() => {
  localStorage.clear();
  document.body.replaceChildren();
  host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
  store = createPreferenceStore({ key: 'test.react' });
  vi.stubGlobal('matchMedia', () => ({ matches: true, addEventListener() {}, removeEventListener() {} }));
});
afterEach(async () => {
  await act(async () => root.unmount());
  store.destroy();
  vi.unstubAllGlobals();
});

async function mount(node: ReactElement): Promise<Element> {
  await act(async () => root.render(node));
  return host.firstElementChild!;
}

const SAM = { name: 'Sam Lee', email: 'sam@example.org', pictureUrl: 'https://images.example.org/sam.png' };
const APPS = [
  { id: 'home', label: 'Home', href: '/home/', description: 'Rooms' },
  { id: 'lists', label: 'Lists', href: '/lists/' },
];

describe('account, apps and appearance parity', () => {
  it('AccountMenu', async () => {
    const items = [{ value: 'settings', label: 'Settings' }];
    const r = await mount(<AccountMenu user={SAM} items={items} signOut={{ href: '/out' }} />);
    const w = createAccountMenu({ user: SAM, items, signOut: { href: '/out' } });
    expect(shape(r)).toEqual(shape(w.el));
    const empty = createAccountMenu({ user: null }).el;
    expect(shape(await mount(<AccountMenu user={null} />))).toEqual(shape(empty));
    expect(shape(await mount(<AccountMenu user={{ name: 'Alex' }} label="Profile" />))).toEqual(shape(createAccountMenu({ user: { name: 'Alex' }, label: 'Profile' }).el));
  });

  it('AccountMenu opens the same menu, follows the user and falls back to initials', async () => {
    const picked: string[] = [];
    const r = (await mount(<AccountMenu user={null} items={[{ value: 'settings', label: 'Settings' }]} signOut={{ href: '/out' }} onSelect={(v) => picked.push(v)} />)) as HTMLElement;
    await act(async () => r.click());
    const menu = document.querySelector('.mh-account-menu__menu')!;
    expect(menu.querySelector('.mh-account-menu__header')).toBeNull();
    await act(async () => root.render(<AccountMenu user={SAM} items={[{ value: 'settings', label: 'Settings' }]} signOut={{ href: '/out' }} onSelect={(v) => picked.push(v)} />));
    expect(r.getAttribute('aria-label')).toBe('Account: Sam Lee');
    expect(document.querySelector('.mh-account-menu__menu .mh-account-menu__name')!.textContent).toBe('Sam Lee');
    // The open menu kept its focus through the new user and the re-render.
    expect(document.activeElement).toBe(menu.querySelector('[data-value="settings"]'));
    const reactShape = shape(menu);
    await act(async () => (menu.querySelector('[data-value="settings"]') as HTMLElement).click());
    expect(picked).toEqual(['settings']);
    expect(menu.isConnected).toBe(false);
    const web = createAccountMenu({ user: SAM, items: [{ value: 'settings', label: 'Settings' }], signOut: { href: '/out' } });
    document.body.append(web.el);
    web.el.click();
    expect(shape(web.menu.el)).toEqual(reactShape);
    web.menu.close();

    const img = r.querySelector('img')!;
    expect(img.getAttribute('referrerpolicy')).toBe('no-referrer');
    await act(async () => img.dispatchEvent(new Event('error')));
    expect(r.querySelector('img')!.hidden).toBe(true);
    expect(r.querySelector('.mh-avatar__initials')!.textContent).toBe('SL');
  });

  it('AppSwitcher', async () => {
    const r = (await mount(<AppSwitcher apps={APPS} current="lists" />)) as HTMLElement;
    const w = createAppSwitcher({ apps: APPS, current: 'lists' });
    expect(shape(r)).toEqual(shape(w.el));
    await act(async () => r.click());
    const panel = document.querySelector('.mh-app-switcher__popover')!;
    const reactShape = shape(panel);
    await act(async () => panel.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })));
    expect(panel.isConnected).toBe(false);
    document.body.append(w.el);
    w.el.click();
    expect(shape(w.popover.el)).toEqual(reactShape);
    w.popover.close();
    await act(async () => root.render(<AppSwitcher apps={[...APPS]} current="home" />));
    await act(async () => r.click());
    const current = document.querySelectorAll('.mh-app-switcher__popover [aria-current="page"]');
    expect([...current].map((t) => t.getAttribute('data-id'))).toEqual(['home']);
  });

  it('AppearanceSettings', async () => {
    updateAppearance(store, { look: 'forest', corners: 'square' });
    const r = await mount(<AppearanceSettings store={store} />);
    const w = createAppearanceSettings({ store });
    expect(shape(r)).toEqual(shape(w.el));
    // Checked state and the local themes match too.
    const checked = (el: Element): string[] => [...el.querySelectorAll<HTMLInputElement>('input:checked')].map((i) => i.value);
    expect(checked(r)).toEqual(checked(w.el));
    expect(checked(r)).toEqual(['square', 'look', 'forest']);
    expect(r.querySelector<HTMLElement>('[data-look="ink"] .mh-look-card__scope')!.dataset.mhCorners).toBe('square');
  });

  it('AppearanceSettings writes to the store', async () => {
    const r = await mount(<AppearanceSettings store={store} />);
    await act(async () => r.querySelector<HTMLInputElement>('.mh-look-card__input[value="mint"]')!.click());
    expect(store.get().appearance).toEqual({ look: 'mint', corners: null, density: null });
    expect(r.querySelector<HTMLInputElement>('.mh-look-card__input[value="mint"]')!.checked).toBe(true);
    await act(async () => r.querySelector<HTMLButtonElement>('.mh-appearance-settings__reset')!.click());
    expect(r.querySelector<HTMLInputElement>('.mh-look-card__input[value="system"]')!.checked).toBe(true);
  });

  it('usePreferences and useAppearance follow the store', async () => {
    const seen: string[] = [];
    function Probe() {
      const values = usePreferences(store);
      const appearance = useAppearance(store);
      seen.push(`${String(values.n ?? '-')} ${appearance.look ?? 'system'}`);
      return null;
    }
    await mount(<Probe />);
    await act(async () => store.set({ n: 1 }));
    await act(async () => updateAppearance(store, { look: 'ink' }));
    expect(seen).toEqual(['- system', '1 system', '1 ink']);
  });
});
