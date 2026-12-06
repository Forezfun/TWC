import { HttpClient, httpResource } from '@angular/common/http';
import { DatePipe } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { Api } from '../../core/api';
import { errorText } from '../../core/admin-api';

interface ApiKey {
  id: number;
  hint: string;
  owner_id: number | null;
  created_at: string;
}

@Component({
  imports: [DatePipe],
  styles: [`
    .key-actions { display: flex; flex-wrap: wrap; gap: 8px; }
    dialog {
      width: min(34rem, calc(100% - 24px));
      box-sizing: border-box;
      border: 1px solid var(--line);
      border-radius: var(--radius);
      padding: 20px;
      color: var(--text);
      background: var(--white);
    }
    dialog::backdrop { background: #12232d66; }
  `],
  template: `
    <h2>API</h2>
    <p>Базовый доступ подходит для работы с темами и черновиками. Полный доступ открывает весь API админ-панели.</p>
    <div class="key-actions">
      <button class="btn btn--primary" type="button" [disabled]="busy()" (click)="create()">Создать ключ базового доступа</button>
      <button class="btn btn--secondary" type="button" [disabled]="busy()"
        (click)="fullAccess.showModal()">Создать ключ полного доступа</button>
    </div>
    <dialog #fullAccess aria-labelledby="full-access-title">
      <h3 id="full-access-title">Создать ключ полного доступа?</h3>
      <p>Ключ сможет управлять сценариями, заявками, сотрудниками и другими ключами.</p>
      <div class="key-actions">
        <button class="btn btn--secondary" type="button" autofocus (click)="fullAccess.close()">Отмена</button>
        <button class="btn btn--danger" type="button" (click)="create(true); fullAccess.close()">Создать ключ</button>
      </div>
    </dialog>
    @if (created(); as key) {
      <div class="notice notice--ok">
        <p>Скопируйте ключ. После закрытия он больше не будет показан.</p>
        <input class="input" aria-label="Новый API-ключ" [value]="key" readonly />
        <button class="btn btn--secondary" type="button" (click)="created.set(null)">Скрыть ключ</button>
      </div>
    }
    @if (error()) { <p class="notice notice--err" role="alert">{{ error() }}</p> }
    @if (keys.isLoading()) { <p role="status">Загружаем ключи…</p> }
    @else if (keys.error()) {
      <p role="alert">Не удалось загрузить ключи.</p>
      <button class="btn btn--secondary" type="button" (click)="keys.reload()">Повторить</button>
    } @else {
      <ul class="stack">
        @for (key of keys.value(); track key.id) {
          <li>
            {{ key.owner_id ? "Полный доступ" : "Базовый доступ" }} <code>…{{ key.hint }}</code> · {{ key.created_at | date: 'dd.MM.yyyy HH:mm' }}
            <button type="button" class="btn btn--danger" [disabled]="busy()"
              [attr.aria-label]="'Отозвать ключ ' + key.hint"
              (click)="selected.set(key); confirmation.showModal()">Отозвать</button>
          </li>
        } @empty { <li>Ключей пока нет.</li> }
      </ul>
    }
    <dialog #confirmation aria-labelledby="revoke-title" (close)="selected.set(null)">
      <h3 id="revoke-title">Отозвать ключ …{{ selected()?.hint }}?</h3>
      <p>Запросы с этим ключом перестанут работать.</p>
      <div class="key-actions">
        <button class="btn btn--secondary" type="button" autofocus (click)="confirmation.close()">Отмена</button>
        <button class="btn btn--danger" type="button" (click)="revoke(); confirmation.close()">Отозвать ключ</button>
      </div>
    </dialog>
  `,
})
export class AdminApiKeys {
  private readonly http = inject(HttpClient);
  private readonly endpoint = inject(Api).url('/admin/api-keys');
  protected readonly keys = httpResource<ApiKey[]>(() => this.endpoint);
  protected readonly created = signal<string | null>(null);
  protected readonly selected = signal<ApiKey | null>(null);
  protected readonly error = signal('');
  protected readonly busy = signal(false);

  protected create(fullAccess = false): void {
    this.busy.set(true);
    this.error.set('');
    this.http.post<ApiKey & { key: string }>(this.endpoint + (fullAccess ? "?full_access=true" : ""), {}).subscribe({
      next: (result) => {
        this.created.set(result.key);
        this.busy.set(false);
        this.keys.reload();
      },
      error: (error: unknown) => this.fail(error),
    });
  }

  protected revoke(): void {
    const key = this.selected();
    if (!key || this.busy()) return;
    this.busy.set(true);
    this.error.set('');
    this.http.delete(`${this.endpoint}/${key.id}`).subscribe({
      next: () => {
        if (this.created()?.endsWith(key.hint)) this.created.set(null);
        this.busy.set(false);
        this.keys.reload();
      },
      error: (error: unknown) => this.fail(error),
    });
  }

  private fail(error: unknown): void {
    this.error.set(errorText(error));
    this.busy.set(false);
  }
}
