import { Directive, Input, HostListener } from '@angular/core';

@Directive({ selector: '[appPrefetchOnHover]', standalone: true })
export class PrefetchOnHoverDirective {
  @Input('appPrefetchOnHover') loadFn!: () => void;

  @HostListener('mouseenter') onHover() {
    this.loadFn();
  }
}
