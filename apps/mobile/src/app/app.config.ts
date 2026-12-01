import { registerLocaleData } from '@angular/common';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import localePt from '@angular/common/locales/pt-PT';
import { ApplicationConfig, LOCALE_ID, inject, provideAppInitializer, provideBrowserGlobalErrorListeners, provideZoneChangeDetection } from '@angular/core';
import { provideRouter, RouteReuseStrategy, withComponentInputBinding } from '@angular/router';
import { routes } from './app.routes';
import { AuthService } from './core/auth.service';
import { authInterceptor } from './core/auth.interceptor';
import { ConfigService } from './core/config.service';
import { IonicRouteStrategy, provideIonicAngular } from './core/ionic';
import { NativeService } from './core/native.service';

registerLocaleData(localePt, 'pt-PT');

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    // Angular 21 é "zoneless" por omissão; mantemos o Zone.js (polyfill em angular.json) por prudência com o Ionic: opção documentada pelo Ionic 9.
    provideZoneChangeDetection(),
    { provide: RouteReuseStrategy, useClass: IonicRouteStrategy },
    // mode "md": mesmo aspeto no Android e no navegador.
    provideIonicAngular({ mode: 'md' }),
    provideRouter(routes, withComponentInputBinding()),
    provideHttpClient(withInterceptors([authInterceptor])),
    { provide: LOCALE_ID, useValue: 'pt-PT' },
    // Ordem: configuração (URL da API) -> sessão (armazenamento seguro, assíncrono) -> botão Voltar/ciclo de vida. Só depois arrancam as rotas.
    provideAppInitializer(async () => {
      // inject() só funciona antes do primeiro await.
      const config = inject(ConfigService);
      const auth = inject(AuthService);
      const native = inject(NativeService);
      await config.load();
      await auth.restore();
      await native.init();
    }),
  ],
};
