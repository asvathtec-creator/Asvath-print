import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatTooltipModule } from '@angular/material/tooltip';
import { ApiService, errorMessage } from '../core/api.service';
import { AuthService } from '../core/auth.service';
import { ROLE_LABEL, formatDateTime } from '../core/format';
import { Role, User } from '../core/models';
import { AsvChip } from '../shared/chip';
import { AsvIcon } from '../shared/icon';
import { PageHead } from '../shared/page-head';
import { StateView } from '../shared/state-view';

@Component({
  selector: 'app-users',
  imports: [FormsModule, MatFormFieldModule, MatInputModule, MatSelectModule, MatButtonModule, MatTooltipModule, StateView, AsvIcon, AsvChip, PageHead],
  template: `
    <div class="page">
      <asv-page-head title="Utilizadores e permissões" icon="users"
        subtitle="Administrador: tudo, incluindo esta gestão. Consulta: só vê a informação. As permissões são aplicadas pelo servidor." />
      @if (message()) { <p class="alert ok" role="status"><asv-icon name="check-circle" [size]="18" />{{ message() }}</p> }
      @if (actionError()) { <p class="alert err" role="alert"><asv-icon name="alert" [size]="18" />{{ actionError() }}</p> }

      <section class="card accent" aria-labelledby="h-novo">
        <div class="section-title"><asv-icon name="plus" /><h2 id="h-novo">Novo utilizador</h2></div>
        <form (ngSubmit)="create()" autocomplete="off">
          <div class="field-row" style="padding-top: 0">
            <mat-form-field appearance="outline"><mat-label>Nome</mat-label><asv-icon matIconPrefix name="user" [size]="18" /><input matInput name="name" [(ngModel)]="form.name" required /></mat-form-field>
            <mat-form-field appearance="outline"><mat-label>Email</mat-label><asv-icon matIconPrefix name="mail" [size]="18" /><input matInput type="email" name="email" [(ngModel)]="form.email" required autocomplete="off" /></mat-form-field>
            <mat-form-field appearance="outline"><mat-label>Papel</mat-label><asv-icon matIconPrefix name="shield" [size]="18" />
              <mat-select name="role" [(ngModel)]="form.role"><mat-option value="VIEWER">Consulta</mat-option><mat-option value="ADMIN">Administrador</mat-option></mat-select></mat-form-field>
            <mat-form-field appearance="outline"><mat-label>Palavra-passe (mín. 10)</mat-label><asv-icon matIconPrefix name="lock" [size]="18" /><input matInput type="password" name="password" [(ngModel)]="form.password" required minlength="10" autocomplete="new-password" />
              <mat-hint>Mínimo de 10 caracteres.</mat-hint></mat-form-field>
          </div>
          <div class="form-actions"><button mat-flat-button type="submit" [disabled]="busy()"><asv-icon name="plus" [size]="18" /> Criar utilizador</button></div>
        </form>
      </section>

      <section aria-labelledby="h-lista">
        <div class="section-title"><asv-icon name="users" /><h2 id="h-lista">Utilizadores</h2></div>
        <app-state [loading]="loading()" [error]="error()" skeleton="table" [empty]="items().length === 0" emptyText="Ainda não há utilizadores." (retry)="load()">
          <div class="table-wrap"><table class="tbl">
            <thead><tr><th>Nome</th><th>Email</th><th>Papel</th><th>Estado</th><th>Último acesso</th><th>Ações</th></tr></thead>
            <tbody>@for (u of items(); track u.id) {
              <tr>
                <td><span class="cell-main">{{ u.name }}@if (isMe(u)) { <asv-chip kind="info" [small]="true">Você</asv-chip> }</span></td>
                <td>{{ u.email }}</td>
                <td>
                  <span class="cell-main">
                    <asv-chip [kind]="u.role === 'ADMIN' ? 'solid' : 'info'" [icon]="u.role === 'ADMIN' ? 'shield' : 'eye'" [small]="true">{{ roleLabel[u.role] }}</asv-chip>
                    <span [matTooltip]="isMe(u) ? 'Não pode alterar o seu próprio papel' : ''">
                      <select class="asv-select" [attr.aria-label]="'Papel de ' + u.name" [value]="u.role" (change)="onRole(u, $event)" [disabled]="isMe(u) || busy()"><option value="VIEWER">Consulta</option><option value="ADMIN">Administrador</option></select>
                    </span>
                  </span>
                </td>
                <td><asv-chip [kind]="u.active ? 'ok' : 'mute'" [icon]="u.active ? 'check-circle' : 'minus-circle'">{{ u.active ? 'Ativo' : 'Desativado' }}</asv-chip></td>
                <td class="tnum">{{ dt(u.lastLoginAt) }}</td>
                <td>
                  <span class="actions">
                    <span [matTooltip]="isMe(u) ? 'Não pode desativar a sua própria conta' : ''">
                      <button mat-button type="button" (click)="toggle(u)" [disabled]="isMe(u) || busy()"
                              [attr.aria-label]="(u.active ? 'Desativar ' : 'Ativar ') + u.name + (isMe(u) ? ' (indisponível: é a sua própria conta)' : '')">
                        <asv-icon [name]="u.active ? 'power' : 'check-circle'" [size]="16" /> {{ u.active ? 'Desativar' : 'Ativar' }}</button>
                    </span>
                    <button mat-button type="button" (click)="reset(u)" [disabled]="busy()" [attr.aria-label]="'Repor a palavra-passe de ' + u.name"><asv-icon name="key" [size]="16" /> Repor palavra-passe</button>
                  </span>
                </td>
              </tr>
            }</tbody>
          </table></div>
        </app-state>
      </section>
    </div>
  `,
  styles: `.actions { display: inline-flex; gap: var(--s-1); flex-wrap: nowrap; }`,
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
