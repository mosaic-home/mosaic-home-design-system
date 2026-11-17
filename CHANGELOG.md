# Changelog

## 0.2.0

Account, apps and shared preferences: one title bar and one look for a family of apps.

### Added

- **Looks** (`/tokens`): `LOOKS`, 33 ready-made themes (the four built-in ones with their own character, and
  derived ones from Graphite to Rose), each with a `mode` of `dark` or `light`; `lookById`.
- **Appearance** (`/tokens`): `Appearance` (`{ look, corners, density }`, null for "as it comes"),
  `DEFAULT_APPEARANCE`, `normaliseAppearance` (tolerant parse), `resolveAppearance` (the theme to draw, following
  the system's dark or light while no look is chosen), `lookForAppearance`, `appearanceCharacter`,
  `isDefaultAppearance`, `APPEARANCE_CORNERS`, `APPEARANCE_DENSITIES`.
- **Preference store** (`/web`): `createPreferenceStore({ key, storage? })` with a device copy in localStorage, an
  optional `PreferenceStorage` of the app's own (newer `updatedAt` wins, debounced saves, retried after a failure),
  `ready`, `subscribe`, `flush`, and other tabs kept in step.
- `bindAppearance(store, target?, options?)`, `appearanceOf`, `updateAppearance`, `APPEARANCE_KEY` (`/web`). `deviceClass: 'auto'`
  follows the viewport (`phone` below `TABLET_MIN_WIDTH`, 640 px; `tablet` from it); the returned unbind is also an
  `AppearanceBinding` with `setDeviceClass` and `unbind`. `viewportDeviceClass()` reads the same breakpoint.
- **Appearance settings** (`foundations`): `createAppearanceSettings({ store, looks?, labels? })`, the look picker
  with "match the system", corners and spacing; every card drawn in its own theme. In a narrow container the corners
  and spacing controls become full-width grids of equal segments, so nothing clips at 360 px.
- **Account menu** (`layout`): `createAccountMenu({ user, items, signOut, onSelect })`, an avatar button for the
  title bar (picture without a referrer, or initials on a colour from the name) with the account menu.
- **App switcher** (`layout`): `createAppSwitcher({ apps, current })`, a grid button that opens a popover of app
  tiles, the current one marked.
- React: `AccountMenu`, `AppSwitcher`, `AppearanceSettings`, `usePreferences(store)`, `useAppearance(store)`, and
  the store and binding functions re-exported from `/react`.
- A nav rail in the app shell's bottom slot (`navPosition: 'bottom'`, or `'auto'` on phones and watches) lays out as a
  tab bar: one row of equal items, icon above label, a smaller label from six items on, long names ending in an
  ellipsis; the slot gets the surface and a top divider.
- `NavRail` / `createNavRail` take `value: null` (or none) for no current item, and `setValue(null)` clears it.
- Menu items can be links (`href`), and a menu can have a `header` (`setHeader`).

### Changed

- The `foundations` stylesheet now needs `actions` and `choice-inputs`, and `layout` needs `overlays`,
  `navigation` and `data-display` (`css/<group>` brings them in on its own).

### Fixed

- Segmented control labels no longer clip descenders (g, y): the label keeps `overflow: hidden` for ellipsis with a
  taller line box.

## 0.1.0

First release.
