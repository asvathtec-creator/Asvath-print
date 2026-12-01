import { Routes } from '@angular/router';
import { authGuard, guestGuard } from './core/guards';

export const routes: Routes = [
  { path: 'login', canActivate: [guestGuard], loadComponent: () => import('./pages/login').then((m) => m.LoginPage) },
  {
    path: 'app',
    canActivate: [authGuard],
    loadComponent: () => import('./pages/tabs').then((m) => m.TabsPage),
    children: [
      { path: 'resumo', loadComponent: () => import('./pages/summary').then((m) => m.SummaryPage) },
      { path: 'historico', loadComponent: () => import('./pages/history').then((m) => m.HistoryPage) },
      { path: 'equipamentos', loadComponent: () => import('./pages/devices').then((m) => m.DevicesPage) },
      { path: 'conta', loadComponent: () => import('./pages/account').then((m) => m.AccountPage) },
      { path: '', pathMatch: 'full', redirectTo: 'resumo' },
    ],
  },
  { path: '**', redirectTo: 'app' },
];
