import type { ElementRef } from '@angular/core';
import { ChangeDetectionStrategy, Component, computed, inject, signal, viewChild } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router } from '@angular/router';
import { filter, map } from 'rxjs';

import { AuthStore } from '../core/auth.store';
import { resolveHelpTopic } from '../core/help.registry';

@Component({
  selector: 'app-help-dialog',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <button
      #trigger
      type="button"
      class="icon-button"
      [attr.aria-label]="'Help for ' + topic().title"
      [title]="'Help for ' + topic().title"
      (click)="open()"
    >
      <i class="pi pi-question-circle" aria-hidden="true"></i>
      <span class="sr-only">Open contextual help</span>
    </button>

    <dialog #dialog aria-labelledby="context-help-title" aria-describedby="context-help-purpose" (close)="restoreFocus()">
      <div class="help-shell">
        <header>
          <div>
            <span class="help-context">Contextual help</span>
            <h2 id="context-help-title">{{ topic().title }}</h2>
            <p>{{ roleLabel() }}</p>
          </div>
          <button #closeButton type="button" class="icon-button" aria-label="Close contextual help" (click)="close()">
            <i class="pi pi-times" aria-hidden="true"></i>
          </button>
        </header>

        <div class="help-content">
          <section aria-labelledby="help-purpose-title">
            <h3 id="help-purpose-title">Purpose</h3>
            <p id="context-help-purpose">{{ topic().purpose }}</p>
          </section>

          <section aria-labelledby="help-actions-title">
            <h3 id="help-actions-title">What you can do here</h3>
            @if (topic().actions.length) {
              <ul>
                @for (action of topic().actions; track action.label) { <li>{{ action.label }}</li> }
              </ul>
            } @else {
              <p>Your current role can inspect this screen but has no mutation command here.</p>
            }
          </section>

          @if (topic().terms.length) {
            <section aria-labelledby="help-terms-title">
              <h3 id="help-terms-title">Key terms</h3>
              <dl>
                @for (entry of topic().terms; track entry.term) {
                  <div><dt>{{ entry.term }}</dt><dd>{{ entry.meaning }}</dd></div>
                }
              </dl>
            </section>
          }

          <section class="recovery" aria-labelledby="help-recovery-title">
            <h3 id="help-recovery-title">Recovery</h3>
            <p>{{ topic().recovery }}</p>
          </section>
        </div>

        <footer>
          <button type="button" class="button" (click)="close()">Close help</button>
        </footer>
      </div>
    </dialog>
  `,
  styles: `
    :host { display: contents; }
    dialog {
      width: min(100% - 2rem, 32rem);
      max-height: min(48rem, calc(100vh - 2rem));
      margin: auto 1rem auto auto;
      padding: 0;
      overflow: hidden;
      border: 1px solid var(--border-strong);
      border-radius: 7px;
      background: var(--surface);
      color: var(--text);
      box-shadow: 0 24px 64px rgb(0 0 0 / 28%);
      overscroll-behavior: contain;
    }
    dialog::backdrop { background: rgb(10 18 15 / 48%); }
    .help-shell { display: grid; grid-template-rows: auto minmax(0, 1fr) auto; max-height: inherit; }
    header { display: flex; align-items: flex-start; justify-content: space-between; gap: 1rem; padding: 1.2rem; border-bottom: 1px solid var(--border); }
    header p { margin: 0.3rem 0 0; color: var(--text-muted); font-size: 0.78rem; }
    .help-context { display: block; margin-bottom: 0.25rem; color: var(--accent-text); font-size: 0.7rem; font-weight: 800; text-transform: uppercase; }
    .help-content { overflow-y: auto; padding: 0 1.2rem; }
    section { padding: 1.1rem 0; border-bottom: 1px solid var(--border); }
    section:last-child { border-bottom: 0; }
    section p { margin: 0.4rem 0 0; color: var(--text-muted); }
    ul { display: grid; gap: 0.45rem; margin: 0.65rem 0 0; padding-left: 1.2rem; }
    dl { display: grid; gap: 0.75rem; margin: 0.7rem 0 0; }
    dl div { padding-left: 0.75rem; border-left: 2px solid var(--border-strong); }
    dt { font-weight: 750; }
    dd { margin: 0.25rem 0 0; color: var(--text-muted); line-height: 1.45; }
    .recovery { margin: 1rem 0; padding: 0.9rem; border: 1px solid var(--warning-border); border-radius: 6px; background: var(--warning-soft); }
    .recovery p { color: var(--warning-text); }
    footer { display: flex; justify-content: flex-end; padding: 0.9rem 1.2rem; border-top: 1px solid var(--border); background: var(--surface-raised); }
    @media (max-width: 560px) {
      dialog { width: 100%; max-width: none; height: 100dvh; max-height: none; margin: 0; border: 0; border-radius: 0; }
      .help-shell { height: 100%; }
      header { padding-top: max(1.2rem, env(safe-area-inset-top)); }
      footer { padding-bottom: max(0.9rem, env(safe-area-inset-bottom)); }
    }
  `,
})
export class HelpDialogComponent {
  private readonly router = inject(Router);
  private readonly auth = inject(AuthStore);
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');
  private readonly trigger = viewChild.required<ElementRef<HTMLButtonElement>>('trigger');
  private readonly closeButton = viewChild.required<ElementRef<HTMLButtonElement>>('closeButton');
  private readonly navigation = toSignal(this.router.events.pipe(
    filter((event): event is NavigationEnd => event instanceof NavigationEnd),
    map((event) => event.urlAfterRedirects),
  ), { initialValue: this.router.url });
  private readonly context = computed(() => {
    this.navigation();
    let snapshot = this.router.routerState.snapshot.root;
    while (snapshot.firstChild) snapshot = snapshot.firstChild;
    return {
      key: String(snapshot.data['helpTopic'] ?? 'error'),
      step: snapshot.queryParamMap.get('step'),
    };
  });
  readonly topic = computed(() => resolveHelpTopic(this.context().key, this.context().step, this.auth.roles()));
  readonly opened = signal(false);
  readonly roleLabel = computed(() => this.auth.roles().length ? `Guidance for ${this.auth.roles().map(this.humanize).join(', ')}` : 'General guidance');

  open(): void {
    const dialog = this.dialog().nativeElement;
    if (dialog.open) return;
    this.opened.set(true);
    dialog.showModal();
    queueMicrotask(() => this.closeButton().nativeElement.focus());
  }

  close(): void {
    const dialog = this.dialog().nativeElement;
    if (dialog.open) dialog.close();
  }

  restoreFocus(): void {
    this.opened.set(false);
    queueMicrotask(() => this.trigger().nativeElement.focus());
  }

  private readonly humanize = (value: string): string => {
    const lower = value.toLowerCase().replaceAll('_', ' ');
    return lower.charAt(0).toUpperCase() + lower.slice(1);
  };
}
