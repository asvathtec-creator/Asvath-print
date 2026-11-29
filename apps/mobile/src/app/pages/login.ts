import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { IonButton, IonContent, IonInput, IonItem, IonText } from '@ionic/angular/standalone';
import { errorMessage } from '../core/api.service';
import { AuthService } from '../core/auth.service';

@Component({
  selector: 'app-login',
  imports: [FormsModule, IonContent, IonItem, IonInput, IonButton, IonText],
  template: `
    <ion-content class="ion-padding">
      <h1 style="color:#0b2a5b;margin-top:12vh">ASVATH Print Monitor</h1>
      <p class="muted">Entre para acompanhar a atividade de impressão.</p>
      <form (ngSubmit)="submit()">
        <ion-item><ion-input label="Email" labelPlacement="floating" type="email" name="email" autocomplete="username" [(ngModel)]="email" /></ion-item>
        <ion-item><ion-input label="Palavra-passe" labelPlacement="floating" type="password" name="password" autocomplete="current-password" [(ngModel)]="password" /></ion-item>
        @if (error()) { <ion-text color="danger"><p role="alert">{{ error() }}</p></ion-text> }
        <ion-button type="submit" expand="block" class="ion-margin-top" [disabled]="busy() || !email || !password">{{ busy() ? 'A entrar…' : 'Entrar' }}</ion-button>
      </form>
    </ion-content>
  `,
})
export class LoginPage {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  email = ''; password = '';
  readonly busy = signal(false); readonly error = signal<string | null>(null);

  async submit(): Promise<void> {
    if (this.busy() || !this.email || !this.password) return;
    this.busy.set(true); this.error.set(null);
    try {
      await this.auth.login(this.email.trim(), this.password);
      this.password = '';
      await this.router.navigate(['/app/resumo']);
    } catch (e) { this.error.set(errorMessage(e)); } finally { this.busy.set(false); }
  }
}
