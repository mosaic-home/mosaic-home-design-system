import { useEffect } from 'react';
import { AppearanceSettings, bindAppearance, createPreferenceStore, useAppearance } from '@mosaic-home/design-system/react';

// Without storage the choice stays on this device; pass one to share it (see the web example).
const store = createPreferenceStore({ key: 'my-app.preferences' });

export function AppearanceSettingsExample() {
  // Applies the chosen look to <html> and follows the system's dark or light scheme while none is chosen.
  useEffect(() => bindAppearance(store), []);
  const appearance = useAppearance(store);
  return (
    <>
      <p>{appearance.look ? `Look: ${appearance.look}` : 'Following the system'}</p>
      <AppearanceSettings store={store} />
    </>
  );
}
