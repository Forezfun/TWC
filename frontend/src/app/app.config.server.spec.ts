import { HttpRequest } from '@angular/common/http';
import { toBackend } from './app.config.server';

const location = { hostname: 'twc.example' };
const url = (u: string) => toBackend(new HttpRequest('GET', u), location).url;

describe('toBackend', () => {
  it('sends own /api requests straight to the backend', () => {
    expect(url('/api/site-display')).toBe('http://127.0.0.1:3000/api/site-display');
    expect(url('https://twc.example/api/instruction-topics?audience=self')).toBe(
      'http://127.0.0.1:3000/api/instruction-topics?audience=self',
    );
  });

  it('leaves other requests alone', () => {
    expect(url('https://static.arasaac.org/api/x')).toBe('https://static.arasaac.org/api/x');
    expect(url('https://twc.example/kolibri/logo.svg')).toBe('https://twc.example/kolibri/logo.svg');
  });
});
