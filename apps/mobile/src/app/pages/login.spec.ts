import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideIonicAngular } from '@ionic/angular/standalone';
import { AuthService } from '../core/auth.service';
import { LoginPage } from './login';

describe('LoginPage (app)', () => {
  it('mostra o erro do servidor e volta a permitir tentar', async () => {
    const auth = { login: async () => { throw new Error('Email ou palavra-passe incorretos.'); } };
    TestBed.configureTestingModule({ imports: [LoginPage], providers: [provideIonicAngular(), provideRouter([]), provideHttpClient(), provideHttpClientTesting(), { provide: AuthService, useValue: auth }] });
    const fixture = TestBed.createComponent(LoginPage);
    fixture.componentInstance.email = 'a@b.pt'; fixture.componentInstance.password = 'x';
    await fixture.componentInstance.submit();
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Email ou palavra-passe incorretos.');
    expect(fixture.componentInstance.busy()).toBe(false);
  });
});
