import { Component, DestroyRef, ElementRef, afterNextRender, computed, inject, input, signal } from '@angular/core';
import { pictogramImageUrl } from '../core/pictogram-catalog';

@Component({
  selector: 'twc-pictogram-thumbnail',
  host: { '[style.width.px]': 'size()', '[style.height.px]': 'size()' },
  styles: [':host { position: relative; display: block; max-inline-size: 100%; overflow: hidden; } img { position: absolute; inset: 0; margin: auto; max-inline-size: calc(100% - 4px); max-block-size: calc(100% - 4px); border-radius: 8px; }'],
  template: `
    @if (visible()) {
      <img [src]="image()" alt="" loading="lazy" decoding="async" />
    }
  `,
})
export class PictogramThumbnail {
  readonly url = input.required<string>();
  readonly size = input.required<number>();
  protected readonly visible = signal(false);
  protected readonly image = computed(() => pictogramImageUrl(this.url()));

  constructor() {
    const element = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    const destroy = inject(DestroyRef);
    afterNextRender(() => {
      if (typeof IntersectionObserver === 'undefined') {
        this.visible.set(true);
        return;
      }
      const observer = new IntersectionObserver((entries) => {
        if (entries.some((entry) => entry.isIntersecting && entry.intersectionRatio > 0)) {
          this.visible.set(true);
          observer.disconnect();
        }
      }, { threshold: 0.01 });
      observer.observe(element);
      destroy.onDestroy(() => observer.disconnect());
    });
  }
}
