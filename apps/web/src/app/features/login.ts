import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { errorMessage } from '../core/api.service';
import { AuthService } from '../core/auth.service';
import { AsvIcon } from '../shared/icon';
import { AsvLogo } from '../shared/logo';

@Component({
  selector: 'app-login',
  imports: [FormsModule, MatFormFieldModule, MatInputModule, MatButtonModule, AsvIcon, AsvLogo],
  template: `
    <div class="split">
      <aside class="brand-panel on-dark" aria-hidden="true">
        <div class="marks"></div>
        <div class="brand-inner">
          <asv-logo [size]="56" class="on-dark" />
          <p class="eyebrow">ASVATH</p>
          <p class="big">Print Monitor</p>
          <p class="lead">Acompanhe o que se imprime, onde e por quem — com precisão, sem papel nem folhas de cálculo.</p>
        </div>
      </aside>
      <main class="form-panel">
        <div class="wrap">
          <div class="mobile-brand"><asv-logo [size]="36" /><span>ASVATH Print Monitor</span></div>
          <h1>Entrar</h1>
          <p class="muted">Use a sua conta para consultar a atividade de impressão.</p>
          @if (expired) { <p class="alert warn" role="alert"><asv-icon name="alert" [size]="18" />A sessão expirou. Entre novamente.</p> }
          <form (ngSubmit)="submit()" #f="ngForm" novalidate>
            <mat-form-field appearance="outline" class="full">
              <mat-label>Email</mat-label><asv-icon matIconPrefix name="mail" [size]="18" />
              <input matInput type="email" name="email" autocomplete="username" required [(ngModel)]="email" />
            </mat-form-field>
            <mat-form-field appearance="outline" class="full">
              <mat-label>Palavra-passe</mat-label><asv-icon matIconPrefix name="lock" [size]="18" />
              <input matInput [type]="show() ? 'text' : 'password'" name="password" autocomplete="current-password" required [(ngModel)]="password" />
              <button matIconSuffix mat-icon-button type="button" (click)="show.set(!show())" [attr.aria-pressed]="show()" [attr.aria-label]="show() ? 'Ocultar a palavra-passe' : 'Mostrar a palavra-passe'">
                <asv-icon [name]="show() ? 'eye-off' : 'eye'" [size]="20" />
              </button>
            </mat-form-field>
            @if (error()) { <p class="alert err" role="alert"><asv-icon name="alert" [size]="18" />{{ error() }}</p> }
            <button mat-flat-button type="submit" class="submit" [disabled]="busy() || !email || !password">{{ busy() ? 'A entrar…' : 'Entrar' }}</button>
          </form>
        </div>
      </main>
    </div>
  `,
  styles: `
    .split { display: grid; grid-template-columns: minmax(360px, 5fr) 6fr; min-height: 100vh; }
    .brand-panel { position: relative; display: flex; align-items: center; padding: var(--s-7); background: var(--asv-navy); color: #fff; overflow: hidden; }
    .marks { position: absolute; inset: 0; opacity: .5; background:
      linear-gradient(to right, rgba(255,255,255,.07) 1px, transparent 1px) 0 0 / 48px 48px,
      linear-gradient(to bottom, rgba(255,255,255,.07) 1px, transparent 1px) 0 0 / 48px 48px; }
    .marks::after { content: ''; position: absolute; right: -90px; bottom: -90px; width: 320px; height: 320px; border-radius: 50%; border: 2px solid rgba(255,255,255,.18); box-shadow: inset 0 0 0 40px transparent, 0 0 0 40px rgba(255,255,255,.04); }
    .brand-inner { position: relative; display: flex; flex-direction: column; gap: var(--s-2); max-width: 420px; }
    .brand-inner .eyebrow { color: var(--asv-ice-text); margin-top: var(--s-4); } .big { font-size: 2.25rem; font-weight: 650; letter-spacing: -0.02em; line-height: 1.1; }
    .lead { color: var(--asv-ice-text); font-size: var(--asv-fs-lg); line-height: 1.55; margin-top: var(--s-2); }
    .form-panel { display: flex; align-items: center; justify-content: center; padding: var(--s-6); background: var(--asv-surface); }
    .wrap { width: 100%; max-width: 380px; display: flex; flex-direction: column; gap: var(--s-3); }
    .wrap h1 { font-size: 1.75rem; } .full { width: 100%; } form { display: flex; flex-direction: column; gap: var(--s-1); margin-top: var(--s-3); }
    .submit { height: 44px; margin-top: var(--s-2); } .mobile-brand { display: none; align-items: center; gap: var(--s-2); font-weight: 650; color: var(--asv-navy); }
    @media (max-width: 900px) { .split { grid-template-columns: 1fr; } .brand-panel { display: none; } .mobile-brand { display: flex; } }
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
      await this.router.navigate(['/visao-geral']);
    } catch (e) {
      this.error.set(errorMessage(e)); // o servidor devolve a mesma mensagem para email e palavra-passe errados
    } finally {
      this.busy.set(false);
    }
  }
}
