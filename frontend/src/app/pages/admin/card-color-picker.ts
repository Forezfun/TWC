import { Component, ElementRef, afterRenderEffect, input, output, signal, viewChild } from '@angular/core';
import iro from '@jaames/iro';

@Component({
  selector: 'twc-card-color-picker',
  template: `
    <details class="card">
      <summary>
        <span class="swatch" [style.background-color]="value() || '#e6f3f5'" aria-hidden="true"></span>
        Цвет карточки
      </summary>
      <div class="stack controls">
        <div #wheel aria-hidden="true"></div>
        <label class="field">HEX
          <input #hex class="input" type="text" maxlength="7" placeholder="#E6F3F5"
            [value]="value() ?? ''" [attr.aria-invalid]="invalid()" (input)="enterHex(hex)"
            (blur)="invalid() && resetInput(hex)" (keydown.enter)="$event.preventDefault(); hex.blur()" />
        </label>
        @if (invalid()) { <p role="status">Введите цвет в формате #RRGGBB.</p> }
        <button type="button" class="btn btn--ghost" (click)="resetInput(hex); hex.value = ''; changed.emit(null)">Вернуть цвет по умолчанию</button>
      </div>
    </details>
  `,
  styles: `
    summary { cursor: pointer; font-weight: 600; }
    .swatch { display: inline-block; vertical-align: middle; width: 20px; height: 20px;
      border: 1px solid var(--line); border-radius: 50%; margin-inline: 5px; }
    .controls { margin-top: 12px; }
    .input { max-inline-size: 13ch; }
  `,
})
export class CardColorPicker {
  readonly value = input<string | null>(null);
  readonly changed = output<string | null>();
  protected readonly invalid = signal(false);
  private readonly wheel = viewChild.required<ElementRef<HTMLElement>>('wheel');
  private picker?: ReturnType<typeof iro.ColorPicker>;

  constructor() {
    afterRenderEffect((cleanup) => {
      const color = this.value() || '#e6f3f5';
      const picker = this.picker ??= iro.ColorPicker(this.wheel().nativeElement, { width: 168, color });
      if (picker.color.hexString !== color.toLowerCase()) picker.color.hexString = color;
      const onInput = (color: typeof picker.color) => {
        this.invalid.set(false);
        this.changed.emit(color.hexString);
      };
      picker.on('input:change', onInput);
      cleanup(() => picker.off('input:change', onInput));
    });
  }

  protected enterHex(field: HTMLInputElement): void {
    const value = field.value.trim();
    const hex = value.startsWith('#') ? value : '#' + value;
    this.invalid.set(!!value && !/^#[0-9a-f]{6}$/i.test(hex));
    if (!this.invalid()) this.changed.emit(value ? hex : null);
  }

  protected resetInput(field: HTMLInputElement): void {
    this.invalid.set(false);
    field.value = this.value() ?? '';
  }
}
