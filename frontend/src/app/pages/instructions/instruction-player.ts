import { NgOptimizedImage, NgTemplateOutlet, isPlatformBrowser } from '@angular/common';
import { Component, ElementRef, PLATFORM_ID, afterRenderEffect, computed, effect, inject, signal, untracked } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { InstructionApi } from '../../core/instruction-api';
import { DEFAULT_CONSULTATION_ICON, DEFAULT_REPEAT_ICON, DEFAULT_SITE_DISPLAY, SiteDisplayApi, isRoleKey, supportButtons } from '../../core/site-display';
import { INSTRUCTION_PREVIEW_KEY, InstructionInput, instructionProgress, linearInstruction, stepAudioBodyStart, stepTitleAudio } from '../../core/instructions';
import { NavState } from '../../core/nav';
import { isArasaacPictogram, pictogramImageUrl } from '../../core/pictogram-catalog';
import { ActionDockTemplate } from '../../ui/action-dock';
import { ReadCard } from '../../ui/read-card';
import { Spoken } from '../../ui/spoken';

@Component({
  imports: [RouterLink, ActionDockTemplate, NgTemplateOutlet, NgOptimizedImage, ReadCard, Spoken],
  template: `
    <div class="page page--scroll stack instruction-page">
      @if (instruction.isLoading()) {
        <p role="status">Загружаем инструкцию…</p>
      } @else if (!value() || !step()) {
        <h1><twc-spoken text="Инструкция недоступна" recording="/kolibri/system-audio/scenario-unavailable.mp3" /></h1>
        @if (preview) {
          <p>Откройте предпросмотр сценария с первым шагом в редакторе.</p>
        } @else {
          <a class="btn btn--primary" routerLink="/instructions" [queryParams]="topicParams()"><twc-spoken text="В меню" systemButton /></a>
        }
      } @else {
        @if (done()) {
          <h1 tabindex="-1"><twc-spoken text="Инструкция завершена" recording="/kolibri/system-audio/scenario-complete.mp3" /></h1>
          <ng-container [ngTemplateOutlet]="progressBar" />
          <div class="card stack">
            <p><twc-spoken [text]="preview ? 'Можно повторить шаги или закрыть предпросмотр.' : 'Можно выбрать другую тему или повторить.'"
              [recording]="preview ? null : '/kolibri/system-audio/scenario-menu-description.mp3'" systemText /></p>
          </div>
          <div class="scenario-support" role="group" aria-label="После сценария">
            @if (!preview) {
              <a class="btn btn--secondary" [class.scenario-consultation--visual]="visualHelp()" [href]="consultationUrl()">
                @if (visualHelp()) {
                  <img loading="lazy" [ngSrc]="consultationIcon()" alt="" width="92" height="92" />
                }
                <twc-spoken text="Записаться на консультацию" />
              </a>
              @for (button of support(); track $index) {
                @if (button.url) {
                  <a class="btn btn--secondary" [href]="button.url"><twc-spoken [text]="button.label" /></a>
                }
              }
            }
            <button type="button" class="btn btn--secondary scenario-repeat" [class.scenario-repeat--visual]="visualHelp()" (click)="restart()">
              @if (visualHelp()) {
                <img loading="lazy" [ngSrc]="repeatIcon()" alt="" width="92" height="92" />
              }
              <twc-spoken text="Повторить шаги" systemButton />
            </button>
          </div>
        } @else if (step(); as current) {
          <h1 tabindex="-1"><twc-spoken [text]="current.title"
            [recording]="titleAudio()?.url ?? null" [recordingRange]="titleAudio()?.range ?? null" /></h1>
          @if (!visualHelp()) {
            <ng-container [ngTemplateOutlet]="progressBar" />
          }
          @if (visualHelp() && current.image_url; as image) {
            <div class="image-slot" [class.step-pictogram]="isPictogram(image)" [class.choice-step-image]="current.choices.length > 0">
              <img loading="lazy" [src]="pictogramImageUrl(image)" class="instruction-photo" alt="" />
            </div>
          }
          @if (current.body.trim()) {
            <div class="sound-card instruction-description">
              <p class="card body-text"><twc-spoken [text]="current.body" [recording]="current.audio_url" [recordingRange]="bodyAudioRange()" /></p>
              <twc-card-sound label="Описание шага" />
            </div>
          }
          @if (visualHelp()) {
            <ng-container [ngTemplateOutlet]="progressBar" />
          }
          @if (current.choices.length && !answersInDock()) {
            <ng-container [ngTemplateOutlet]="answers" />
          }
        }
      }
    </div>
    <ng-template #answers>
      @if (step(); as current) {
        <ul class="instruction-choices" [class.instruction-choices--visual]="visualHelp()" role="list" aria-label="Варианты ответа">
          @for (choice of current.choices; track choice.id) {
            <li class="sound-card">
              <button type="button" class="btn instruction-choice" (click)="advance(choice.next_id)">
                @if (visualHelp() && choice.image_url; as image) {
                  <img loading="lazy" class="choice-pictogram" [src]="pictogramImageUrl(image)" alt="" width="108" height="108" decoding="async" />
                }
                <twc-spoken [text]="choice.label" [recording]="choice.audio_url ?? null" />
              </button>
              <twc-card-sound [label]="choice.label" />
            </li>
          }
        </ul>
      }
    </ng-template>
    <ng-template #progressBar>
      <div class="instruction-progress" role="progressbar" aria-label="Прогресс сценария"
        [attr.aria-valuenow]="progress()"><span [style.width.%]="animatedProgress()"></span></div>
    </ng-template>
    <ng-template twcActions>
      @if (done() && value()) {
        @if (preview) {
          <button type="button" class="btn btn--primary btn--block prominent" (click)="closePreview()"><twc-spoken text="Закрыть предпросмотр" systemButton /></button>
        } @else {
          <a class="btn btn--primary btn--block prominent" routerLink="/instructions" [queryParams]="topicParams()"
            [state]="{ fromInstructionCompletion: true }"><twc-spoken text="В меню" systemButton /></a>
        }
      } @else if (step(); as current) {
        @if (current.choices.length && answersInDock()) {
          <ng-container [ngTemplateOutlet]="answers" />
        } @else if (!current.choices.length) {
          <button type="button" class="btn btn--primary btn--block prominent" (click)="advance(current.next_id)">
            <twc-spoken [text]="current.next_id ? 'Дальше' : 'Завершить'" systemButton />
          </button>
        }
      }
    </ng-template>
  `,
})
export class InstructionPlayer {
  protected readonly pictogramImageUrl = pictogramImageUrl;
  protected readonly isPictogram = (url: string) => url.startsWith('/kolibri/pictograms/')
    || url.startsWith('/api/pictogram-images/') || isArasaacPictogram(url);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly nav = inject(NavState);
  private readonly siteDisplay = inject(SiteDisplayApi);
  protected readonly preview = this.route.snapshot.data['preview'] === true;
  private readonly previewDraft = this.preview ? readPreview() : null;
  private readonly routeParams = toSignal(this.route.paramMap, { initialValue: this.route.snapshot.paramMap });
  private readonly query = toSignal(this.route.queryParamMap, { initialValue: this.route.snapshot.queryParamMap });
  private readonly id = computed(() => {
    const value = Number(this.routeParams().get('id'));
    return Number.isSafeInteger(value) && value > 0 ? value : null;
  });
  protected readonly instruction = inject(InstructionApi).get(this.id);
  protected readonly value = computed(() => this.previewDraft ?? (this.instruction.hasValue() ? this.instruction.value() : null));
  protected readonly answersInDock = computed(() => {
    const audience = this.value()?.audience;
    return audience === 'parents' || audience === 'specialists';
  });
  protected readonly consultationUrl = computed(() =>
    this.siteDisplay.display().consultation_url ?? DEFAULT_SITE_DISPLAY.consultation_url);
  private readonly role = computed(() => this.siteDisplay.role(this.value()?.audience, this.preview));
  protected readonly consultationIcon = computed(() => pictogramImageUrl(this.role()?.consultation_icon_url ?? DEFAULT_CONSULTATION_ICON));
  protected readonly repeatIcon = computed(() => pictogramImageUrl(this.role()?.repeat_icon_url ?? DEFAULT_REPEAT_ICON));
  protected readonly support = computed(() => {
    const role = this.value()?.audience;
    return role && this.step() ? supportButtons(this.siteDisplay.display(), role) : [];
  });
  protected readonly done = computed(() => this.query().get('done') === '1');
  protected readonly listParams = computed(() => {
    const audience = this.query().get('audience');
    const topic = Number(this.query().get('topic')) || this.value()?.topic_id || null;
    return { audience: isRoleKey(audience) ? audience : null, topic };
  });
  protected readonly topicParams = computed(() => ({ audience: this.listParams().audience ?? this.value()?.audience ?? null }));
  private readonly byId = computed(() => new Map(this.value()?.steps.map((step) => [step.id, step])));
  protected readonly step = computed(() => this.byId().get(this.query().get('step') ?? '')
    ?? this.byId().get(this.value()?.start_step_id ?? ''));
  protected readonly visualHelp = computed(() => this.siteDisplay.visualHelp(this.value()?.audience, this.preview));
  protected readonly titleAudio = computed(() => stepTitleAudio(this.step()));
  protected readonly bodyAudioRange = computed(() => {
    const start = stepAudioBodyStart(this.step());
    return start ? { from: start, to: 1 } : null;
  });
  private readonly sequence = computed(() => {
    const instruction = this.value();
    return instruction ? linearInstruction(instruction) : null;
  });
  private readonly trail = computed(() => {
    const trail = (this.query().get('trail') ?? '').split(',').filter((id) => this.byId().has(id)).slice(-100);
    if (trail.length) return trail;
    const sequence = this.sequence();
    const offset = sequence?.indexOf(this.step()?.id ?? '') ?? -1;
    return sequence && offset > 0 ? sequence.slice(0, offset) : [];
  });
  protected readonly progress = computed(() => {
    if (this.done()) return 100;
    return instructionProgress(this.value()?.steps ?? [], this.trail(), this.step()?.id ?? '');
  });
  private readonly progressFrame = signal<number | null>(null);
  protected readonly animatedProgress = computed(() => this.progressFrame() ?? this.progress());

