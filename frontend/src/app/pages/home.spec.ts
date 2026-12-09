import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { DEFAULT_SITE_DISPLAY, SiteDisplayApi } from '../core/site-display';
import { Home } from './home';

/** httpResource кладёт значение в микрозадаче: ждём её, затем прогоняем эффекты и рендер. */
async function settle(fixture: { detectChanges(): void }): Promise<void> {
  await new Promise((r) => setTimeout(r, 0));
  TestBed.tick();
  fixture.detectChanges();
}

describe('Home', () => {
  let fixture: ComponentFixture<Home>;
  let http: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Home],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(Home);
    fixture.detectChanges();
  });

  it('renders three audience tiles with links', async () => {
    http.expectOne('/api/site-display').flush(DEFAULT_SITE_DISPLAY);
    await settle(fixture);
    const tiles = fixture.nativeElement.querySelectorAll('.audience-list a.tile') as NodeListOf<HTMLAnchorElement>;
    expect(tiles.length).toBe(3);
    expect([...tiles].map((t) => t.getAttribute('href'))).toEqual([
      '/self',
      '/parents',
      '/specialists',
    ]);
  });

  it('keeps the staff entry out of the public page', () => {
    expect(fixture.nativeElement.querySelector('a[href^="/admin"]')).toBeNull();
  });

  it('uses a single role question and keeps the existing parent recording', async () => {
    const settings = structuredClone(DEFAULT_SITE_DISPLAY);
    const parent = settings.roles.find((role) => role.key === 'parents')!;
    parent.title = 'Родитель';
    parent.audio_url = '/parent.mp3';
    http.expectOne('/api/site-display').flush(settings);
    await settle(fixture);

    const root: HTMLElement = fixture.nativeElement;
    const tile = root.querySelector('a[href="/parents"]');
    expect(root.querySelector('h1')?.textContent?.trim()).toBe('Кто пользуется помощником?');
    expect(root.querySelector('.tile__hint, .body-text')).toBeNull();
    expect(tile?.textContent?.trim()).toBe('Я родитель');
    expect(tile?.querySelector('[data-read]')?.getAttribute('data-recording')).toBe('/parent.mp3');
    expect(root.querySelector('.choice-card button[aria-label="Послушать карточку. Я родитель"]')).toBeTruthy();
    http.verify();
  });

  it('shows a saved role and its pictogram in the open menu', async () => {
    http.expectOne('/api/site-display').flush(DEFAULT_SITE_DISPLAY);
    await settle(fixture);
    const settings = structuredClone(DEFAULT_SITE_DISPLAY);
    const icon = '/kolibri/pictograms/help.svg';
    settings.roles.push({
      key: 'role-family', title: 'Помогаю семье', hint: '', audio_url: null, icon_url: icon,
    });
    settings.roles[0].is_hidden = true;

    TestBed.inject(SiteDisplayApi).save(settings).subscribe();
    http.expectOne('/api/admin/site-display').flush(settings);
    await settle(fixture);
    const tile = fixture.nativeElement.querySelector('a[href="/role-family"]');
    expect(tile?.textContent).toContain('Помогаю семье');
    expect(tile?.querySelector('twc-pictogram-thumbnail img')?.getAttribute('src')).toBe('/kolibri/pictograms/scenarios/asking/ask-for-help.webp');
    expect(fixture.nativeElement.querySelector('a[href="/self"]')).toBeNull();

    window.dispatchEvent(new StorageEvent('storage', { key: 'twc-site-display-changed' }));
    TestBed.tick();
    http.expectOne('/api/site-display').flush({
      ...settings, roles: settings.roles.filter((role) => !role.is_hidden),
    });
    http.verify();
  });
});
