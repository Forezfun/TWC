import { Directive, Injectable, OnDestroy, OnInit, TemplateRef, inject, signal } from '@angular/core';
import { ActivatedRoute } from '@angular/router';

@Injectable({ providedIn: 'root' })
export class ActionDock {
  readonly view = signal<{ route: ActivatedRoute; template: TemplateRef<unknown> } | null>(null);
}

@Directive({ selector: 'ng-template[twcActions]' })
export class ActionDockTemplate implements OnInit, OnDestroy {
  private readonly dock = inject(ActionDock);
  private readonly view = {
    route: inject(ActivatedRoute),
    template: inject<TemplateRef<unknown>>(TemplateRef),
  };
  ngOnInit(): void { this.dock.view.set(this.view); }
  ngOnDestroy(): void {
    if (this.dock.view() === this.view) this.dock.view.set(null);
  }
}
