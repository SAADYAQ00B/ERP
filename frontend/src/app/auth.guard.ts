import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { Authservice } from './authservice';

export const authGuard: CanActivateFn = async () => {
  const auth = inject(Authservice);
  const router = inject(Router);

  if (!auth.ready()) await auth.check();
  return auth.user() ? true : router.createUrlTree(['/login']);
};  