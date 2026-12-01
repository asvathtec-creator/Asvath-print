import { Component, inject } from '@angular/core';
import { AuthService } from '../core/auth.service';
import { ConfigService } from '../core/config.service';
import { roleLabel } from '../core/format';
import { IonButton, IonContent, IonHeader } from '../core/ionic';
import { AsvChip } from '../ui/chip';
import { AsvIcon } from '../ui/icon';
import { AppBar } from './header';

/** "Conta": quem está autenticado, a que servidor liga e terminar sessão (apaga o token do armazenamento seguro). */
@Component({
  selector: 'app-account',
  imports: [IonHeader, IonContent, IonButton, AsvChip, AsvIcon, AppBar],
  template: `
    <ion-header><app-bar title="Conta" /></ion-header>
    <ion-content>
      <div class="card who">
        <span class="avatar" aria-hidden="true">{{ initials() }}</span>
        <div class="txt"><strong>{{ auth.user()?.name }}</strong><span class="muted">{{ auth.user()?.email }}</span></div>
        <asv-chip [kind]="auth.isAdmin() ? 'solid' : 'info'" [icon]="auth.isAdmin() ? 'shield' : 'eye'" [small]="true">{{ role() }}</asv-chip>
      </div>
      <div class="card info">
        <dl class="dl"><dt>Servidor</dt><dd class="tnum">{{ config.apiHost }}</dd><dt>Acesso</dt><dd>{{ auth.isAdmin() ? 'Administrador: consulta tudo.' : 'Consulta: só vê a informação.' }}</dd></dl>
      </div>
      <ion-button expand="block" fill="outline" class="out" (click)="auth.logout()"><asv-icon name="logout" [size]="18" slot="start" />Terminar sessão</ion-button>
    </ion-content>
  `,
  styles: `
    .card { margin: 16px 16px 0; } .who { display: flex; align-items: center; gap: 12px; padding-top: 18px; }
    .avatar { display: grid; place-items: center; width: 44px; height: 44px; border-radius: 50%; background: var(--asv-ice); color: var(--asv-navy); font-weight: 700; flex: none; }
    .txt { display: flex; flex-direction: column; min-width: 0; flex: 1; } .txt .muted { overflow: hidden; text-overflow: ellipsis; font-size: .8125rem; }
    .out { margin: 24px 16px; }
  `,
})
export class AccountPage {
  readonly auth = inject(AuthService);
  readonly config = inject(ConfigService);
  readonly role = () => roleLabel(this.auth.user()?.role);
  readonly initials = () => (this.auth.user()?.name ?? '?').split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join('');
}
