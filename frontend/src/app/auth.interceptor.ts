import { HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, throwError } from 'rxjs';
import { Authservice } from './authservice';

export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const auth = inject(Authservice);
  const router = inject(Router);


    req = req.clone({ withCredentials: true });
    
  return next(req).pipe(
    catchError(err => {
      if (err.status === 401 && !req.url.includes('/Auth/login')) {
        auth.user.set(null);
        router.navigate(['/login']);
      }
      return throwError(() => err);
    })
  );
};