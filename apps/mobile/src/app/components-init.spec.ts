import { Type } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { ApiService } from './core/api.service';
import { AuthService } from './core/auth.service';
import { ConfigService } from './core/config.service';
import { MetaService } from './core/meta.service';
import { provideIonicAngular } from './core/ionic';
import { App } from './app';
import { AccountPage } from './pages/account';
import { DevicesPage } from './pages/devices';
import { AppBar } from './pages/header';
import { HistoryPage } from './pages/history';
import { LoginPage } from './pages/login';
import { SummaryPage } from './pages/summary';
import { TabsPage } from './pages/tabs';
import { AsvChip } from './ui/chip';
import { AsvIcon } from './ui/icon';
import { AsvLogo } from './ui/logo';
import { AsvState } from './ui/state';

/**
 * Defesa contra um defeito já visto no Vitest do Windows: um campo da classe inicializado a partir de um import
 * chegava `undefined` ao template. Constrói cada componente (sem ciclo de vida) e falha se QUALQUER campo for `undefined`.
 * LISTA EXAUSTIVA: scripts/components-coverage.test.js (npm test, na raiz) falha se um componente novo não estiver aqui.
 */
const COMPONENTS: Array<[string, Type<unknown>]> = [
  ['App', App], ['AccountPage', AccountPage], ['DevicesPage', DevicesPage], ['AppBar', AppBar], ['HistoryPage', HistoryPage], ['LoginPage', LoginPage],
  ['SummaryPage', SummaryPage], ['TabsPage', TabsPage], ['AsvChip', AsvChip], ['AsvIcon', AsvIcon], ['AsvLogo', AsvLogo], ['AsvState', AsvState],
];

function undefinedFields(instance: object): string[] {
  return Object.getOwnPropertyNames(instance).filter((k) => (instance as Record<string, unknown>)[k] === undefined);
}

describe('componentes (app): nenhum campo da instância chega undefined (constantes importadas)', () => {
  for (const [name, type] of COMPONENTS) {
    it(name, () => {
      TestBed.configureTestingModule({
        imports: [type],
        providers: [provideRouter([]), provideIonicAngular(), { provide: ApiService, useValue: {} }, { provide: AuthService, useValue: {} }, { provide: MetaService, useValue: {} }, { provide: ConfigService, useValue: {} }],
      });
      const fixture = TestBed.createComponent(type);
      expect(undefinedFields(fixture.componentInstance as object)).toEqual([]);
    });
  }

  it('o próprio detetor funciona: apanha um campo inicializado com um valor undefined', () => {
    expect(undefinedFields({ ok: 1, roleLabel: undefined })).toEqual(['roleLabel']);
  });
});
