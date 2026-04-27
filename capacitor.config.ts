import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.dewakoding.printerdemo',
  appName: 'Bluetooth Thermal Printer Demo',
  webDir: 'dist',
  android: {
    allowMixedContent: false,
  },
};

export default config;
