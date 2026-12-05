import { NgOptimizedImage } from '@angular/common';
import { Component, ElementRef, Injector, afterEveryRender, afterNextRender, computed, effect, inject, signal, untracked, viewChild } from '@angular/core';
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
    :host { display: block; }
    .intro-pictogram { display: block; inline-size: min(100%, clamp(112px, 24dvh, 200px));
      block-size: auto; margin-inline: auto; }
    .volume-pictogram { display: block; inline-size: min(100%, clamp(104px, 19dvh, 156px)); block-size: auto; margin-inline: auto; }
    .volume-toggle { min-block-size: 44px; margin-inline: auto; display: flex; }
    .skip-audio svg { flex: none; inline-size: 22px; block-size: 22px; }
  `,
  template: `
    <div class="page stack" [class.page--scroll]="stage() === 'setup' || stage() === 'start'"
      [class.intro-hint]="introHint()" [class.card-hint]="cardHint()">
      @switch (stage()) {
        @case ('start') {
          <h1><twc-spoken text="Помощь шаг за шагом" recording="/kolibri/system-audio/intro-title.mp3" /></h1>
          @if (showVolumeHelp()) {
            <section #volumeHelp id="intro-volume-help" class="stack" tabindex="-1" aria-label="Как прибавить громкость">
              <p><twc-spoken text="Если звук не слышно, прибавьте громкость на устройстве."
                recording="/kolibri/system-audio/intro-sound-volume.mp3" /></p>
              <img ngSrc="/kolibri/pictograms/phone-volume-up.png" width="1254" height="1254"
                class="volume-pictogram" alt="Палец нажимает кнопку увеличения громкости на телефоне." />
              <button type="button" class="btn btn--secondary btn--block" (click)="retryAudio()">Прослушать ещё раз</button>
            </section>
          } @else {
            <p><twc-spoken text="Кнопка «Прослушать страницу» озвучивает эту страницу. Во время озвучки можно остановиться или начать сначала."
              recording="/kolibri/system-audio/intro-play-page.mp3" /></p>
            <img ngSrc="/kolibri/intro-help.png" width="500" height="500" priority class="intro-pictogram" alt="" />
          }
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
    <ng-template twcActions="support">
      @if (stage() === 'start' && prefs.sound() && triedAudio()) {
        <button type="button" class="btn btn--ghost volume-toggle" [attr.aria-expanded]="showVolumeHelp()"
          [attr.aria-controls]="showVolumeHelp() ? 'intro-volume-help' : null" (click)="toggleVolumeHelp()">Не слышно?</button>
      }
    </ng-template>
    <ng-template twcActions>
      @switch (stage()) {
        @case ('start') {
          <button type="button" class="btn btn--secondary btn--block skip-audio" (click)="withoutAudio()">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M4 10v4h4l5 4V6l-5 4zM16 9l6 6m0-6-6 6" />
            </svg>
            Продолжить без озвучки
          </button>
          @if (prefs.sound() && triedAudio()) {
            <button type="button" class="btn btn--primary btn--block" (click)="go('card')"><twc-spoken text="Дальше" systemButton /></button>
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
  private readonly injector = inject(Injector);
  private readonly volumeHelp = viewChild<ElementRef<HTMLElement>>('volumeHelp');
  private setupFrom: 'start' | 'card' = 'start';
  protected readonly triedAudio = signal(false);
  protected readonly showVolumeHelp = signal(false);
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
    if (stage !== 'start') this.showVolumeHelp.set(false);
  }

  protected toggleVolumeHelp(): void {
    this.speech.stop();
    this.showVolumeHelp.update((visible) => !visible);
    if (this.showVolumeHelp()) {
      afterNextRender(() => this.volumeHelp()?.nativeElement.focus(), { injector: this.injector });
    }
  }

  protected retryAudio(): void {
    this.speech.playPage();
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
