import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  // Debe coincidir con applicationId de android/app/build.gradle y el bundleId de iOS
  appId: 'com.inven.easy',
  appName: 'InvenEasy',
  webDir: 'dist',
  server: {
    androidScheme: 'https',
    cleartext: true
  },
  android: {
    // Permite llamar al backend por HTTP (LAN) desde el WebView https://localhost
    allowMixedContent: true
  },
  ios: {
    // Safe area gestionada por el WebView vía CSS (evita doble padding)
    contentInset: 'never',
    scrollEnabled: true,
    // Deja que las insets lleguen al CSS vía env()/var(--safe-area-*)
    backgroundColor: '#fbfaf8'
  },
  plugins: {
    SystemBars: {
      insetsHandling: 'css'
    },
    OtaKit: {
      appId: 'd0d301c7-0741-4cef-b73d-d3a84056ed80',
      appReadyTimeout: 10000,
      launchPolicy: 'shadow',
      resumePolicy: 'shadow',
      checkInterval: 600000
    },
    LocalNotifications: {
      smallIcon: 'ic_stat_icon_config_sample',
      iconColor: '#7c3aed'
    },
    SplashScreen: {
      launchAutoHide: false
    }
  }
};

export default config;
