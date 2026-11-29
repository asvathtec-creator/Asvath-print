import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { AuthService } from './auth.service';
import { ConfigService } from './config.service';

describe('AuthService', () => {
  beforeEach(() => {
    sessionStorage.clear();
    TestBed.configureTestingModule({ providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()] });
    (TestBed.inject(ConfigService) as unknown as { url: string }).url = 'http://api.test/api/v1';
  });
  const user = { id: '1', email: 'a@b.pt', name: 'A', role: 'ADMIN', active: true, createdAt: '2026-01-01T00:00:00Z', lastLoginAt: null };

  it('login guarda a sessão e terminar sessão limpa tudo', async () => {
    const auth = TestBed.inject(AuthService);
    const http = TestBed.inject(HttpTestingController);
    const p = auth.login('a@b.pt', 'x');
    const req = http.expectOne('http://api.test/api/v1/auth/login');
    expect(req.request.method).toBe('POST');
    req.flush({ token: 'usr_t', expiresAt: new Date(Date.now() + 3_600_000).toISOString(), user });
    await p;
    expect(auth.isAuthenticated()).toBe(true);
    expect(auth.isAdmin()).toBe(true);
    expect(auth.token).toBe('usr_t');
    const out = auth.logout(false);
    http.expectOne('http://api.test/api/v1/auth/logout').flush(null, { status: 204, statusText: 'No Content' });
    await out;
    expect(auth.isAuthenticated()).toBe(false);
    expect(sessionStorage.getItem('asv.session')).toBeNull();
  });

  it('sessão expirada não é aceite', () => {
    sessionStorage.setItem('asv.session', JSON.stringify({ token: 't', expiresAt: '2000-01-01T00:00:00Z', user }));
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()] });
    expect(TestBed.inject(AuthService).token).toBeNull();
  });
});
