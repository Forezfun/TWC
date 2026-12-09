import { Component, ElementRef, inject, output, signal, viewChild } from '@angular/core';
import { PictogramApi } from '../../core/pictogram-api';
import { PictogramPicker } from './pictogram-picker';

@Component({
  selector: 'twc-pictogram-dialog',
  imports: [PictogramPicker],
  template: `
    <dialog #dialog class="stack" [attr.aria-label]="title()">
      <h3 tabindex="-1" autofocus>{{ title() }}</h3>
      <twc-pictogram-picker [library]="library" [selectedUrl]="selected()" (picked)="choose($event)" />
      <div class="actions">
        <button type="button" class="btn btn--secondary btn--sm" (click)="choose(null)">Значок по умолчанию</button>
        <button type="button" class="btn btn--ghost btn--sm" (click)="dialog.close()">Закрыть</button>
      </div>
    </dialog>
  `,
  styles: `
    dialog {
      width: min(700px, calc(100% - 24px)); max-height: 85dvh; padding: 18px;
      border: 1px solid var(--line); border-radius: var(--radius);
    }
    dialog::backdrop { background: #12232d66; }
    .actions { display: flex; flex-wrap: wrap; gap: 8px; }
  `,
})
export class PictogramDialog {
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');
  private readonly picker = viewChild.required(PictogramPicker);
  private readonly requested = signal(false);
  readonly chosen = output<string | null>();
  protected readonly title = signal('Пиктограмма роли');
  protected readonly selected = signal<string | null>(null);
  protected readonly library = inject(PictogramApi).library(this.requested);

  open(url?: string | null, title = 'Пиктограмма роли'): void {
    this.title.set(title);
    this.selected.set(url ?? null);
    this.picker().reset();
    this.requested.set(true);
    this.dialog().nativeElement.scrollTop = 0;
    this.dialog().nativeElement.showModal();
  }

  protected choose(url: string | null): void {
    this.chosen.emit(url);
    this.dialog().nativeElement.close();
  }
}
