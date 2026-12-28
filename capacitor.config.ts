import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.doselectronics.businessmanager',
  appName: 'Business Manager',
  webDir: '.',
  bundledWebRuntime: false,
  android: { allowMixedContent: false }
};

export default config;
