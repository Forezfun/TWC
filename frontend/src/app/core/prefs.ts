import { DOCUMENT } from '@angular/common';
import { Injectable, PLATFORM_ID, computed, effect, inject, signal } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';

export type TextSize = 'md' | 'lg' | 'xl';

const KEY = 'twc-prefs';
const quietAudiences = ['parents', 'specialists'] as const;
type QuietAudience = typeof quietAudiences[number];

interface StoredPrefs {
  textSize?: TextSize;
  sound?: boolean;
  roleSound?: Partial<Record<QuietAudience, boolean>>;
  warm?: boolean;
  onboarded?: boolean;
}

/** Настройки пользователя: размер текста и звук. Сохраняются между входами (правило 14). */
@Injectable({ providedIn: 'root' })
export class Prefs {
  private readonly doc = inject(DOCUMENT);
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));

  readonly textSize = signal<TextSize>('md');
  readonly sound = signal(true);
  readonly audience = signal<string | null>(null);
  private readonly roleSound = signal<Partial<Record<QuietAudience, boolean>>>({});
  private readonly quietAudience = computed(() => quietAudiences.find(role => role === this.audience()));
  readonly audioEnabledByDefault = computed(() => this.quietAudience() === undefined);
  readonly audioEnabled = computed(() => {
    const role = this.quietAudience();
    return role ? this.roleSound()[role] ?? false : this.sound();
  });
  readonly warm = signal(false);
  readonly onboarded = signal(false);

  constructor() {
    if (this.isBrowser) {
      try {
        const raw = localStorage.getItem(KEY);
        if (raw) {
          const saved = JSON.parse(raw) as StoredPrefs;
          if (saved.textSize) this.textSize.set(saved.textSize);
          if (typeof saved.sound === 'boolean') this.sound.set(saved.sound);
          const roleSound: StoredPrefs['roleSound'] = {};
          for (const role of quietAudiences) {
            const enabled = saved.roleSound?.[role];
            if (typeof enabled === 'boolean') roleSound[role] = enabled;
          }
          this.roleSound.set(roleSound);
          this.warm.set(saved.warm === true);
          this.onboarded.set(saved.onboarded === true);
        }
      } catch {
        /* localStorage недоступен — работаем со значениями по умолчанию */
      }
    }
    effect(() => {
      const size = this.textSize();
      const sound = this.sound();
      const roleSound = this.roleSound();
      const warm = this.warm();
      const onboarded = this.onboarded();
      const root = this.doc.documentElement;
      root.classList.toggle('warm-background', warm);
      root.classList.toggle('text-lg', size === 'lg');
      root.classList.toggle('text-xl', size === 'xl');
      if (this.isBrowser) {
        try {
          localStorage.setItem(KEY, JSON.stringify({ textSize: size, sound, roleSound, warm, onboarded }));
        } catch {
          /* ignore */
        }
      }
    });
  }

  setSound(enabled: boolean): void {
    const role = this.quietAudience();
    if (role) {
      this.roleSound.update(settings => ({ ...settings, [role]: enabled }));
    } else {
      this.sound.set(enabled);
    }
  }
}
