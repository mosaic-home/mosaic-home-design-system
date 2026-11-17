# Getting started

Mosaic Home is a set of themes, tokens and components for screens around a home: wall tablets, phones, watches and
TVs. This page takes you from an empty project to a themed control in a few minutes.

## 1. Install

```sh
npm install @mosaic-home/design-system @mdi/js
```

`@mdi/js` holds the icon paths you pass to components. React is optional; the React components need React 18 or
newer in your project.

Using an AI coding agent? Give it the design system's own skill, with every component's options and examples:

```sh
npx skills add mosaic-home/mosaic-home-design-system
```

## 2. Load the styles

Import everything, or only the groups you use. Each group brings the theme variables and the groups it builds on.

```ts
import '@mosaic-home/design-system/style.css';     // everything, about 70 KB gzipped
// or
import '@mosaic-home/design-system/css/actions';   // buttons only, about 5 KB
import '@mosaic-home/design-system/css/home';      // home controls, with what they need
```

The groups are `foundations`, `actions`, `choice-inputs`, `text-inputs`, `pickers`, `navigation`, `overlays`,
`feedback`, `data-display`, `charts`, `media`, `layout` and `home`. The component gallery shows each component's
group in its code sample.

## 3. Pick a theme

The quickest way is an attribute on `<html>`:

```html
<html data-mh-theme="auto" data-mh-device="tablet">
  <body class="mh-canvas">…</body>
</html>
```

- **Themes:** `midnight`, `daylight`, `nightstand`, `contrast`, or `auto` (midnight when the system is dark,
  daylight when it is light).
- **Device classes:** `wearable`, `phone` (the default), `tablet`, `tv`. They set the type scale, spacing, radii
  and touch targets.
- `mh-canvas` paints the theme's background on the page.

For more control (a named accent, different corners or density), apply the theme from code:

```ts
import { applyTheme } from '@mosaic-home/design-system/web';

applyTheme('daylight', { deviceClass: 'tablet', accent: 'teal', character: { corners: 'soft', density: 'compact' } });
```

## 4. Add a component

Vanilla TypeScript: every component is a `create…` function that returns a handle with its element and setters.

```ts
import '@mosaic-home/design-system/css/actions';
import { createButton } from '@mosaic-home/design-system/web';
import { mdiPower } from '@mdi/js';

const button = createButton({ label: 'Turn on', icon: mdiPower, onClick: () => button.setLoading(true) });
document.body.append(button.el);
```

React: the same components with the same markup, as controlled components.

```tsx
import '@mosaic-home/design-system/css/actions';
import { Button, ThemeProvider } from '@mosaic-home/design-system/react';
import { mdiPower } from '@mdi/js';

export function App() {
  return (
    <ThemeProvider theme="midnight" deviceClass="phone">
      <Button icon={mdiPower}>Turn on</Button>
    </ThemeProvider>
  );
}
```

## 5. Icons

Icons are [Material Design Icons](https://pictogrammers.com/library/mdi/) paths from `@mdi/js`. Pass a path
(`icon: mdiPower`), or import the short names once and write `icon: 'power'`:

```ts
import '@mosaic-home/design-system/icons';
```

## 6. Account, apps and shared preferences

A family of apps can share one title bar and one set of preferences: who is signed in, a switcher to the other
apps, and the look a person picked, the same in every app and on every device.

**The title bar.** Put an app switcher and an account menu in the app shell's `actions`, switcher first:

```ts
import { mdiPaletteOutline } from '@mdi/js';
import { createAccountMenu, createAppShell, createAppSwitcher } from '@mosaic-home/design-system/web';

const account = createAccountMenu({
  user: null, // unknown while loading: a neutral avatar
  items: [{ value: 'appearance', label: 'Appearance', icon: mdiPaletteOutline, href: '#appearance' }],
  signOut: { href: '/sign-out' }, // a plain link: your app decides where signing out goes
});
const apps = createAppSwitcher({
  apps: [
    { id: 'notes', label: 'Notes', href: 'https://notes.example.org/' },
    { id: 'lists', label: 'Lists', href: 'https://lists.example.org/' },
  ],
  current: 'notes',
});
document.body.append(createAppShell({ title: 'Notes', actions: [apps.el, account.el] }).el);

account.setUser({ name: 'Sam Lee', email: 'sam@example.org', pictureUrl: 'https://…/sam.png' });
```

The avatar shows the picture (loaded without a referrer), or the initials on a colour picked from the name when
there is no picture or it fails to load. React: `<AppSwitcher apps={…} current="notes" />` and
`<AccountMenu user={me} items={…} signOut={{ href: '/sign-out' }} />`.

**Shared preferences.** A preference store keeps the values on the device (so the first paint uses the last look
and the app works offline) and, when you give it one, in a `PreferenceStorage` of your own: two calls to your
server. The newer `updatedAt` wins when the two differ; a save that fails is retried with the next change.

```ts
import { bindAppearance, createAppearanceSettings, createPreferenceStore, type PreferenceStorage } from '@mosaic-home/design-system/web';

const storage: PreferenceStorage = {
  async load() {
    const r = await fetch('/api/preferences'); // { values, updatedAt }, or { values: {}, updatedAt: 0 }
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    return r.json();
  },
  async save(values, updatedAt) {
    const r = await fetch('/api/preferences', {
      method: 'PUT',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ values, updatedAt }),
    });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
  },
};

const store = createPreferenceStore({ key: 'my-app.preferences', storage });
bindAppearance(store, document.documentElement, { deviceClass: 'auto' }); // the chosen look on <html>; follows the
// system's dark or light while none is chosen, and the viewport (phone below 640 px, tablet from it)
settingsPage.append(createAppearanceSettings({ store }).el);
```

The look lives under the `appearance` key as `{ look, corners, density }` (each null for "as it comes");
`normaliseAppearance` and `resolveAppearance` in `/tokens` read it anywhere, React Native included. Keep your own
keys next to it, prefixed with your app's name (`notes.sort`), so apps sharing the storage don't collide. Without
`storage`, the store keeps the values on this device only. React: `usePreferences(store)`,
`useAppearance(store)`, `<AppearanceSettings store={store} />`, and `bindAppearance(store)` in an effect.

## 7. Make it yours

- **The component gallery** shows every component in every theme, with copyable TypeScript and React code.
- **The theme studio** builds a theme of your own from a few colours and a character, checks its contrast and
  exports it as a theme file (load it with `validateTheme` and `applyTheme`) or as CSS.
- **Tokens** (`@mosaic-home/design-system/tokens`) give you the same colours and sizes as plain data, for canvas
  drawing, charts or another platform. See [the token format](tokens.md).

## Good to know

- Every value comes from `--mh-*` CSS variables, so your own CSS can use them too:
  `border-radius: var(--mh-radius-lg); color: var(--mh-text-muted);`.
- Home components take plain data and callbacks. They don't talk to any home-automation server themselves; your app
  passes the state in and acts on the callbacks.
- Built-in text is English. Components that show text of their own take a `labels` option to translate it.
