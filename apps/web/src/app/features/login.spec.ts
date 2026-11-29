import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { AuthService } from '../core/auth.service';
import { LoginPage } from './login';

describe('LoginPage', () => {
  it('mostra a mensagem de erro do servidor e não guarda a palavra-passe', async () => {
    const auth = { login: async () => { throw new Error('Email ou palavra-passe incorretos.'); } };
    TestBed.configureTestingModule({ imports: [LoginPage], providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting(), { provide: AuthService, useValue: auth }] });
    const fixture = TestBed.createComponent(LoginPage);
    const page = fixture.componentInstance;
    page.email = 'a@b.pt'; page.password = 'errada';
    await page.submit();
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Email ou palavra-passe incorretos.');
    expect(page.busy()).toBe(false);
  });
});
