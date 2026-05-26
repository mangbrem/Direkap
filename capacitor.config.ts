import { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.direkapin.app',
  appName: 'direkapin',
  webDir: 'dist',
  server: {
    androidScheme: 'https'
  }
};

export default config;
