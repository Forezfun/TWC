import { Injectable, signal } from '@angular/core';

/** Текущий родитель узла — чтобы «Назад» вело на уровень выше, а не в историю браузера. */
@Injectable({ providedIn: 'root' })
export class NavState {
  readonly backAction = signal<(() => void) | null>(null);
  readonly instructionAudience = signal<string | null>(null);
  readonly parentId = signal<number | null>(null);
}
