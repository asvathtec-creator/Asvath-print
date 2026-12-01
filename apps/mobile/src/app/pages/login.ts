import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { errorMessage } from '../core/api.service';
import { AuthService } from '../core/auth.service';
import { IonButton, IonContent, IonInput, IonItem } from '../core/ionic';
import { AsvIcon } from '../ui/icon';
import { AsvLogo } from '../ui/logo';

@Component({
  selector: 'app-login',
  imports: [FormsModule, IonContent, IonItem, IonInput, IonButton, AsvIcon, AsvLogo],
  template: `
    <ion-content [fullscreen]="true">
      <div class="hero">
        <div class="marks" aria-hidden="true"></div>
        <asv-logo [size]="52" class="on-dark" />
        <p class="eyebrow">ASVATH</p>
        <h1>Print Monitor</h1>
        <p class="lead">Acompanhe o que se imprime, onde e por quem.</p>
      </div>
      <form class="panel" (ngSubmit)="submit()" novalidate>
        <h2>Entrar</h2>
        @if (expired) { <p class="alert warn" role="alert"><asv-icon name="alert" [size]="18" />A sessão expirou. Entre novamente.</p> }
        <ion-item lines="none" class="field">
          <asv-icon name="mail" [size]="20" slot="start" />
          <ion-input label="Email" labelPlacement="floating" type="email" inputmode="email" name="email" autocomplete="username" [(ngModel)]="email" />
        </ion-item>
        <ion-item lines="none" class="field">
          <asv-icon name="lock" [size]="20" slot="start" />
          <ion-input label="Palavra-passe" labelPlacement="floating" [type]="show() ? 'text' : 'password'" name="password" autocomplete="current-password" [(ngModel)]="password" />
          <ion-button slot="end" fill="clear" type="button" (click)="show.set(!show())" [attr.aria-pressed]="show()" [attr.aria-label]="show() ? 'Ocultar a palavra-passe' : 'Mostrar a palavra-passe'">
            <asv-icon [name]="show() ? 'eye-off' : 'eye'" [size]="22" />
          </ion-button>
        </ion-item>
        @if (error()) { <p class="alert err" role="alert"><asv-icon name="alert" [size]="18" />{{ error() }}</p> }
        <ion-button type="submit" expand="block" [disabled]="busy() || !email || !password">{{ busy() ? 'A entrar…' : 'Entrar' }}</ion-button>
      </form>
    </ion-content>
  `,
  styles: `
    .hero { position: relative; overflow: hidden; display: flex; flex-direction: column; gap: 4px; padding: 56px 24px 40px; background: var(--asv-navy); color: #fff; }
    .marks { position: absolute; inset: 0; opacity: .5; background: linear-gradient(to right, rgba(255,255,255,.07) 1px, transparent 1px) 0 0 / 40px 40px, linear-gradient(to bottom, rgba(255,255,255,.07) 1px, transparent 1px) 0 0 / 40px 40px; }
    .hero > * { position: relative; } .hero .eyebrow { color: var(--asv-ice-text); margin-top: 16px; }
    .hero h1 { margin: 0; color: #fff; font-size: 2rem; font-weight: 650; } .lead { color: var(--asv-ice-text); margin: 4px 0 0; }
    .panel { display: flex; flex-direction: column; gap: 12px; padding: 24px 20px 32px; } .panel h2 { margin: 0 0 4px; font-size: 1.375rem; }
    .field { --background: var(--asv-surface); border: 1px solid #6b7686; border-radius: 10px; } .field asv-icon { color: var(--asv-ink-2); margin-inline-end: 8px; }
    .alert { margin: 0; } .alert.err { background: var(--asv-err-bg); color: var(--asv-err); }
  `,
})
export class LoginPage {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  readonly expired = inject(ActivatedRoute).snapshot.queryParamMap.get('expired') === '1';
  email = '';
  password = '';
  readonly show = signal(false);
  readonly busy = signal(false);
  readonly error = signal<string | null>(null);

  async submit(): Promise<void> {
    if (this.busy() || !this.email || !this.password) return;
    this.busy.set(true);
    this.error.set(null);
    try {
      await this.auth.login(this.email.trim(), this.password);
      this.password = '';
      await this.router.navigate(['/app/resumo']);
    } catch (e) {
      this.error.set(errorMessage(e)); // o servidor devolve a mesma mensagem para email e palavra-passe errados
    } finally {
      this.busy.set(false);
    }
  }
}
