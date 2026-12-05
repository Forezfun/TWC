import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Router } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { App } from '../app';
import { Prefs } from '../core/prefs';
import { Speech } from '../core/speech';
import { Welcome } from './welcome';

async function openIntro(url: string) {
  TestBed.configureTestingModule({ imports: [App], providers: [provideRouter([{ path: 'intro', component: Welcome }]), provideHttpClient()] });
  const prefs = TestBed.inject(Prefs);
  prefs.onboarded.set(false);
  prefs.sound.set(true);
  const fixture = TestBed.createComponent(App);
  const host: HTMLElement = fixture.nativeElement;
  const click = (label: string) => {
    [...host.querySelectorAll('button')].find((button) => button.textContent?.trim() === label)!.click();
    fixture.detectChanges();
  };
  fixture.detectChanges();
  await TestBed.inject(Router).navigateByUrl(url);
  fixture.detectChanges();
  await fixture.whenStable();
  fixture.detectChanges();
  return { host, fixture, click, prefs };
}

it('keeps the previous sound check available with the classic option', async () => {
  const { host, click } = await openIntro('/intro?sound=classic');
  expect(host.querySelector('h1')?.textContent).toContain('Помощь шаг за шагом');
  click('Дальше');
  expect(host.querySelector('h1')?.textContent).toContain('Слышно?');
  expect(host.querySelectorAll('.sound-guide img')).toHaveLength(2);
  click('Да, слышно');
  expect(host.querySelector('h1')?.textContent).toContain('Послушайте одну карточку');
  click('Дальше');
  expect(host.querySelector('h1')?.textContent).toContain('Настройте «Колибри»');
});


it('asks whether sound was heard after playing a sample and offers a silent path', async () => {
  const { host, fixture, click, prefs } = await openIntro('/intro');
  const speech = TestBed.inject(Speech);
  let finishSample!: (played: boolean) => void;
  const sample = vi.spyOn(speech, 'playPrompt').mockImplementation(() =>
    new Promise((resolve) => { finishSample = resolve; }));
  const title = () => host.querySelector('h1')?.textContent?.trim();

  click('Дальше');
  expect(title()).toBe('Проверим звук');
  expect(sample).not.toHaveBeenCalled();
  click('Проверить звук');
  expect(sample.mock.calls[0][0].querySelector('[data-read]')?.getAttribute('data-recording'))
    .toBe('/kolibri/system-audio/intro-card-hello.mp3');
  expect(title()).toBe('Проверим звук');
  finishSample(true);
  await fixture.whenStable();
  fixture.detectChanges();
  expect(title()).toBe('Слышно?');
  click('Нет, не слышно');
  expect(title()).toBe('Прибавьте громкость');
  expect(host.querySelector('.sound-guide')).toBeTruthy();

  click('Попробовать ещё раз');
  finishSample(true);
  await fixture.whenStable();
  fixture.detectChanges();
  click('Нет, не слышно');
  click('Продолжить без озвучки');
  expect(title()).toBe('Озвучка выключена');
  expect(prefs.sound()).toBe(false);
  click('Продолжить');
  expect(title()).toBe('Настройте «Колибри»');
});
