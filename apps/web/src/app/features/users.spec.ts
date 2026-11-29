import { TestBed } from '@angular/core/testing';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { ApiService } from '../core/api.service';
import { AuthService } from '../core/auth.service';
import { UsersPage } from './users';

describe('UsersPage', () => {
  it('o administrador não pode desativar nem mudar o papel da própria conta (controlos desativados)', async () => {
    const me = { id: 'me', email: 'a@b.pt', name: 'Eu', role: 'ADMIN', active: true, createdAt: '2026-01-01T00:00:00Z', lastLoginAt: null };
    const api = { users: async () => ({ items: [me, { ...me, id: 'x', name: 'Outro', role: 'VIEWER' }] }) };
    TestBed.configureTestingModule({ imports: [UsersPage], providers: [provideNoopAnimations(), { provide: ApiService, useValue: api }, { provide: AuthService, useValue: { user: () => me } }] });
    const fixture = TestBed.createComponent(UsersPage);
    fixture.detectChanges(); await fixture.whenStable(); fixture.detectChanges();
    const rows: HTMLElement[] = Array.from(fixture.nativeElement.querySelectorAll('tbody tr'));
    expect(rows.length).toBe(2);
    expect((rows[0].querySelector('select') as HTMLSelectElement).disabled).toBe(true);
    expect((rows[0].querySelector('button') as HTMLButtonElement).disabled).toBe(true);
    expect((rows[1].querySelector('button') as HTMLButtonElement).disabled).toBe(false);
  });
});
