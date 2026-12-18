import { TestBed } from '@angular/core/testing';
import { Prefs } from '../core/prefs';
import { Spoken } from './spoken';

describe('Spoken', () => {
  it('uses the local recording only for exact text where audio defaults to on', () => {
    const prefs = TestBed.inject(Prefs);
    const fixture = TestBed.createComponent(Spoken);
    fixture.componentRef.setInput('text', 'Быт');
    prefs.audience.set('self');
    fixture.detectChanges();
    expect(fixture.nativeElement.getAttribute('data-recording')).toBe('/kolibri/local-voice/topic-2.mp3');

    for (const audience of ['parents', 'specialists']) {
      prefs.audience.set(audience);
      prefs.setSound(true);
      fixture.detectChanges();
      expect(fixture.nativeElement.hasAttribute('data-recording')).toBe(false);
    }

    prefs.audience.set('self');
    fixture.componentRef.setInput('text', 'Бытовые дела');
    fixture.detectChanges();
    expect(fixture.nativeElement.hasAttribute('data-recording')).toBe(false);
  });

  it('prefers the supplied recording and its playback range', () => {
    const fixture = TestBed.createComponent(Spoken);
    fixture.componentRef.setInput('text', 'Быт');
    fixture.componentRef.setInput('recording', '/api/instruction-media/recorded.mp3');
    fixture.componentRef.setInput('recordingRange', { from: 0.3, to: 1 });
    fixture.detectChanges();

    expect(fixture.nativeElement.getAttribute('data-recording')).toBe('/api/instruction-media/recorded.mp3');
    expect(fixture.nativeElement.getAttribute('data-recording-from')).toBe('0.3');
  });
});
