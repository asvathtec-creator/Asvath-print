import { TestBed } from '@angular/core/testing';
import { Router, UrlTree, provideRouter } from '@angular/router';
import { AuthService } from './auth.service';
import { authGuard, roleGuard } from './guards';

function fakeAuth(token: string | null, role: 'ADMIN' | 'VIEWER' | null) {
  return { token, hasRole: (...r: string[]) => role !== null && r.includes(role) };
}

describe('guardas de rota', () => {
  const run = (guard: (...a: never[]) => unknown, auth: unknown) => {
    TestBed.configureTestingModule({ providers: [provideRouter([]), { provide: AuthService, useValue: auth }] });
    return TestBed.runInInjectionContext(() => (guard as () => unknown)());
  };
  it('sem sessão => redireciona para /login', () => {
    const r = run(authGuard as never, fakeAuth(null, null)) as UrlTree;
    expect(TestBed.inject(Router).serializeUrl(r)).toBe('/login');
  });
  it('com sessão => deixa passar', () => { expect(run(authGuard as never, fakeAuth('t', 'VIEWER'))).toBe(true); });
  it('VIEWER não entra em rotas de ADMIN; ADMIN entra', () => {
    const viewer = run(roleGuard('ADMIN') as never, fakeAuth('t', 'VIEWER')) as UrlTree;
    expect(TestBed.inject(Router).serializeUrl(viewer)).toBe('/visao-geral');
    TestBed.resetTestingModule();
    expect(run(roleGuard('ADMIN') as never, fakeAuth('t', 'ADMIN'))).toBe(true);
  });
});
