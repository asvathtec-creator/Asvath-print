import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from './auth.service';

/** Exige sessão (a segurança real está no servidor). */
export const authGuard: CanActivateFn = () => (inject(AuthService).token ? true : inject(Router).createUrlTree(['/login']));
export const guestGuard: CanActivateFn = () => (inject(AuthService).token ? inject(Router).createUrlTree(['/app/resumo']) : true);
