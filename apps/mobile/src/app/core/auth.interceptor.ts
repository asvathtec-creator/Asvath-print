import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, throwError } from 'rxjs';
import { AuthService } from './auth.service';
import { ConfigService } from './config.service';

/** Junta o token aos pedidos à API e, em 401 (fora do login), limpa a sessão e vai para o login. */
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const config = inject(ConfigService);
  const auth = inject(AuthService);
  if (!req.url.startsWith(config.apiUrl)) return next(req);
  const isLogin = req.url.endsWith('/auth/login');
  const token = auth.token;
  const authed = token && !isLogin && !req.headers.has('Authorization') ? req.clone({ setHeaders: { Authorization: `Bearer ${token}` } }) : req;
  return next(authed).pipe(
    catchError((error: unknown) => {
      if (error instanceof HttpErrorResponse && error.status === 401 && !isLogin) auth.expire();
      return throwError(() => error);
    }),
  );
};
