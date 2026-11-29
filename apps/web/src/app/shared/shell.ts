import { Component, inject, OnInit } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatListModule } from '@angular/material/list';
import { MatSidenavModule } from '@angular/material/sidenav';
import { MatToolbarModule } from '@angular/material/toolbar';
import { AuthService } from '../core/auth.service';
import { MetaService } from '../core/meta.service';
import { ROLE_LABEL } from '../core/format';

@Component({
  selector: 'app-shell',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, MatToolbarModule, MatSidenavModule, MatListModule, MatButtonModule],
  template: `
    <a class="skip" href="#conteudo">Saltar para o conteúdo</a>
    <mat-toolbar class="bar">
      <span class="brand">ASVATH Print Monitor</span>
      @if (meta.demoData()) { <span class="badge demo" title="A base de dados contém dados sintéticos de exemplo">Dados de exemplo</span> }
      <span class="spacer"></span>
      <span class="who">{{ auth.user()?.name }} · {{ role() }}</span>
      <button mat-button type="button" (click)="auth.logout()">Terminar sessão</button>
    </mat-toolbar>
    <mat-sidenav-container class="container">
      <mat-sidenav mode="side" opened class="nav" role="navigation" aria-label="Menu principal">
        <mat-nav-list>
          @for (item of items(); track item.path) {
            <a mat-list-item [routerLink]="item.path" routerLinkActive="active" #rla="routerLinkActive" [attr.aria-current]="rla.isActive ? 'page' : null">{{ item.label }}</a>
          }
        </mat-nav-list>
      </mat-sidenav>
      <mat-sidenav-content id="conteudo" class="content" tabindex="-1"><router-outlet /></mat-sidenav-content>
    </mat-sidenav-container>
  `,
  styles: `
    :host { display: flex; flex-direction: column; height: 100vh; }
    .bar { background: var(--asv-navy); color: #fff; gap: 12px; flex: 0 0 auto; }
    .brand { font-weight: 500; letter-spacing: .02em; }
    .spacer { flex: 1; }
    .who { font-size: .85rem; opacity: .9; }
    .bar button { color: #fff; }
    .container { flex: 1; }
    .nav { width: 220px; border-right: 1px solid var(--asv-border); background: var(--asv-bg-soft); }
    .content { padding: 24px; }
    a.active { background: #e3e9f3; font-weight: 500; }
    .skip { position: absolute; left: -999px; } .skip:focus { left: 8px; top: 8px; z-index: 10; background: #fff; padding: 8px; }
  `,
})
export class Shell implements OnInit {
  readonly auth = inject(AuthService);
  readonly meta = inject(MetaService);
  role = () => ROLE_LABEL[this.auth.user()?.role ?? ''] ?? '';
  items = () => [
    { path: '/visao-geral', label: 'Visão geral' },
    { path: '/historico', label: 'Histórico' },
    { path: '/computadores', label: 'Computadores' },
    { path: '/impressoras', label: 'Impressoras' },
    { path: '/estatisticas', label: 'Estatísticas' },
    { path: '/relatorios', label: 'Relatórios' },
    { path: '/agentes', label: 'Estado dos agentes' },
    ...(this.auth.isAdmin() ? [{ path: '/utilizadores', label: 'Utilizadores' }] : []),
  ];
  ngOnInit(): void { void this.meta.refresh(); }
}
