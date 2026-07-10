export const actors = {
  author: 'author.alex',
  reviewer: 'reviewer.riley',
  approver: 'approver.morgan',
  admin: 'admin.sam',
  multiRole: 'multi.taylor',
} as const;

export type ActorName = keyof typeof actors;
export type ActorSubject = (typeof actors)[ActorName];

export function actorHeaders(actor: ActorSubject): Record<string, string> {
  return { 'X-Test-Actor': actor };
}
