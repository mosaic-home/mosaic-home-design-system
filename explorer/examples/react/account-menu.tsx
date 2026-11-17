import { useEffect, useState } from 'react';
import { mdiCogOutline, mdiPaletteOutline } from '@mdi/js';
import { AccountMenu, AppShell, AppSwitcher, type AccountUser } from '@mosaic-home/design-system/react';

const APPS = [
  { id: 'notes', label: 'Notes', href: '/notes/' },
  { id: 'lists', label: 'Lists', href: '/lists/' },
];
const ITEMS = [
  { value: 'settings', label: 'Settings', icon: mdiCogOutline },
  { value: 'appearance', label: 'Appearance', icon: mdiPaletteOutline, href: '#appearance' },
];

export function AccountMenuExample() {
  // null until the app knows who is signed in: a neutral avatar.
  const [me, setMe] = useState<AccountUser | null>(null);
  useEffect(() => {
    void fetch('/api/me')
      .then((r) => (r.ok ? (r.json() as Promise<AccountUser>) : null))
      .then(setMe);
  }, []);
  return (
    <AppShell
      title="Notes"
      actions={
        <>
          <AppSwitcher apps={APPS} current="notes" />
          <AccountMenu user={me} items={ITEMS} signOut={{ href: '/sign-out' }} onSelect={(value) => value === 'settings' && (location.hash = '#settings')} />
        </>
      }
    >
      <p>Signed in as {me?.name ?? '…'}</p>
    </AppShell>
  );
}
