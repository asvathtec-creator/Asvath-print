import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { ConfigService } from './config.service';
import { LoginResponse, Role, User } from './models';
import { SESSION_STORE, StoredSession } from './session-store';

/**
 * Sessão. O token fica no armazenamento seguro do Android (Keystore) na app nativa e em sessionStorage no navegador.
 * Terminar sessão (ou 401/expiração) apaga o token e o utilizador. O token nunca é escrito na consola.
 * `restore()` corre no arranque (antes das rotas) porque o armazenamento seguro é assíncrono.
 */
@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly config = inject(ConfigService);
  private readonly router = inject(Router);
  private readonly store = inject(SESSION_STORE);

  private readonly state = signal<StoredSession | null>(null);
  readonly user = computed(() => this.state()?.user ?? null);
  readonly isAuthenticated = computed(() => this.state() !== null);
  readonly isAdmin = computed(() => this.state()?.user.role === 'ADMIN');

  /** Lê a sessão guardada (ignora e apaga se expirada ou ilegível). Nunca lança: em caso de falha fica sem sessão. */
  async restore(): Promise<void> {
    try {
      const s = await this.store.load();
      if (s && new Date(s.expiresAt).getTime() > Date.now()) this.state.set(s);
      else if (s) await this.store.clear();
    } catch {
      this.state.set(null);
    }
  }

  get token(): string | null {
    const s = this.state();
    if (!s) return null;
    if (new Date(s.expiresAt).getTime() <= Date.now()) {
      void this.clear();
      return null;
    }
    return s.token;
  }

  hasRole(...roles: Role[]): boolean {
    const u = this.user();
    return u !== null && roles.includes(u.role);
  }

  async login(email: string, password: string): Promise<void> {
    const res = await firstValueFrom(this.http.post<LoginResponse>(`${this.config.apiUrl}/auth/login`, { email, password }));
    const stored: StoredSession = { token: res.token, expiresAt: res.expiresAt, user: res.user };
    await this.store.save(stored);
    this.state.set(stored);
  }

  /** Termina a sessão no servidor (se possível) e limpa tudo localmente. */
  async logout(redirect = true): Promise<void> {
    const token = this.token;
    await this.clear();
    if (token) {
      try {
        await firstValueFrom(this.http.post(`${this.config.apiUrl}/auth/logout`, {}, { headers: { Authorization: `Bearer ${token}` } }));
      } catch {
        // sem rede ou sessão já inválida: a limpeza local já foi feita
      }
    }
    if (redirect) await this.router.navigate(['/login']);
  }

  /** Chamado pelo interceptor em respostas 401 (ou ao retomar a app com a sessão expirada): limpa e vai para o login. */
  expire(): void {
    if (!this.state()) return;
    void this.clear();
    void this.router.navigate(['/login'], { queryParams: { expired: '1' } });
  }

  /** Verifica a validade ao retomar a app (minimizada/bloqueada). */
  checkExpiry(): void {
    const s = this.state();
    if (s && new Date(s.expiresAt).getTime() <= Date.now()) this.expire();
  }

  private async clear(): Promise<void> {
    this.state.set(null);
    try { await this.store.clear(); } catch { /* o estado em memória já foi limpo */ }
  }
}
