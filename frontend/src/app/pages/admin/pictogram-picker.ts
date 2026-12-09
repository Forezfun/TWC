import { HttpResourceRef } from '@angular/common/http';
import { Component, computed, input, linkedSignal, output, signal } from '@angular/core';
import { PICTOGRAM_CATEGORIES, PictogramCategory, PictogramLibrary, isArasaacPictogram, pictogramImageUrl } from '../../core/pictogram-catalog';
import { ArasaacCredit } from '../../ui/arasaac-credit';
import { PictogramThumbnail } from '../../ui/pictogram-thumbnail';
import { PictogramPages } from './pictogram-pages';
import { pictogramSearch } from './pictogram-search';

@Component({
  selector: 'twc-pictogram-picker',
  imports: [ArasaacCredit, PictogramPages, PictogramThumbnail],
  template: `
    @if (library().isLoading()) {
      <p role="status">Загружаем пиктограммы…</p>
    } @else if (library().error()) {
      <p role="alert">Не удалось загрузить пиктограммы.</p>
      <button type="button" class="btn btn--secondary btn--sm" (click)="library().reload()">Повторить</button>
    } @else if (!symbols().length) {
      @if (library().hasValue()) { <p>{{ emptyMessage() }}</p> }
    } @else {
      <input class="input" type="search" placeholder="Поиск пиктограмм…" aria-label="Поиск пиктограмм"
        maxlength="80" [value]="query()" (input)="query.set($event.target.value)" />
      <div class="symbol-filters" role="group" aria-label="Категории пиктограмм">
        <button type="button" class="btn btn--ghost btn--sm" [attr.aria-pressed]="category() === null"
          (click)="category.set(null)">Все</button>
        @for (option of categories(); track option) {
          <button type="button" class="btn btn--ghost btn--sm" [attr.aria-pressed]="category() === option"
            (click)="category.set(option)">{{ option }}</button>
        }
      </div>
      @if (matches().length > pageSize) {
        <twc-pictogram-pages [(page)]="page" [total]="matches().length" [pageSize]="pageSize" />
      }
      @if (pageSymbols().length) {
        <div class="symbol-grid">
          @for (symbol of pageSymbols(); track symbol.id) {
            <button type="button" class="symbol-button" [attr.aria-pressed]="selectedImage() === symbol.url"
              [disabled]="disabled()" (click)="picked.emit(symbol.url)">
              <twc-pictogram-thumbnail [url]="symbol.url" [size]="40" />
              <span>{{ symbol.title }}</span>
            </button>
          }
        </div>
        @if (showCredit()) { <twc-arasaac-credit /> }
      } @else {
        <p role="status">Пиктограммы не найдены.</p>
      }
    }
    <ng-content />
  `,
  styles: `
    :host { display: grid; min-inline-size: 0; gap: 8px; }
    .symbol-filters {
      display: flex; flex-wrap: wrap; gap: 4px; background: #f2f7f8; padding: 3px; border-radius: 10px;
    }
    .symbol-filters .btn { min-inline-size: 0; max-inline-size: 100%; overflow-wrap: anywhere; }
    .symbol-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 104px), 1fr)); gap: 7px; }
    .symbol-button {
      display: grid;
      grid-template-columns: minmax(0, 1fr);
      grid-template-rows: auto 1fr;
      min-inline-size: 0;
      min-block-size: 44px;
      justify-items: center;
      align-items: start;
      gap: 5px;
      padding: 6px;
      background: var(--white);
      color: inherit;
      border: 1px solid var(--line);
      border-radius: 10px;
      font: inherit;
      font-size: .75rem;
      text-align: center;
      overflow-wrap: anywhere;
    }
    button[aria-pressed='true'] { border-color: var(--primary); background: var(--card); }
    .symbol-button:disabled { opacity: .55; }
    .symbol-button span { max-inline-size: 100%; }
    .symbol-button twc-pictogram-thumbnail { background: var(--card); border-radius: 6px; }
  `,
})
export class PictogramPicker {
  readonly library = input.required<HttpResourceRef<PictogramLibrary | undefined>>();
  readonly selectedUrl = input<string | null>(null);
  readonly disabled = input(false);
  readonly emptyMessage = input('В каталоге пока нет пиктограмм.');
  readonly picked = output<string>();
  protected readonly selectedImage = computed(() => pictogramImageUrl(this.selectedUrl() ?? ''));
  protected readonly query = signal('');
  protected readonly category = signal<PictogramCategory | null>(null);
  protected readonly symbols = computed(() => {
    const library = this.library();
    return library.hasValue() ? library.value().pictograms : [];
  });
  protected readonly categories = computed(() => {
    const available = new Set(this.symbols().map(({ category }) => category));
    return PICTOGRAM_CATEGORIES.filter((category) => available.has(category));
  });
  private readonly candidates = computed(() => {
    const category = this.category();
    const symbols = this.symbols();
    return category ? symbols.filter((symbol) => symbol.category === category) : symbols;
  });
  protected readonly matches = pictogramSearch(this.candidates, this.query);
  protected readonly pageSize = 24;
  protected readonly page = linkedSignal({ source: this.matches, computation: () => 0 });
  protected readonly pageSymbols = computed(() => {
    const start = this.page() * this.pageSize;
    return this.matches().slice(start, start + this.pageSize);
  });
  protected readonly showCredit = computed(() => this.pageSymbols().some(({ url }) => isArasaacPictogram(url)));

  reset(): void {
    this.query.set('');
    this.category.set(null);
    this.page.set(0);
  }
}
