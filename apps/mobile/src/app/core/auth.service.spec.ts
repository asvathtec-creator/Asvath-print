import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { AuthService } from './auth.service';
import { ConfigService } from './config.service';
import { SESSION_STORE, SessionStore, StoredSession } from './session-store';

const user = { id: 'u1', email: 'a@b.pt', name: 'Ana', role: 'VIEWER' as const, active: true, createdAt: '2026-01-01T00:00:00Z', lastLoginAt: null };
const future = () => new Date(Date.now() + 3_600_000).toISOString();
const past = () => new Date(Date.now() - 1000).toISOString();

function memoryStore(initial: StoredSession | null = null) {
  let value = initial;
  const calls: string[] = [];
  const store: SessionStore = {
    load: async () => value,
    save: async (s) => { calls.push('save'); value = s; },
    clear: async () => { calls.push('clear'); value = null; },
  };
  return { store, calls, get value() { return value; } };
}

function setup(initial: StoredSession | null = null) {
  const mem = memoryStore(initial);
  TestBed.configureTestingModule({ providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting(), { provide: SESSION_STORE, useValue: mem.store }] });
  TestBed.inject(ConfigService).apply({ apiUrl: 'https://api.exemplo.ao/api/v1' }, true);
  return { mem, auth: TestBed.inject(AuthService), http: TestBed.inject(HttpTestingController), router: TestBed.inject(Router) };
}

describe('AuthService (app)', () => {
  it('restore(): recupera uma sessão válida do armazenamento', async () => {
    const { auth } = setup({ token: 'abc', expiresAt: future(), user });
    expect(auth.token).toBeNull();
    await auth.restore();
    expect(auth.token).toBe('abc');
    expect(auth.user()?.name).toBe('Ana');
    expect(auth.isAdmin()).toBe(false);
  });

  it('restore(): sessão expirada é descartada e apagada; falha do armazenamento não lança', async () => {
    const a = setup({ token: 'abc', expiresAt: past(), user });
    await a.auth.restore();
    expect(a.auth.token).toBeNull();
    expect(a.mem.value).toBeNull();
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting(), { provide: SESSION_STORE, useValue: { load: async () => { throw new Error('keystore'); }, save: async () => undefined, clear: async () => undefined } }] });
    const auth = TestBed.inject(AuthService);
    await expect(auth.restore()).resolves.toBeUndefined();
    expect(auth.isAuthenticated()).toBe(false);
  });

  it('login(): guarda a sessão no armazenamento e passa a ter token', async () => {
    const { auth, http, mem } = setup();
    const p = auth.login('a@b.pt', 'segredo-longo');
    http.expectOne('https://api.exemplo.ao/api/v1/auth/login').flush({ token: 'novo', expiresAt: future(), user });
    await p;
    expect(auth.token).toBe('novo');
    expect(mem.value?.token).toBe('novo');
    expect(mem.calls).toContain('save');
  });

  it('login(): erro do servidor não deixa sessão nem grava nada', async () => {
    const { auth, http, mem } = setup();
    const p = auth.login('a@b.pt', 'errada');
    http.expectOne('https://api.exemplo.ao/api/v1/auth/login').flush({ error: { code: 'INVALID_CREDENTIALS', message: 'Email ou palavra-passe incorretos.' } }, { status: 401, statusText: 'Unauthorized' });
    await expect(p).rejects.toBeTruthy();
    expect(auth.token).toBeNull();
    expect(mem.calls).not.toContain('save');
  });

  it('logout(): apaga o token localmente SEMPRE (mesmo sem rede) e avisa o servidor', async () => {
    const { auth, http, mem, router } = setup({ token: 'abc', expiresAt: future(), user });
    await auth.restore();
    const nav = vi.fn(async (..._args: unknown[]) => true); // com parâmetros declarados, mock.calls é unknown[][] (e não [][])
    (router as unknown as { navigate: unknown }).navigate = nav;
    const p = auth.logout();
    await new Promise((r) => setTimeout(r, 0)); // o token local é apagado primeiro; só depois sai o aviso ao servidor
    expect(auth.token).toBeNull();
    const req = http.expectOne('https://api.exemplo.ao/api/v1/auth/logout');
    expect(req.request.headers.get('Authorization')).toBe('Bearer abc');
    req.error(new ProgressEvent('error'), { status: 0 });
    await p;
    expect(auth.token).toBeNull();
    expect(mem.value).toBeNull();
    expect(nav.mock.calls[0][0]).toEqual(['/login']);
  });

  it('expire()/checkExpiry(): 401 ou sessão expirada ao retomar => limpa e vai para o login com expired=1', async () => {
    const { auth, mem, router } = setup({ token: 'abc', expiresAt: future(), user });
    await auth.restore();
    const nav = vi.fn(async (..._args: unknown[]) => true);
    (router as unknown as { navigate: unknown }).navigate = nav;
    auth.expire();
    await Promise.resolve();
    expect(auth.token).toBeNull();
    expect(mem.value).toBeNull();
    expect(nav.mock.calls[0]).toEqual([['/login'], { queryParams: { expired: '1' } }]);
  });
});