  constructor() {
    if (this.preview) this.siteDisplay.scenarioRoles();
    effect((cleanup) => {
      const audience = this.value()?.audience ?? null;
      this.nav.instructionAudience.set(audience);
      cleanup(() => {
        if (this.nav.instructionAudience() === audience) this.nav.instructionAudience.set(null);
      });
    });

    effect((cleanup) => {
      const back = () => this.previous();
      this.nav.backAction.set(back);
      cleanup(() => { if (this.nav.backAction() === back) this.nav.backAction.set(null); });
    });

    if (isPlatformBrowser(inject(PLATFORM_ID))) {
      let initialized = false;
      afterRenderEffect(() => {
        const step = this.step();
        this.done();
        this.trail();
        if (!step) return;
        const element = this.host.nativeElement;
        element.closest('main')?.scrollTo?.(0, 0);
        if (initialized) element.querySelector<HTMLElement>('h1')?.focus({ preventScroll: true });
        initialized = true;
      });
      const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)');
      effect((cleanup) => {
        const target = this.progress();
        if (!this.step()) {
          this.progressFrame.set(null);
          return;
        }

        const from = untracked(this.progressFrame);
        if (from === null || from === target || reducedMotion?.matches) {
          this.progressFrame.set(target);
          return;
        }

        const start = window.performance.now();
        const duration = 420;
        const draw = (now: number) => {
          const time = Math.min(1, (now - start) / duration);
          if (time === 1 || reducedMotion?.matches) {
            this.progressFrame.set(target);
            return;
          }
          const eased = time * time * (3 - 2 * time);
          this.progressFrame.set(from + (target - from) * eased);
          frame = window.requestAnimationFrame(draw);
        };
        let frame = window.requestAnimationFrame(draw);
        cleanup(() => window.cancelAnimationFrame(frame));
      });
    }
  }

  protected advance(next: string | null): void {
    const current = this.step();
    if (!current) return;
    if (next === null) this.move(current.id, this.trail(), true);
    else if (this.byId().has(next)) this.move(next, [...this.trail(), current.id].slice(-100));
  }

  protected restart(): void {
    const initial = this.value()?.start_step_id;
    if (initial) this.move(initial, []);
  }

  protected closePreview(): void {
    window.close();
  }

  private previous(): void {
    const step = this.step();
    const trail = this.trail();
    if (this.done() && step) {
      this.move(step.id, trail);
    } else if (trail.length) {
      this.move(trail[trail.length - 1], trail.slice(0, -1));
    } else if (this.preview) {
      this.closePreview();
    } else {
      void this.router.navigate(['/instructions'], { queryParams: this.listParams() });
    }
  }

  private move(step: string, trail: string[], done = false): void {
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { step, trail: trail.length ? trail.join(',') : null, done: done ? '1' : null, part: null },
      queryParamsHandling: 'merge',
    });
  }
}

function readPreview(): InstructionInput | null {
  try {
    return JSON.parse(sessionStorage.getItem(INSTRUCTION_PREVIEW_KEY) ?? 'null') as InstructionInput | null;
  } catch {
    return null;
  }
}
