import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { ApiService, errorMessage } from '../core/api.service';
import { AuthService } from '../core/auth.service';
import { ROLE_LABEL, formatDateTime } from '../core/format';
import { Role, User } from '../core/models';
import { StateView } from '../shared/state-view';

@Component({
  selector: 'app-users',
  imports: [FormsModule, MatFormFieldModule, MatInputModule, MatSelectModule, MatButtonModule, StateView],
  template: `
    <h1>Utilizadores e permissões</h1>
    <p class="muted">Administrador: tudo, incluindo esta gestão. Consulta: só vê a informação. As permissões são aplicadas pelo servidor.</p>
    @if (message()) { <p class="badge ok" role="status">{{ message() }}</p> }
    @if (actionError()) { <p class="state error" role="alert">{{ actionError() }}</p> }

    <h2>Novo utilizador</h2>
    <form class="toolbar-row" (ngSubmit)="create()" autocomplete="off">
      <mat-form-field appearance="outline"><mat-label>Nome</mat-label><input matInput name="name" [(ngModel)]="form.name" required /></mat-form-field>
      <mat-form-field appearance="outline"><mat-label>Email</mat-label><input matInput type="email" name="email" [(ngModel)]="form.email" required autocomplete="off" /></mat-form-field>
      <mat-form-field appearance="outline"><mat-label>Papel</mat-label>
        <mat-select name="role" [(ngModel)]="form.role"><mat-option value="VIEWER">Consulta</mat-option><mat-option value="ADMIN">Administrador</mat-option></mat-select></mat-form-field>
      <mat-form-field appearance="outline"><mat-label>Palavra-passe (mín. 10)</mat-label><input matInput type="password" name="password" [(ngModel)]="form.password" required autocomplete="new-password" /></mat-form-field>
      <button mat-flat-button type="submit" [disabled]="busy()">Criar</button>
    </form>

    <h2>Utilizadores</h2>
    <app-state [loading]="loading()" [error]="error()" [empty]="items().length === 0" (retry)="load()">
      <div class="table-wrap"><table>
        <thead><tr><th>Nome</th><th>Email</th><th>Papel</th><th>Estado</th><th>Último acesso</th><th>Ações</th></tr></thead>
        <tbody>@for (u of items(); track u.id) {
          <tr>
            <td>{{ u.name }} @if (isMe(u)) { <span class="badge">Você</span> }</td><td>{{ u.email }}</td>
            <td><select [attr.aria-label]="'Papel de ' + u.name" [value]="u.role" (change)="onRole(u, $event)" [disabled]="isMe(u) || busy()"><option value="VIEWER">Consulta</option><option value="ADMIN">Administrador</option></select></td>
            <td><span class="badge" [class.ok]="u.active" [class.off]="!u.active">{{ u.active ? 'Ativo' : 'Desativado' }}</span></td>
            <td>{{ dt(u.lastLoginAt) }}</td>
            <td>
              <button mat-button type="button" (click)="toggle(u)" [disabled]="isMe(u) || busy()" [attr.title]="isMe(u) ? 'Não pode desativar a sua própria conta' : null">{{ u.active ? 'Desativar' : 'Ativar' }}</button>
              <button mat-button type="button" (click)="reset(u)" [disabled]="busy()">Repor palavra-passe</button>
            </td>
          </tr>
        }</tbody>
      </table></div>
    </app-state>
  `,
})
export class UsersPage implements OnInit {
  private readonly api = inject(ApiService);
  private readonly auth = inject(AuthService);
  readonly dt = formatDateTime; readonly roleLabel = ROLE_LABEL;
  readonly loading = signal(true); readonly busy = signal(false);
  readonly error = signal<string | null>(null); readonly actionError = signal<string | null>(null); readonly message = signal<string | null>(null);
  readonly items = signal<User[]>([]);
  form: { name: string; email: string; role: Role; password: string } = { name: '', email: '', role: 'VIEWER', password: '' };

  ngOnInit(): void { void this.load(); }
  isMe(u: User): boolean { return u.id === this.auth.user()?.id; }

  async load(): Promise<void> {
    this.loading.set(true); this.error.set(null);
    try { this.items.set((await this.api.users()).items); } catch (e) { this.error.set(errorMessage(e)); } finally { this.loading.set(false); }
  }

  private async run(action: () => Promise<unknown>, ok: string): Promise<void> {
    this.busy.set(true); this.actionError.set(null); this.message.set(null);
    try { await action(); this.message.set(ok); await this.load(); } catch (e) { this.actionError.set(errorMessage(e)); await this.load(); } finally { this.busy.set(false); }
  }

  create(): Promise<void> {
    const body = { ...this.form, name: this.form.name.trim(), email: this.form.email.trim() };
    return this.run(async () => { await this.api.createUser(body); this.form = { name: '', email: '', role: 'VIEWER', password: '' }; }, 'Utilizador criado.');
  }
  toggle(u: User): Promise<void> { return this.run(() => this.api.updateUser(u.id, { active: !u.active }), u.active ? 'Utilizador desativado.' : 'Utilizador ativado.'); }
  /**
   * Mudança de papel pelo <select>. Sem ngModel de propósito: com ngModel o `disabled` só chegava ao elemento
   * numa microtarefa posterior (o controlo é desativado de forma assíncrona), por isso a própria conta ficava
   * brevemente editável. Assim o `[disabled]` é aplicado ao elemento no mesmo ciclo de deteção de alterações.
   * Depois de guardar (ou de falhar) repõe o que o servidor tem, para o select nunca mostrar um papel que não foi guardado.
   */
  async onRole(u: User, event: Event): Promise<void> {
    const select = event.target as HTMLSelectElement;
    await this.setRole(u, select.value as Role);
    select.value = this.items().find((x) => x.id === u.id)?.role ?? u.role;
  }
  setRole(u: User, role: Role): Promise<void> { return role === u.role ? Promise.resolve() : this.run(() => this.api.updateUser(u.id, { role }), 'Papel alterado.'); }
  reset(u: User): Promise<void> {
    const password = window.prompt(`Nova palavra-passe para ${u.name} (mínimo 10 caracteres):`);
    return password ? this.run(() => this.api.resetPassword(u.id, password), 'Palavra-passe reposta; as sessões desse utilizador foram terminadas.') : Promise.resolve();
  }
}
