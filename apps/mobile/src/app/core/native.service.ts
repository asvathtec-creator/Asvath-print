import { Injectable, inject } from '@angular/core';
import { Router } from '@angular/router';
import { Capacitor } from '@capacitor/core';
import { AuthService } from './auth.service';

/** Rotas "raiz": o botão Voltar do Android minimiza a app em vez de a fechar ou voltar ao login. */
export const ROOT_URLS = ['/login', '/app', '/app/resumo', '/app/historico', '/app/equipamentos', '/app/conta'];

/** Decisão pura do botão Voltar (testável): minimizar nas raízes; senão, voltar atrás. */
export function backAction(url: string, canGoBack: boolean): 'minimize' | 'back' {
  const path = url.split('?')[0].split('#')[0];
  return ROOT_URLS.includes(path) || !canGoBack ? 'minimize' : 'back';
}

/**
 * Comportamento nativo (Android): botão Voltar previsível e verificação da sessão ao retomar a app.
 * Só liga os ouvintes na app nativa; no navegador não faz nada. A sessão NÃO é apagada ao minimizar.
 */
@Injectable({ providedIn: 'root' })
export class NativeService {
  private readonly router = inject(Router);
  private readonly auth = inject(AuthService);

  async init(): Promise<void> {
    if (!Capacitor.isNativePlatform()) return;
    const { App } = await import('@capacitor/app');
    await App.addListener('backButton', ({ canGoBack }) => {
      if (backAction(this.router.url, canGoBack) === 'minimize') void App.minimizeApp();
      else window.history.back();
    });
    await App.addListener('appStateChange', ({ isActive }) => {
      if (isActive) this.auth.checkExpiry();
    });
  }
}
