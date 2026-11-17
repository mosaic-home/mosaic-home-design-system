import { mdiCogOutline, mdiPaletteOutline } from '@mdi/js';
import { createAccountMenu, createAppShell, createAppSwitcher, type AccountUser } from '@mosaic-home/design-system/web';

// Unknown until the app has asked who is signed in: a neutral avatar.
const account = createAccountMenu({
  user: null,
  items: [
    { value: 'settings', label: 'Settings', icon: mdiCogOutline },
    { value: 'appearance', label: 'Appearance', icon: mdiPaletteOutline, href: '#appearance' },
  ],
  // A plain link: the app decides where signing out goes.
  signOut: { href: '/sign-out' },
  onSelect: (value) => {
    if (value === 'settings') location.hash = '#settings';
  },
});

const apps = createAppSwitcher({
  apps: [
    { id: 'notes', label: 'Notes', href: '/notes/' },
    { id: 'lists', label: 'Lists', href: '/lists/' },
  ],
  current: 'notes',
});

const shell = createAppShell({ title: 'Notes', actions: [apps.el, account.el] });
document.body.append(shell.el);

// The picture loads without a referrer; initials on the name's colour show when there is none or it fails.
const me = (await fetch('/api/me').then((r) => (r.ok ? r.json() : null))) as AccountUser | null;
account.setUser(me);
