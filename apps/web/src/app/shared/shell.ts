import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal } from '@angular/core';
import { BreakpointObserver } from '@angular/cdk/layout';
import { toSignal } from '@angular/core/rxjs-interop';
import { map } from 'rxjs';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { MatMenuModule } from '@angular/material/menu';
import { MatTooltipModule } from '@angular/material/tooltip';
import { AuthService } from '../core/auth.service';
import { MetaService } from '../core/meta.service';
import { ROLE_LABEL } from '../core/format';
import { AsvChip } from './chip';
import { AsvIcon } from './icon';
import { IconName } from './icons';
import { AsvLogo } from './logo';

interface NavItem { path: string; label: string; icon: IconName }
interface NavGroup { title: string; items: NavItem[] }

@Component({
  selector: 'app-shell',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, MatMenuModule, MatTooltipModule, AsvIcon, AsvLogo, AsvChip],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <a class="skip" href="#conteudo">Saltar para o conteúdo</a>
    <header class="bar on-dark">
      <button type="button" class="icon-btn" (click)="toggle()" [attr.aria-expanded]="!collapsed()" aria-controls="menu-principal" [attr.aria-label]="collapsed() ? 'Expandir o menu' : 'Recolher o menu'">
        <asv-icon name="menu" />
      </button>
      <a class="brand" routerLink="/visao-geral" aria-label="ASVATH Print Monitor — Visão geral">
        <asv-logo [size]="30" class="on-dark" /><span class="name">ASVATH <span class="thin">Print Monitor</span></span>
      </a>
      <span class="spacer"></span>
      @if (meta.demoData()) { <asv-chip kind="warn" icon="flask" matTooltip="A base de dados contém dados sintéticos de exemplo">Dados de exemplo</asv-chip> }
      <button type="button" class="user" [matMenuTriggerFor]="userMenu" [attr.aria-label]="'Conta de ' + (auth.user()?.name ?? '') + ', ' + role()">
        <span class="avatar" aria-hidden="true">{{ initials() }}</span>
        <span class="who"><span class="uname">{{ auth.user()?.name }}</span><span class="urole">{{ role() }}</span></span>
        <asv-icon name="chevron-down" [size]="16" />
      </button>
      <mat-menu #userMenu="matMenu" xPosition="before">
        <div class="menu-head" role="presentation"><strong>{{ auth.user()?.name }}</strong><span class="muted">{{ auth.user()?.email }}</span><span class="muted">{{ role() }}</span></div>
        <button mat-menu-item type="button" (click)="auth.logout()"><asv-icon name="logout" [size]="18" /><span>Terminar sessão</span></button>
      </mat-menu>
    </header>
    <div class="body" [class.collapsed]="collapsed()">
      <nav id="menu-principal" class="nav" aria-label="Menu principal">
        @for (g of groups(); track g.title) {
          <div class="group">
            <p class="gtitle" [class.hide]="collapsed()">{{ g.title }}</p>
            @for (item of g.items; track item.path) {
              <a class="link" [routerLink]="item.path" routerLinkActive="active" #rla="routerLinkActive"
                 [attr.aria-current]="rla.isActive ? 'page' : null" [attr.aria-label]="item.label"
                 [matTooltip]="item.label" matTooltipPosition="right" [matTooltipDisabled]="!collapsed()">
                <asv-icon [name]="item.icon" /><span class="text">{{ item.label }}</span>
              </a>
            }
          </div>
        }
      </nav>
      <main id="conteudo" class="content" tabindex="-1"><router-outlet /></main>
    </div>
  `,
  styles: `
    :host { display: flex; flex-direction: column; height: 100vh; }
    .skip { position: absolute; left: -999px; top: 8px; z-index: 20; background: #fff; padding: 8px 12px; border-radius: 6px; } .skip:focus { left: 8px; }
    .bar { flex: none; display: flex; align-items: center; gap: var(--s-3); height: var(--asv-header-h); padding: 0 var(--s-4); background: var(--asv-navy); color: #fff; }
    .icon-btn { display: inline-grid; place-items: center; width: 40px; height: 40px; border: 0; border-radius: 8px; background: transparent; color: #fff; cursor: pointer; } .icon-btn:hover { background: rgba(255,255,255,.12); }
    .brand { display: inline-flex; align-items: center; gap: var(--s-2); color: #fff; text-decoration: none; border-radius: 6px; } .brand:hover { color: #fff; }
    .name { font-size: var(--asv-fs-lg); font-weight: 650; letter-spacing: .01em; } .thin { font-weight: 400; color: var(--asv-ice-text); }
    .spacer { flex: 1; }
    .user { display: inline-flex; align-items: center; gap: var(--s-2); height: 44px; padding: 0 var(--s-2) 0 6px; border: 0; border-radius: 22px; background: transparent; color: #fff; cursor: pointer; } .user:hover { background: rgba(255,255,255,.12); }
    .avatar { display: inline-grid; place-items: center; width: 32px; height: 32px; border-radius: 50%; background: var(--asv-ice); color: var(--asv-navy); font-size: var(--asv-fs-sm); font-weight: 700; }
    .who { display: flex; flex-direction: column; align-items: flex-start; line-height: 1.2; text-align: left; } .uname { font-size: var(--asv-fs-sm); font-weight: 600; } .urole { font-size: var(--asv-fs-xs); color: var(--asv-ice-text); }
    .menu-head { display: flex; flex-direction: column; padding: var(--s-2) var(--s-4) var(--s-3); gap: 2px; font-size: var(--asv-fs-sm); border-bottom: 1px solid var(--asv-line); margin-bottom: var(--s-1); }
    .body { flex: 1; min-height: 0; display: grid; grid-template-columns: var(--asv-nav-w) 1fr; transition: grid-template-columns .18s ease; }
    .body.collapsed { grid-template-columns: var(--asv-nav-w-collapsed) 1fr; }
    .nav { overflow-y: auto; overflow-x: hidden; padding: var(--s-3) var(--s-2); background: var(--asv-surface); border-right: 1px solid var(--asv-line); display: flex; flex-direction: column; gap: var(--s-3); }
    .gtitle { margin: 0 var(--s-3) var(--s-1); font-size: 0.6875rem; font-weight: 600; letter-spacing: .08em; text-transform: uppercase; color: var(--asv-ink-2); white-space: nowrap; } .gtitle.hide { visibility: hidden; height: 0; margin: 0; }
    .group { display: flex; flex-direction: column; gap: 2px; }
    .link { position: relative; display: flex; align-items: center; gap: var(--s-3); height: 40px; padding: 0 var(--s-3); border-radius: 8px; color: var(--asv-ink); text-decoration: none; font-weight: 500; white-space: nowrap; }
    .link:hover { background: var(--asv-surface-2); color: var(--asv-navy); }
    .link.active { background: var(--asv-ice); color: var(--asv-navy); font-weight: 600; }
    .link.active::before { content: ''; position: absolute; left: -8px; top: 8px; bottom: 8px; width: 4px; border-radius: 0 4px 4px 0; background: var(--asv-accent); }
    .link asv-icon { color: var(--asv-ink-2); } .link.active asv-icon { color: var(--asv-accent); }
    .collapsed .link { justify-content: center; padding: 0; } .collapsed .text { display: none; }
    .content { overflow: auto; padding: var(--s-5) var(--s-6) var(--s-7); }
    .content:focus { outline: none; }
  `,
})
export class Shell implements OnInit {
  readonly auth = inject(AuthService);
  readonly meta = inject(MetaService);
  /** Abaixo de 1280 px o menu fica recolhido (só ícones); o botão do cabeçalho alterna manualmente. */
  private readonly narrow = toSignal(inject(BreakpointObserver).observe('(max-width: 1279.98px)').pipe(map((s) => s.matches)), { initialValue: false });
  private readonly manual = signal<boolean | null>(null);
  readonly collapsed = computed(() => this.manual() ?? this.narrow());
  readonly role = () => ROLE_LABEL[this.auth.user()?.role ?? ''] ?? '';
  readonly initials = () => (this.auth.user()?.name ?? '?').split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join('');
  readonly groups = (): NavGroup[] => [
    { title: 'Atividade', items: [{ path: '/visao-geral', label: 'Visão geral', icon: 'dashboard' }, { path: '/historico', label: 'Histórico', icon: 'history' }] },
    { title: 'Equipamentos', items: [{ path: '/computadores', label: 'Computadores', icon: 'monitor' }, { path: '/impressoras', label: 'Impressoras', icon: 'printer' }, { path: '/agentes', label: 'Estado dos agentes', icon: 'activity' }] },
    { title: 'Análise', items: [{ path: '/estatisticas', label: 'Estatísticas', icon: 'chart' }, { path: '/relatorios', label: 'Relatórios', icon: 'file' }] },
    ...(this.auth.isAdmin() ? [{ title: 'Administração', items: [{ path: '/utilizadores', label: 'Utilizadores', icon: 'users' as IconName }] }] : []),
  ];
  toggle(): void { this.manual.set(!this.collapsed()); }
  ngOnInit(): void { void this.meta.refresh(); }
}
