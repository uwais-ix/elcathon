import { inject } from '@angular/core';
import { type CanActivateFn, Router } from '@angular/router';

import type { components } from '@elcathon/api-client';

import { AuthStore } from './auth.store';

type Role = components['schemas']['Role'];

export function requireRole(...roles: Role[]): CanActivateFn {
  return (_route, state) => {
    const auth = inject(AuthStore);
    if (!auth.localActorMode() || roles.some((role) => auth.hasRole(role))) {
      return true;
    }
    return inject(Router).createUrlTree(['/error'], {
      queryParams: { code: 'ACCESS_DENIED', returnUrl: state.url },
    });
  };
}
