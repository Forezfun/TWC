import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { App } from '../../app';
import { Prefs } from '../../core/prefs';
import { DEFAULT_CONSULTATION_ICON, DEFAULT_REPEAT_ICON, DEFAULT_SITE_DISPLAY } from '../../core/site-display';
import { InstructionPlayer } from './instruction-player';

it('показывает поддержку и консультацию только после завершения сценария', async () => {
  TestBed.configureTestingModule({
    imports: [App],
    providers: [
      provideHttpClient(), provideHttpClientTesting(),
      provideRouter([{ path: 'instructions/:id', component: InstructionPlayer }]),
    ],
  });
  const fixture = TestBed.createComponent(App);
  const http = TestBed.inject(HttpTestingController);
  const prefs = TestBed.inject(Prefs);
  prefs.sound.set(true);
  fixture.detectChanges();
  const router = TestBed.inject(Router);

  async function open(id: number, audience: string) {
    await router.navigateByUrl('/instructions/' + id);
    fixture.detectChanges();
    TestBed.tick();
    http.expectOne('/api/instructions/' + id).flush({
      id, audience, title: 'Новая инструкция', title_audio_url: '/scenario-title.mp3', start_step_id: 'a',
      steps: [{ id: 'a', title: 'Первый шаг', body: '', next_id: null, choices: [] }],
    });
    await new Promise((resolve) => setTimeout(resolve, 0));
    fixture.detectChanges();
  }

  await open(1, 'role-family');
  const display = structuredClone(DEFAULT_SITE_DISPLAY);
  display.roles.push({
    key: 'role-family', title: 'Семья', hint: '', audio_url: null,
    consultation_icon_url: '/family-consultation.webp', repeat_icon_url: '/family-repeat.webp',
  });
  display.donate.role_keys.push('role-family');
  display.volunteer.role_keys.push('role-family');
  http.expectOne('/api/site-display').flush(display);
  await new Promise((resolve) => setTimeout(resolve, 0));
  fixture.detectChanges();

  const root: HTMLElement = fixture.nativeElement;
  expect(root.querySelector('.scenario-support')).toBeNull();
  await router.navigateByUrl('/instructions/1?done=1');
  fixture.detectChanges();
  const support = root.querySelector('.scenario-support');
  expect(support?.querySelector('a[href="https://anokolibri.ru/donate"]')?.textContent)
    .toContain('Поддержать программы «Колибри»');
  const homeLinks = support?.querySelectorAll('a[href="https://anokolibri.ru/"]');
  expect(homeLinks?.[0]?.textContent).toContain('Записаться на консультацию');
  expect(homeLinks?.[0]?.querySelector('img')?.getAttribute('src')).toBe('/family-consultation.webp');
  expect(homeLinks?.[1]?.textContent).toContain('Стать волонтёром');
  expect(support?.closest('main')).toBeTruthy();
  const repeat = support?.querySelector<HTMLButtonElement>('.scenario-repeat');
  expect(repeat?.textContent).toContain('Повторить шаги');
  expect(repeat?.querySelector('img')?.getAttribute('src')).toBe('/family-repeat.webp');
  expect(root.querySelector('.public-actions')?.textContent).toContain('В меню');
  expect(root.querySelector('.public-actions .scenario-repeat')).toBeNull();
  prefs.sound.set(false);
  fixture.detectChanges();
  expect(root.querySelector('.scenario-support')).toBeTruthy();
  expect(root.querySelector('.page-audio')).toBeNull();

  await open(2, 'self');
  expect(root.querySelector('.scenario-support')).toBeNull();
  expect(root.querySelector('[role="progressbar"]')?.hasAttribute('aria-valuenow')).toBe(true);
  expect(root.querySelector('.step-count')).toBeNull();
  expect(root.querySelector('.instruction-page')?.textContent).not.toContain('Новая инструкция');
  expect(root.querySelector('.instruction-page h1 [data-read]')?.getAttribute('data-read')).toBe('Первый шаг');
  await router.navigateByUrl('/instructions/2?done=1');
  fixture.detectChanges();
  expect(root.querySelector('.instruction-page h1 [data-read]')?.getAttribute('data-read')).toBe('Инструкция завершена');
  expect(root.querySelector('.scenario-consultation--visual img')?.getAttribute('src')).toBe(DEFAULT_CONSULTATION_ICON);
  const repeatSelf = root.querySelector<HTMLButtonElement>('.scenario-repeat');
  expect(repeatSelf?.querySelector('img')?.getAttribute('src')).toBe(DEFAULT_REPEAT_ICON);
  repeatSelf?.click();
  await fixture.whenStable();
  fixture.detectChanges();
  expect(root.querySelector('.instruction-page h1 [data-read]')?.getAttribute('data-read')).toBe('Первый шаг');
  await open(3, 'parents');
  prefs.sound.set(true);
  fixture.detectChanges();
  expect(root.querySelector('.page-audio')).toBeNull();
  await router.navigateByUrl('/instructions/3?done=1');
  fixture.detectChanges();
  expect(root.querySelector('.scenario-support > a')?.hasAttribute('href')).toBe(true);
  expect(root.querySelector('.scenario-support img')).toBeNull();
  http.verify();
});
