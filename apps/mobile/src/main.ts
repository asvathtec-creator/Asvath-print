import { bootstrapApplication } from '@angular/platform-browser';
import { App } from './app/app';
import { appConfig } from './app/app.config';

bootstrapApplication(App, appConfig).catch((err: unknown) => {
  // Falha de arranque (por exemplo config.json inválido): mostra uma mensagem legível em vez de um ecrã em branco.
  const message = err instanceof Error ? err.message : 'Erro desconhecido.';
  const box = document.createElement('div');
  box.setAttribute('role', 'alert');
  box.style.cssText = 'font:16px/1.5 system-ui,sans-serif;padding:24px;color:#b3261e';
  box.textContent = `Não foi possível iniciar a aplicação. ${message}`;
  document.body.replaceChildren(box);
});
