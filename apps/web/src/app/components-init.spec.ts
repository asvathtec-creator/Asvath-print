import { Type } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { MAT_DIALOG_DATA } from '@angular/material/dialog';
import { provideRouter } from '@angular/router';
import { ApiService } from './core/api.service';
import { AuthService } from './core/auth.service';
import { MetaService } from './core/meta.service';
import { App } from './app';
import { AgentsPage } from './features/agents';
import { ComputersPage } from './features/computers';
import { JobDetailDialog, JobsPage } from './features/jobs';
import { LoginPage } from './features/login';
import { OverviewPage } from './features/overview';
import { PrintersPage } from './features/printers';
import { ReportsPage } from './features/reports';
import { StatsPage } from './features/stats';
import { UsersPage } from './features/users';
import { BarChart } from './shared/bar-chart';
import { AsvChip } from './shared/chip';
import { AsvIcon } from './shared/icon';
import { AsvLogo } from './shared/logo';
import { PageHead } from './shared/page-head';
import { Segmented } from './shared/segmented';
import { Shell } from './shared/shell';
import { StateView } from './shared/state-view';

/**
 * Defesa contra um defeito já visto no Vitest do Windows: um campo da classe inicializado a partir de um import
 * (`readonly roleLabel = ROLE_LABEL`) chegava `undefined` ao template e rebentava ("reading 'ADMIN'") ou escrevia "" em vez de "—".
 * Este teste CONSTRÓI cada componente (sem correr o ciclo de vida) e falha se QUALQUER campo da instância for `undefined`.
 * LISTA EXAUSTIVA: o teste scripts/components-coverage.test.js (npm test, na raiz) falha se um componente novo não estiver aqui.
 */
const COMPONENTS: Array<[string, Type<unknown>]> = [
  ['App', App], ['AgentsPage', AgentsPage], ['ComputersPage', ComputersPage], ['JobsPage', JobsPage], ['JobDetailDialog', JobDetailDialog],
  ['LoginPage', LoginPage], ['OverviewPage', OverviewPage], ['PrintersPage', PrintersPage], ['ReportsPage', ReportsPage], ['StatsPage', StatsPage],
  ['UsersPage', UsersPage], ['BarChart', BarChart], ['AsvChip', AsvChip], ['AsvIcon', AsvIcon], ['AsvLogo', AsvLogo], ['PageHead', PageHead],
  ['Segmented', Segmented], ['Shell', Shell], ['StateView', StateView],
];

function undefinedFields(instance: object): string[] {
  return Object.getOwnPropertyNames(instance).filter((k) => (instance as Record<string, unknown>)[k] === undefined);
}

describe('componentes: nenhum campo da instância chega undefined (constantes importadas)', () => {
  for (const [name, type] of COMPONENTS) {
    it(name, () => {
      TestBed.configureTestingModule({
        imports: [type],
        // Só se constrói (sem detectChanges): nenhum método dos serviços é chamado, por isso objetos vazios chegam.
        providers: [provideRouter([]), provideNoopAnimations(), { provide: ApiService, useValue: {} }, { provide: AuthService, useValue: {} }, { provide: MetaService, useValue: {} }, { provide: MAT_DIALOG_DATA, useValue: {} }],
      });
      const fixture = TestBed.createComponent(type);
      expect(undefinedFields(fixture.componentInstance as object)).toEqual([]);
    });
  }

  it('o próprio detetor funciona: apanha um campo inicializado com um valor undefined', () => {
    const exemplo = { ok: 1, roleLabel: (undefined as unknown) as Record<string, string> };
    expect(undefinedFields(exemplo)).toEqual(['roleLabel']);
  });
});
