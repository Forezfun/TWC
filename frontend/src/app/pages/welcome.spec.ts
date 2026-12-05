import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { App } from '../app';
import { Prefs } from '../core/prefs';
import { Speech } from '../core/speech';
import { Welcome } from './welcome';

async function openIntro() {
  TestBed.configureTestingModule({
    imports: [App],
    providers: [provideRouter([{ path: 'intro', component: Welcome }]), provideHttpClient()],
  });
  const prefs = TestBed.inject(Prefs);
  prefs.onboarded.set(false);
  prefs.sound.set(true);
  const fixture = TestBed.createComponent(App);
  const host: HTMLElement = fixture.nativeElement;
  const button = (label: string) => [...host.querySelectorAll('button')]
    .find((button) => button.textContent?.trim() === label);
  const click = (label: string) => {
    button(label)!.click();
    fixture.detectChanges();
  };
  fixture.detectChanges();
  await TestBed.inject(Router).navigateByUrl('/intro');
  fixture.detectChanges();
  await fixture.whenStable();
  fixture.detectChanges();
  return { button, click, prefs, host };
}

it('opens audio troubleshooting on demand and continues straight to the card practice', async () => {
  const { button, click, host } = await openIntro();
  const speech = TestBed.inject(Speech);
  expect(host.querySelector('h1')?.textContent?.trim()).toBe('Помощь шаг за шагом');
  expect(button('Продолжить без озвучки')).toBeTruthy();
  expect(button('Не слышно?')).toBeUndefined();
  expect(button('Дальше')).toBeUndefined();

  click('Прослушать страницу');
  expect(button('Не слышно?')).toBeTruthy();
  expect(host.querySelector('h1')?.textContent?.trim()).toBe('Помощь шаг за шагом');
  click('Не слышно?');
  expect(host.querySelector('#intro-volume-help img')).toBeTruthy();
  const firstAttempt = speech.pageRequestCount();
  click('Прослушать ещё раз');
  expect(speech.pageRequestCount()).toBe(firstAttempt + 1);
  click('Дальше');
  expect(host.querySelector('h1')?.textContent?.trim()).toBe('Послушайте одну карточку');
  expect(button('Не слышно?')).toBeUndefined();
  click('Дальше');
  expect(host.querySelector('h1')?.textContent?.trim()).toBe('Настройте «Колибри»');
});

it('skips directly to settings with sound off without attempting playback', async () => {
  const { button, click, host, prefs } = await openIntro();
  const speech = TestBed.inject(Speech);
  const requests = speech.pageRequestCount();
  click('Продолжить без озвучки');
  expect(prefs.sound()).toBe(false);
  expect(speech.pageRequestCount()).toBe(requests);
  expect(host.querySelector('h1')?.textContent?.trim()).toBe('Настройте «Колибри»');
  expect(button('Выключена')?.getAttribute('aria-pressed')).toBe('true');
});
