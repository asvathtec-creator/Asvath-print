import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from './auth.service';
import { Role } from './models';

/** Exige sessão. (A segurança real está no servidor; isto só evita ecrãs inúteis.) */
export const authGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  return auth.token ? true : inject(Router).createUrlTree(['/login']);
};

export const roleGuard = (...roles: Role[]): CanActivateFn => () => {
  const auth = inject(AuthService);
  if (!auth.token) return inject(Router).createUrlTree(['/login']);
  return auth.hasRole(...roles) ? true : inject(Router).createUrlTree(['/visao-geral']);
};

/** Quem já tem sessão não precisa do ecrã de login. */
export const guestGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  return auth.token ? inject(Router).createUrlTree(['/visao-geral']) : true;
};
