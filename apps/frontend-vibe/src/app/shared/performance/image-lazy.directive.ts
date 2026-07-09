import { Directive, Input, ElementRef, Renderer2, inject } from '@angular/core';

@Directive({ selector: '[appLazyLoad]', standalone: true })
export class ImageLazyDirective {
  @Input('appLazyLoad') src!: string;

  private el = inject(ElementRef);
  private renderer = inject(Renderer2);

  constructor() {
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        this.renderer.setAttribute(this.el.nativeElement, 'src', this.src);
        observer.disconnect();
      }
    }, { rootMargin: '100px' });
    observer.observe(this.el.nativeElement);
  }
}
