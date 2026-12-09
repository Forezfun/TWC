import { mergeApplicationConfig, ApplicationConfig, Injectable, inject } from '@angular/core';
import { PlatformLocation } from '@angular/common';
import { FetchBackend, HttpEvent, HttpRequest } from '@angular/common/http';
import { provideServerRendering, withRoutes } from '@angular/ssr';
import { Observable } from 'rxjs';
import { appConfig } from './app.config';
import { serverRoutes } from './app.routes.server';

/** Адрес бэкенда для SSR: относительный /api на сервере не резолвится (API_BASE_URL из окружения). */
export function serverApiBase(): string {
  return process.env['API_BASE_URL'] ?? 'http://127.0.0.1:3000';
}

/**
 * Отправляет /api-запросы SSR прямо в бэкенд. Angular на сервере дополняет относительный `/api/...`
 * адресом страницы (публичным доменом, который изнутри сервера недоступен), а ключ кэша передачи
 * состояния считает ещё по относительному адресу — поэтому браузер не повторяет запросы, сделанные при SSR.
 */
@Injectable()
export class ServerFetchBackend extends FetchBackend {
  private readonly location = inject(PlatformLocation);

  override handle(req: HttpRequest<unknown>): Observable<HttpEvent<unknown>> {
    return super.handle(toBackend(req, this.location));
  }
}

export function toBackend(req: HttpRequest<unknown>, location: Pick<PlatformLocation, 'hostname'>): HttpRequest<unknown> {
  const url = new URL(req.url, 'http://relative.invalid');
  const own = url.hostname === 'relative.invalid' || url.hostname === location.hostname;
  return own && url.pathname.startsWith('/api/')
    ? req.clone({ url: serverApiBase() + url.pathname + url.search })
    : req;
}

const serverConfig: ApplicationConfig = {
  providers: [
    provideServerRendering(withRoutes(serverRoutes)),
    { provide: FetchBackend, useClass: ServerFetchBackend },
  ],
};

export const config = mergeApplicationConfig(appConfig, serverConfig);
