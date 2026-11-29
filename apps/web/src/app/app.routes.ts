import { Routes } from '@angular/router';
import { authGuard, guestGuard, roleGuard } from './core/guards';

export const routes: Routes = [
  { path: 'login', canActivate: [guestGuard], title: 'Entrar · ASVATH Print Monitor', loadComponent: () => import('./features/login').then((m) => m.LoginPage) },
  {
    path: '',
    canActivate: [authGuard],
    loadComponent: () => import('./shared/shell').then((m) => m.Shell),
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'visao-geral' },
      { path: 'visao-geral', title: 'Visão geral', loadComponent: () => import('./features/overview').then((m) => m.OverviewPage) },
      { path: 'historico', title: 'Histórico de impressões', loadComponent: () => import('./features/jobs').then((m) => m.JobsPage) },
      { path: 'computadores', title: 'Computadores', loadComponent: () => import('./features/computers').then((m) => m.ComputersPage) },
      { path: 'impressoras', title: 'Impressoras', loadComponent: () => import('./features/printers').then((m) => m.PrintersPage) },
      { path: 'estatisticas', title: 'Estatísticas', loadComponent: () => import('./features/stats').then((m) => m.StatsPage) },
      { path: 'relatorios', title: 'Relatórios', loadComponent: () => import('./features/reports').then((m) => m.ReportsPage) },
      { path: 'agentes', title: 'Estado dos agentes', loadComponent: () => import('./features/agents').then((m) => m.AgentsPage) },
      { path: 'utilizadores', canActivate: [roleGuard('ADMIN')], title: 'Utilizadores e permissões', loadComponent: () => import('./features/users').then((m) => m.UsersPage) },
    ],
  },
  { path: '**', redirectTo: '' },
];
