import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { errorMessage } from '../core/api.service';
import { AuthService } from '../core/auth.service';

@Component({
  selector: 'app-login',
  imports: [FormsModule, MatFormFieldModule, MatInputModule, MatButtonModule],
  template: `
    <main class="wrap">
      <h1>ASVATH Print Monitor</h1>
      <p class="muted">Entre com a sua conta para consultar a atividade de impressão.</p>
      @if (expired) { <p class="state error" role="alert">A sessão expirou. Entre novamente.</p> }
      <form (ngSubmit)="submit()" #f="ngForm" novalidate>
        <mat-form-field appearance="outline" class="full">
          <mat-label>Email</mat-label>
          <input matInput type="email" name="email" autocomplete="username" required [(ngModel)]="email" />
        </mat-form-field>
        <mat-form-field appearance="outline" class="full">
          <mat-label>Palavra-passe</mat-label>
          <input matInput type="password" name="password" autocomplete="current-password" required [(ngModel)]="password" />
        </mat-form-field>
        @if (error()) { <p class="state error" role="alert">{{ error() }}</p> }
        <button mat-flat-button type="submit" [disabled]="busy() || !email || !password">{{ busy() ? 'A entrar…' : 'Entrar' }}</button>
      </form>
    </main>
  `,
  styles: `.wrap { max-width: 380px; margin: 12vh auto; padding: 0 16px; } .full { width: 100%; }`,
})
export class LoginPage {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  readonly expired = inject(ActivatedRoute).snapshot.queryParamMap.get('expired') === '1';
  email = '';
  password = '';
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
