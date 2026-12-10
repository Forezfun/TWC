import { Location, NgOptimizedImage } from '@angular/common';
import { Component, computed, effect, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { isRoleKey, SiteDisplayApi } from '../../core/site-display';
import { InstructionApi } from '../../core/instruction-api';
import { NavState } from '../../core/nav';
import { pictogramImageUrl } from '../../core/pictogram-catalog';
import { Picto, pictoFor } from '../../ui/picto';
import { PictogramThumbnail } from '../../ui/pictogram-thumbnail';
import { ReadCard } from '../../ui/read-card';
import { Spoken } from '../../ui/spoken';

@Component({
  imports: [RouterLink, NgOptimizedImage, Picto, Spoken, ReadCard, PictogramThumbnail],
  template: `
    <div class="page page--scroll stack">
      <h1>
        @if (topicId() === null) {
          <twc-spoken text="Выберите тему" recording="/kolibri/system-audio/topics-title.mp3" />
        } @else if (currentTopic(); as topic) {
          <twc-spoken [text]="topic.title" [recording]="topic.title_audio_url ?? null" systemText />
        } @else {
          <twc-spoken text="Выберите сценарий" recording="/kolibri/system-audio/scenarios-title.mp3" />
        }
      </h1>
      @if (topicId() === null && currentRole(); as role) {
        @if (role.hint) {
          <p class="body-text"><twc-spoken [text]="role.hint" [recording]="role.hint_audio_url ?? null" systemText /></p>
        }
      }
      @if (currentList().isLoading()) {
        <p role="status">Загружаем…</p>
      } @else if (currentList().error()) {
        <p role="alert">Не удалось загрузить список.</p>
        <button type="button" class="btn btn--secondary" (click)="currentList().reload()"><twc-spoken text="Повторить" systemButton /></button>
      } @else if (topicId() !== null) {
        <div class="choice-cards" [class.choice-cards--plain]="!visualHelp()">
          @for (item of instructions.value(); track item.id) {
            @let illustrated = site.visualHelp(item.audience);
            <div class="sound-card choice-card" [class.choice-card--plain]="!illustrated">
              <a class="tile" [style.--choice-background]="item.background_color" [style.--choice-text]="contrastingText(item.background_color)" [routerLink]="['/instructions', item.id]" [queryParams]="backParams()">
                @if (illustrated) {
                  <span class="tile__icon">
                    @if (item.image_url) {
                      <img loading="lazy" class="instruction-thumb" [ngSrc]="pictogramImageUrl(item.image_url)" alt="" fill />
                    } @else { <twc-picto key="doc" [size]="88" /> }
                  </span>
                }
                <span class="tile__label">
                  <twc-spoken [text]="item.title" [recording]="item.title_audio_url ?? null" />
                  @if (item.description) {
                    <span class="tile__hint"><twc-spoken [text]="item.description" [recording]="item.description_audio_url ?? null" /></span>
                  }
                </span>
              </a>
              <twc-card-sound [label]="item.title" />
            </div>
          } @empty { <p><twc-spoken text="В этой теме пока нет сценариев."
            recording="/kolibri/system-audio/scenarios-empty.mp3" /></p> }
        </div>
      } @else {
        <div class="choice-cards" [class.choice-cards--plain]="!visualHelp()">
          @for (topic of topics.value(); track topic.id) {
            <div class="sound-card choice-card" [class.choice-card--plain]="!visualHelp()">
              <a class="tile" [style.--choice-background]="topic.background_color" [style.--choice-text]="contrastingText(topic.background_color)" [routerLink]="audience() ? ['/', audience(), topic.id] : ['/instructions']"
                [queryParams]="audience() ? {} : { topic: topic.id }">
                @if (visualHelp()) {
                  <span class="tile__icon">
                    @if (topic.icon_url; as icon) { <twc-pictogram-thumbnail [url]="icon" [size]="88" /> }
                    @else { <twc-picto [key]="symbol({ kind: 'menu', title: topic.title })" [size]="88" /> }
                  </span>
                }
                <span class="tile__label">
                  <twc-spoken [text]="topic.title" [recording]="topic.title_audio_url ?? null" systemText />
                  @if (topic.description) { <span class="tile__hint"><twc-spoken [text]="topic.description" /></span> }
                </span>
              </a>
              <twc-card-sound [label]="topic.title" />
            </div>
          } @empty { <p><twc-spoken text="В этом разделе пока нет тем со сценариями."
            recording="/kolibri/system-audio/topics-empty.mp3" /></p> }
        </div>
      }
    </div>
  `,
})
export class InstructionList {
  private readonly route = inject(ActivatedRoute);
  private readonly api = inject(InstructionApi);
  private readonly routeParams = toSignal(this.route.paramMap, { initialValue: this.route.snapshot.paramMap });
  private readonly query = toSignal(this.route.queryParamMap, { initialValue: this.route.snapshot.queryParamMap });
  protected readonly audience = computed(() => {
    const value = this.routeParams().get('audience') ?? this.query().get('audience');
    return isRoleKey(value) ? value : null;
  });
  protected readonly topicId = computed(() => {
    const id = Number(this.routeParams().get('topicId') ?? this.query().get('topic'));
    return Number.isSafeInteger(id) && id > 0 ? id : null;
  });
  protected readonly site = inject(SiteDisplayApi);
  protected readonly visualHelp = computed(() => this.site.visualHelp(this.audience()));
  protected readonly currentRole = computed(() => this.site.roles().find((role) => role.key === this.audience()));
  protected readonly topics = this.api.topics(this.audience);
  protected readonly instructions = this.api.published(this.topicId, this.audience);
  protected readonly currentList = computed(() => this.topicId() === null ? this.topics : this.instructions);
  protected readonly currentTopic = computed(() => this.topics.hasValue()
    ? this.topics.value().find((topic) => topic.id === this.topicId())
    : undefined);
  protected readonly backParams = computed(() => ({ audience: this.audience(), topic: this.topicId() }));
  protected readonly symbol = pictoFor;
  protected readonly pictogramImageUrl = pictogramImageUrl;

  protected contrastingText(color?: string | null): string | null {
    if (!color) return null;
    const channels = [1, 3, 5].map((offset) => {
      const value = Number.parseInt(color.slice(offset, offset + 2), 16) / 255;
      return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
    });
    const [red, green, blue] = channels;
    return red * 0.2126 + green * 0.7152 + blue * 0.0722 > 0.179 ? '#000000' : '#ffffff';
  }

  constructor() {
    const location = inject(Location);
    const nav = inject(NavState);
    const router = inject(Router);
    effect((cleanup) => {
      const audience = this.audience();
      const inTopic = this.topicId() !== null;
      const back = () => {
        const state = location.getState() as { fromInstructionCompletion?: boolean } | null;
        if (state?.fromInstructionCompletion === true) {
          location.back();
          return;
        }
        void router.navigate(['/', inTopic ? audience ?? 'instructions' : 'sections']);
      };
      nav.backAction.set(back);
      cleanup(() => { if (nav.backAction() === back) nav.backAction.set(null); });
    });
  }
}
