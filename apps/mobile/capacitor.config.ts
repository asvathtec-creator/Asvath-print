import type { CapacitorConfig } from '@capacitor/cli';

/**
 * Configuração do Capacitor (Android).
 *
 * appId: PROVISÓRIO. Depois de a app ser distribuída, mudar o appId equivale a uma app nova (os utilizadores
 * teriam de instalar outra). Decidir o definitivo ANTES da primeira distribuição real.
 *
 * Origem do WebView (para o CORS do servidor): <androidScheme>://localhost
 *   - produção:      https://localhost   (androidScheme "https")
 *   - desenvolvimento (APK de debug com API em HTTP na rede local): http://localhost (androidScheme "http" + cleartext)
 * O modo de desenvolvimento só é ativado com ASV_ANDROID_DEV=1 ao correr "cap sync"; sem essa variável é sempre produção.
 * Antes de gerar o APK de distribuição corra "npm run check:release" (falha se restar alguma exceção de desenvolvimento).
 */
const dev = process.env['ASV_ANDROID_DEV'] === '1';

const config: CapacitorConfig = {
  appId: 'ao.asvath.printmonitor',
  appName: 'ASVATH Print Monitor',
  webDir: 'dist/mobile/browser',
  server: dev ? { androidScheme: 'http', cleartext: true } : { androidScheme: 'https' },
  android: { allowMixedContent: false },
  plugins: {
    SplashScreen: { launchShowDuration: 900, launchAutoHide: true, backgroundColor: '#0b2a55', showSpinner: false },
  },
};

export default config;
