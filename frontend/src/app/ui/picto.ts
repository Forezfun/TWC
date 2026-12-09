import { Component, computed, input } from '@angular/core';
import { NodeKind, ScenarioNode } from '../core/api';
import { PictogramThumbnail } from './pictogram-thumbnail';

export type PictoKey =
  | 'self'
  | 'parents'
  | 'specialists'
  | 'book'
  | 'chat'
  | 'medical'
  | 'hands'
  | 'heart'
  | 'puzzle'
  | 'sliders'
  | 'home'
  | 'shield'
  | 'help'
  | 'calendar'
  | 'phone'
  | 'people'
  | 'gift'
  | 'link'
  | 'doc'
  | 'topics';

/** Подбираем пиктограмму по типу узла и ключевым словам в подписи. */
export function pictoFor(n: Pick<ScenarioNode, 'kind' | 'title'>): PictoKey {
  const byKind: Partial<Record<NodeKind, PictoKey>> = {
    consult: 'calendar',
    volunteer: 'people',
    donate: 'gift',
    link: 'link',
  };
  if (byKind[n.kind]) return byKind[n.kind]!;
  const t = n.title.toLowerCase();
  if (/обучен|образован|школ|учеб/.test(t)) return 'book';
  if (/поведен|общен|разговор|коммуник/.test(t)) return 'chat';
  if (/медицин|врач|специалист|диагно/.test(t)) return 'medical';
  if (/льгот|социал|поддержк/.test(t)) return 'hands';
  if (/усталост|тревог|эмоц|состоян/.test(t)) return 'heart';
  if (/методик|подход/.test(t)) return 'puzzle';
  if (/адаптац|материал|занят/.test(t)) return 'sliders';
  if (/безопасн/.test(t)) return 'shield';
  if (/повседнев|самостоятел|навык|быт|дом/.test(t)) return 'home';
  if (/помощ|помоч/.test(t)) return 'help';
  return n.kind === 'menu' ? 'topics' : 'doc';
}

const symbolPaths: Record<PictoKey, string> = {
  self: 'illustrated/role-self.webp',
  parents: 'illustrated/role-parent.webp',
  specialists: 'illustrated/role-specialist.webp',
  book: 'arasaac/25191.png',
  chat: 'illustrated/conversation.webp',
  medical: 'illustrated/checkup.webp',
  hands: 'scenarios/asking/get-help.webp',
  heart: 'arasaac/37828.png',
  puzzle: 'scenarios/everyday/order-tasks.webp',
  sliders: 'scenarios/overload/offer-a-choice.webp',
  home: 'arasaac/6964.png',
  shield: 'scenarios/overload/check-safety.webp',
  help: 'scenarios/asking/ask-for-help.webp',
  calendar: 'arasaac/32488.png',
  phone: 'arasaac/36305.png',
  people: 'scenarios/growing/socialize.webp',
  gift: 'https://static.arasaac.org/pictograms/3149/3149_300.png',
  link: 'https://static.arasaac.org/pictograms/39888/39888_300.png',
  doc: 'illustrated/instruction.webp',
  topics: 'illustrated/topics.webp',
};

@Component({
  selector: 'twc-picto',
  imports: [PictogramThumbnail],
  template: `<twc-pictogram-thumbnail [url]="image()" [size]="size() ?? 56" />`,
  host: { style: 'display:contents' },
})
export class Picto {
  readonly key = input.required<PictoKey>();
  readonly size = input<number | null>(null);
  protected readonly image = computed(() => {
    const path = symbolPaths[this.key()];
    return path.startsWith('https://') ? path : '/kolibri/pictograms/' + path;
  });
}

@Component({
  selector: 'twc-chevron',
  template: `<svg
    class="tile__chevron"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    stroke-width="2.5"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
  >
    <path d="M9 6l6 6-6 6" />
  </svg>`,
  host: { style: 'display:contents' },
})
export class Chevron {
  readonly _ = computed(() => 0);
}
