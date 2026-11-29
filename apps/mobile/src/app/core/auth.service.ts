import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { ConfigService } from './config.service';
import { LoginResponse, Role, User } from './models';

const STORAGE_KEY = 'asv.session';

interface Stored { token: string; expiresAt: string; user: User }

/**
 * Sessão. O token fica em sessionStorage (desaparece ao fechar o separador; não persiste entre sessões do navegador).
 * Terminar sessão apaga o token e o utilizador. Nunca se escreve o token na consola.
 */
@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly config = inject(ConfigService);
  private readonly router = inject(Router);

  private readonly state = signal<Stored | null>(this.read());
  readonly user = computed(() => this.state()?.user ?? null);
  readonly isAuthenticated = computed(() => this.state() !== null);
  readonly isAdmin = computed(() => this.state()?.user.role === 'ADMIN');

  get token(): string | null {
    const s = this.state();
    if (!s) return null;
    if (new Date(s.expiresAt).getTime() <= Date.now()) {
      this.clear();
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
    const stored: Stored = { token: res.token, expiresAt: res.expiresAt, user: res.user };
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(stored));
    this.state.set(stored);
  }

  /** Termina a sessão no servidor (se possível) e limpa tudo localmente. */
  async logout(redirect = true): Promise<void> {
    const token = this.token;
    this.clear();
    if (token) {
      try {
        await firstValueFrom(this.http.post(`${this.config.apiUrl}/auth/logout`, {}, { headers: { Authorization: `Bearer ${token}` } }));
      } catch {
        // sem rede ou sessão já inválida: a limpeza local já foi feita
      }
    }
    if (redirect) await this.router.navigate(['/login']);
  }

  /** Chamado pelo interceptor em respostas 401: limpa e vai para o login. */
  expire(): void {
    if (!this.state()) return;
    this.clear();
    void this.router.navigate(['/login'], { queryParams: { expired: '1' } });
  }

  private clear(): void {
    sessionStorage.removeItem(STORAGE_KEY);
    this.state.set(null);
  }

  private read(): Stored | null {
    try {
      const raw = sessionStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      const s = JSON.parse(raw) as Stored;
      return s?.token && s.user && new Date(s.expiresAt).getTime() > Date.now() ? s : null;
    } catch {
      return null;
    }
  }
}
