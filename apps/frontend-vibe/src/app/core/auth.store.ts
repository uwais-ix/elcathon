import { computed, Injectable, signal } from '@angular/core';

import type { components } from '@elcathon/api-client';

type Role = components['schemas']['Role'];
type Session = components['schemas']['Session'];

export interface TestActor {
  subject: string;
  displayName: string;
  roles: readonly Role[];
}

export const TEST_ACTORS: readonly TestActor[] = [
  { subject: 'author.alex', displayName: 'Alex Author', roles: ['AUTHOR'] },
  { subject: 'reviewer.riley', displayName: 'Riley Reviewer', roles: ['REVIEWER'] },
  { subject: 'approver.morgan', displayName: 'Morgan Approver', roles: ['APPROVER'] },
  { subject: 'admin.sam', displayName: 'Sam Admin', roles: ['ADMIN'] },
  {
    subject: 'multi.taylor',
    displayName: 'Taylor Multi-role',
    roles: ['AUTHOR', 'REVIEWER', 'APPROVER', 'ADMIN'],
  },
] as const;

const ACTOR_STORAGE_KEY = 'elcathon-test-actor';
const TOKEN_STORAGE_KEY = 'elcathon-access-token';

@Injectable({ providedIn: 'root' })
export class AuthStore {
  readonly localActorMode = signal(this.isLocalHost());
  readonly selectedActor = signal<string | null>(this.initialActor());
  readonly serverSession = signal<Session | null>(null);
  readonly actor = computed(() => {
    const session = this.serverSession();
    if (session) {
      return {
        subject: session.actor.subject,
        displayName: session.actor.displayName,
        roles: session.roles as readonly Role[],
      } satisfies TestActor;
    }
    return TEST_ACTORS.find((candidate) => candidate.subject === this.selectedActor()) ?? null;
  });
  readonly displayName = computed(() => this.actor()?.displayName ?? 'Not signed in');
  readonly roles = computed(() => this.actor()?.roles ?? []);

  accessToken(): string | null {
    return localStorage.getItem(TOKEN_STORAGE_KEY);
  }

  testActor(): string | null {
    return this.localActorMode() ? this.selectedActor() : null;
  }

  hasRole(role: Role): boolean {
    return this.roles().includes(role);
  }

  selectActor(subject: string): void {
    this.serverSession.set(null);
    this.selectedActor.set(subject);
    sessionStorage.setItem(ACTOR_STORAGE_KEY, subject);
  }

  acceptSession(session: Session): void {
    this.serverSession.set(session);
  }

  private initialActor(): string | null {
    if (!this.isLocalHost()) {
      return null;
    }
    return sessionStorage.getItem(ACTOR_STORAGE_KEY) ?? 'author.alex';
  }

  private isLocalHost(): boolean {
    return ['localhost', '127.0.0.1'].includes(window.location.hostname);
  }
}
