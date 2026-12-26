import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject, Injector } from '@angular/core';
import { tap } from 'rxjs';
import { Auth } from './auth';

/** Shows the sign-in page when the session ends while the app is open. */
export const sessionInterceptor: HttpInterceptorFn = (request, next) => {
  const injector = inject(Injector);
  return next(request).pipe(
    tap({
      error: (error: HttpErrorResponse) => {
        if (error.error?.code === 'not_authenticated') {
          injector.get(Auth).user.set(null);
        }
      },
    }),
  );
};
