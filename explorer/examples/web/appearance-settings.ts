import { bindAppearance, createAppearanceSettings, createPreferenceStore, type PreferenceStorage } from '@mosaic-home/design-system/web';

// Your server keeps one set of preferences per person, so every app and device shares them.
const storage: PreferenceStorage = {
  async load() {
    const r = await fetch('/api/preferences');
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    return (await r.json()) as { values: Record<string, unknown>; updatedAt: number };
  },
  async save(values, updatedAt) {
    const r = await fetch('/api/preferences', { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ values, updatedAt }) });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
  },
};

// The device copy paints the last look at once; storage catches up when it loads.
const store = createPreferenceStore({ key: 'my-app.preferences', storage });
bindAppearance(store);

document.body.append(createAppearanceSettings({ store }).el);
