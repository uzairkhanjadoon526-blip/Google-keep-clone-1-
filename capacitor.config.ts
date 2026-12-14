export default {
  appId: 'com.rizar.notes',
  appName: 'Rizar Notes',
  webDir: 'out',
  bundledWebRuntime: false,
  server: {
    url: 'http://192.168.10.11:3000',
    cleartext: true,
  },
  android: {
    buildOptions: {
      keystorePath: undefined,
      keystorePassword: undefined,
      keyAlias: undefined,
      keyPassword: undefined,
    },
  },
  plugins: {
    SplashScreen: {
      launchShowDuration: 2000,
      backgroundColor: '#fbbc04',
      androidSplashResourceName: 'splash',
      androidScaleType: 'CENTER_CROP',
    },
    StatusBar: {
      backgroundColor: '#fbbc04',
    },
  },
};
