import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { App } from '../app';
import { Prefs } from '../core/prefs';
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

it('shows the skip button until page audio starts, then offers card practice', async () => {
  const { button, click, host } = await openIntro();
  expect(host.querySelector('h1')?.textContent?.trim()).toBe('Помощь шаг за шагом');
  expect(host.querySelectorAll('.sound-guide img')).toHaveLength(2);
  expect(button('Продолжить без озвучки')).toBeTruthy();
  expect(button('Дальше')).toBeUndefined();
  expect(button('Не слышно?')).toBeUndefined();
  expect(button('Прослушать страницу')).toBeTruthy();

  click('Прослушать страницу');
  expect(button('Продолжить без озвучки')).toBeUndefined();
  click('Дальше');
  expect(host.querySelector('h1')?.textContent?.trim()).toBe('Послушайте одну карточку');
  click('Дальше');
  expect(host.querySelector('h1')?.textContent?.trim()).toBe('Настройте «Колибри»');
});

it('continues directly to settings with sound off when the user skips', async () => {
  const { button, click, host, prefs } = await openIntro();
  click('Продолжить без озвучки');
  expect(prefs.sound()).toBe(false);
  expect(host.querySelector('h1')?.textContent?.trim()).toBe('Настройте «Колибри»');
  expect(button('Выключена')?.getAttribute('aria-pressed')).toBe('true');
});
