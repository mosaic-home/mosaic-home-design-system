import { mdiFormatListChecks, mdiHomeOutline, mdiNoteTextOutline } from '@mdi/js';
import { AppShell, AppSwitcher } from '@mosaic-home/design-system/react';

const APPS = [
  { id: 'home', label: 'Home', href: 'https://home.example.org/', icon: mdiHomeOutline, description: 'Rooms and devices' },
  { id: 'notes', label: 'Notes', href: 'https://notes.example.org/', icon: mdiNoteTextOutline },
  { id: 'lists', label: 'Lists', href: 'https://lists.example.org/', icon: mdiFormatListChecks },
];

export function AppSwitcherExample() {
  // Plain links in the same tab; this app's tile is marked as the current page.
  return (
    <AppShell title="Notes" actions={<AppSwitcher apps={APPS} current="notes" />}>
      <p>Press the grid for the other apps.</p>
    </AppShell>
  );
}
