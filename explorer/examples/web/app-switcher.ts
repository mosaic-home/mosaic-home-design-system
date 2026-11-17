import { mdiFormatListChecks, mdiHomeOutline, mdiNoteTextOutline } from '@mdi/js';
import { createAppShell, createAppSwitcher, type AppLink } from '@mosaic-home/design-system/web';

const APPS: AppLink[] = [
  { id: 'home', label: 'Home', href: 'https://home.example.org/', icon: mdiHomeOutline, description: 'Rooms and devices' },
  { id: 'notes', label: 'Notes', href: 'https://notes.example.org/', icon: mdiNoteTextOutline },
  { id: 'lists', label: 'Lists', href: 'https://lists.example.org/', icon: mdiFormatListChecks },
  // An image icon; its first letter shows if it fails to load.
  { id: 'photos', label: 'Photos', href: 'https://photos.example.org/', iconUrl: 'https://photos.example.org/icon.png' },
];

// Plain links in the same tab; this app's tile is marked as the current page.
const apps = createAppSwitcher({ apps: APPS, current: 'notes' });
document.body.append(createAppShell({ title: 'Notes', actions: [apps.el] }).el);

// The list can come from the server later.
apps.setApps(APPS.filter((app) => app.id !== 'photos'));
