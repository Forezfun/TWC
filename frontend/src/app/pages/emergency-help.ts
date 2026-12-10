import { NgOptimizedImage } from '@angular/common';
import { Component, DestroyRef, inject } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { NavState } from '../core/nav';
import { publicReturn } from '../core/return-path';
import { Spoken } from '../ui/spoken';

@Component({
  imports: [NgOptimizedImage, Spoken],
  template: `
    <div class="page page--scroll emergency-help">
      <h1 class="visually-hidden">Экстренная помощь</h1>
      <img loading="lazy" class="help-pictogram" ngSrc="/kolibri/pictograms/emergency-help.webp" width="384" height="384" alt="" />
      <a class="btn btn--primary emergency-call" href="tel:112"><twc-spoken text="Позвонить 112" /></a>
      <p class="call-hint"><twc-spoken text="Скажи, что случилось и где ты. Оставайся на месте, если там безопасно." /></p>
    </div>
  `,
  styles: `
    .emergency-help {
      display: grid;
      grid-template-rows: minmax(min-content, 1.2fr) max-content minmax(min-content, .8fr);
      justify-items: center;
      gap: clamp(10px, 2.4dvh, 20px);
      block-size: 100%;
      min-block-size: min-content;
      text-align: center;
    }
    .help-pictogram {
      align-self: end;
      inline-size: min(100%, clamp(104px, 33dvh, 264px));
      block-size: auto;
    }
    .emergency-call {
      inline-size: min(100%, 13rem);
      min-block-size: clamp(54px, 8dvh, 64px);
      padding: .5rem 1rem;
      border-radius: 14px;
      font-size: 1.15rem;
      font-weight: 700;
    }
    .call-hint {
      align-self: start;
      max-inline-size: 30ch;
    }
  `,
})
export class EmergencyHelp {
  constructor() {
    const nav = inject(NavState);
    const router = inject(Router);
    const route = inject(ActivatedRoute);
    const back = () => void router.navigateByUrl(publicReturn(route.snapshot.queryParamMap.get('return')));
    nav.backAction.set(back);
    inject(DestroyRef).onDestroy(() => {
      if (nav.backAction() === back) nav.backAction.set(null);
    });
  }
}
