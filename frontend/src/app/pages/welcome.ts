import { NgOptimizedImage } from '@angular/common';
import { Component, afterEveryRender, computed, effect, inject, signal, untracked } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { NavState } from '../core/nav';
import { Prefs } from '../core/prefs';
import { Speech } from '../core/speech';
import { ActionDockTemplate } from '../ui/action-dock';
import { Picto } from '../ui/picto';
import { PreferencesControls } from '../ui/preferences';
import { ReadCard } from '../ui/read-card';
import { Spoken } from '../ui/spoken';

type Stage = 'start' | 'card' | 'setup';

@Component({
  imports: [NgOptimizedImage, Spoken, ReadCard, Picto, PreferencesControls, ActionDockTemplate],
  styles: `
    :host { display: block; block-size: 100%; }
    .skip-audio { color: var(--muted); }
    .intro-page { display: flex; flex-direction: column; min-block-size: 100%; }
    .sound-guide { flex: 1; display: flex; align-items: center; justify-content: center;
      gap: clamp(12px, 4vw, 32px); padding-block: 8px; }
    .sound-guide img { inline-size: min(36%, clamp(72px, 19dvh, 132px)); block-size: auto; }
    .sound-guide svg { flex: none; inline-size: clamp(32px, 8vw, 58px); color: var(--primary); }
  `,
  template: `
    <div class="page stack" [class.page--scroll]="stage() === 'setup' || stage() === 'start'"
      [class.intro-page]="stage() === 'start'" [class.intro-hint]="introHint()" [class.card-hint]="cardHint()">
      @switch (stage()) {
        @case ('start') {
          <h1><twc-spoken text="Помощь шаг за шагом" recording="/kolibri/system-audio/intro-title.mp3" /></h1>
          <p><twc-spoken text="Кнопка «Прослушать страницу» озвучивает эту страницу. Во время озвучки можно остановиться или начать сначала."
            recording="/kolibri/system-audio/intro-play-page.mp3" /></p>
          <div class="sound-guide" role="img" aria-label="Если звук не слышно, увеличьте громкость на телефоне.">
            <img loading="lazy" ngSrc="/kolibri/pictograms/arasaac/38214.png" width="300" height="300" alt="" />
            <svg viewBox="0 0 64 32" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 16h52M44 4l12 12-12 12" /></svg>
            <img loading="lazy" ngSrc="/kolibri/pictograms/phone-volume-up.webp" width="400" height="400" alt="" />
          </div>
        }
        @case ('card') {
          <div class="training-caption">
            <h1><twc-spoken text="Послушайте одну карточку" recording="/kolibri/system-audio/intro-card-title.mp3" /></h1>
            <p><twc-spoken text="Нажмите на маленький динамик рядом с карточкой."
              recording="/kolibri/system-audio/intro-card-speaker.mp3" /></p>
          </div>
          <div class="training-card stack">
            <div class="sound-card" data-card-only>
              <div class="tile">
                <span class="tile__icon"><twc-picto key="doc" /></span>
                <span class="tile__label">
                  <twc-spoken text="Привет!" recording="/kolibri/system-audio/intro-card-hello.mp3" />
                  <span class="tile__hint"><twc-spoken text="Это учебная карточка."
                    recording="/kolibri/system-audio/intro-card-description.mp3" /></span>
                </span>
              </div>
              <twc-card-sound label="Привет!" />
            </div>
          </div>
          <p class="training-caption"><twc-spoken text="Динамик читает текст этой карточки."
            recording="/kolibri/system-audio/intro-card-explanation.mp3" /></p>
        }
        @case ('setup') {
          <h1><twc-spoken text="Настройте «Колибри»" recording="/kolibri/system-audio/intro-setup-title.mp3" /></h1>
          <p><twc-spoken text="Выберите, как вам удобнее пользоваться помощником."
            recording="/kolibri/system-audio/intro-setup-description.mp3" /></p>
          <twc-preferences />
        }
      }
    </div>
    <ng-template twcActions>
      @switch (stage()) {
        @case ('start') {
          @if (prefs.sound() && !triedAudio()) {
            <button type="button" class="btn btn--ghost btn--block skip-audio" (click)="withoutAudio()">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"
                stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path d="M4 10v4h4l5 4V6l-5 4zM16 9l6 6m0-6-6 6" />
              </svg>
              Продолжить без озвучки
            </button>
          } @else {
            <button type="button" class="btn btn--primary btn--block" (click)="go(prefs.sound() ? 'card' : 'setup')"><twc-spoken text="Дальше" systemButton /></button>
          }
        }
        @case ('card') {
          <button type="button" class="btn btn--primary btn--block" (click)="continueToSetup()"><twc-spoken text="Дальше" systemButton /></button>
        }
        @case ('setup') {
          <button type="button" class="btn btn--primary btn--block" (click)="finish()"><twc-spoken text="Готово" systemButton /></button>
        }
      }
    </ng-template>
  `,
})
export class Welcome {
  protected readonly stage = signal<Stage>('start');
  protected readonly prefs = inject(Prefs);
  private readonly router = inject(Router);
  private readonly nav = inject(NavState);
  private readonly speech = inject(Speech);
  private readonly route = inject(ActivatedRoute);
  private setupFrom: 'start' | 'card' = 'start';
  protected readonly triedAudio = signal(false);
  private readonly hintTaken = signal(false);
  private readonly awaitingPage = signal(false);
  private lastPageRequest = this.speech.pageRequestCount();

  protected readonly introHint = computed(() => this.stage() === 'start' && this.prefs.sound()
    && !this.speech.playing() && !this.triedAudio());
  protected readonly cardHint = computed(() => this.stage() === 'card' && this.prefs.sound()
    && !this.awaitingPage() && !this.speech.playing() && !this.hintTaken());

  constructor() {
    effect((cleanup) => {
      const stage = this.stage();
      if (stage === 'start') return;
      const back = () => {
        this.go(stage === 'card' ? 'start' : this.setupFrom, false);
      };
      this.nav.backAction.set(back);
      cleanup(() => { if (this.nav.backAction() === back) this.nav.backAction.set(null); });
    });
    effect(() => {
      const request = this.speech.pageRequestCount();
      if (request === this.lastPageRequest) return;
      this.lastPageRequest = request;
      if (untracked(this.stage) === 'start') this.triedAudio.set(true);
    });
    effect(() => {
      if (this.stage() === 'card' && this.speech.scope() === 'card') this.hintTaken.set(true);
    });
    afterEveryRender(() => {
      if (this.awaitingPage()) {
        this.speech.playPage();
        this.awaitingPage.set(false);
      }
    });
    // Сохранённые настройки применяются после гидратации.
    afterEveryRender(() => {
      if (this.prefs.onboarded() && this.route.snapshot.routeConfig?.path === '' && this.stage() === 'start') {
        void this.router.navigate(['/sections'], { replaceUrl: true });
      }
    });
  }

  protected go(stage: Stage, auto = true): void {
    const previous = this.stage();
    if (stage === 'setup' && previous !== 'setup') this.setupFrom = previous;
    this.speech.stop();
    this.hintTaken.set(false);
    this.awaitingPage.set(stage === 'card' && auto && this.triedAudio() && this.prefs.sound());
    this.stage.set(stage);
  }

  protected withoutAudio(): void {
    this.prefs.sound.set(false);
    this.go('setup');
  }

  protected continueToSetup(): void {
    if (this.prefs.onboarded()) this.finish();
    else this.go('setup');
  }

  protected finish(): void {
    this.prefs.onboarded.set(true);
    void this.router.navigate(['/sections']);
  }
}
