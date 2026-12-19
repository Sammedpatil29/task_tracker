import { bootstrapApplication } from '@angular/platform-browser';
import { appConfig } from './app/app.config';
import { AppComponent } from './app/app.component';
import { registerAppIcons } from './app/app-icons';

import { Capacitor } from '@capacitor/core';
import { OtaKit } from '@otakit/capacitor-updater';

// Register bundled Ionicons vector icon set (100% offline-ready)
registerAppIcons();

// Confirm healthy bundle load to OtaKit IMMEDIATELY before angular bootstrap
if (Capacitor.isNativePlatform()) {
  OtaKit.notifyAppReady().then(() => {
    console.log('✅ [OtaKit] Immediate notifyAppReady confirmed in main.ts');
  }).catch((err) => {
    console.warn('[OtaKit] Early notifyAppReady warning:', err);
  });
}

bootstrapApplication(AppComponent, appConfig)
  .catch((err) => console.error(err));
