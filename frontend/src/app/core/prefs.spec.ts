import { TestBed } from '@angular/core/testing';
import { Prefs } from './prefs';

describe('Prefs', () => {
  beforeEach(() => {
    localStorage.clear();
    document.documentElement.className = '';
  });

  it('defaults to medium text and sound on', () => {
    const prefs = TestBed.inject(Prefs);
    expect(prefs.textSize()).toBe('md');
    expect(prefs.sound()).toBe(true);
  });

  it('restores saved preferences', () => {
    localStorage.setItem('twc-prefs', JSON.stringify({ textSize: 'xl', sound: false }));
    const prefs = TestBed.inject(Prefs);
    expect(prefs.textSize()).toBe('xl');
    expect(prefs.sound()).toBe(false);
  });

  it('defaults to sound off for parents and specialists and keeps their choices separate', async () => {
    localStorage.setItem('twc-prefs', JSON.stringify({ sound: true, roleSound: { parents: true } }));
    const prefs = TestBed.inject(Prefs);
    prefs.audience.set('parents');
    expect(prefs.audioEnabled()).toBe(true);
    prefs.audience.set('specialists');
    expect(prefs.audioEnabled()).toBe(false);
    prefs.setSound(true);
    prefs.audience.set('parents');
    prefs.setSound(false);
    prefs.audience.set('self');
    expect(prefs.audioEnabled()).toBe(true);
    await TestBed.inject(AppRef).whenStable();
    expect(JSON.parse(localStorage.getItem('twc-prefs')!).roleSound).toEqual({ parents: false, specialists: true });
  });

  it('applies text size class to <html> and persists changes', async () => {
    const prefs = TestBed.inject(Prefs);
    prefs.textSize.set('lg');
    prefs.warm.set(true);
    await TestBed.inject(AppRef).whenStable();
    expect(document.documentElement.classList.contains('text-lg')).toBe(true);
    expect(document.documentElement.classList.contains('text-xl')).toBe(false);
    expect(document.documentElement.classList.contains('warm-background')).toBe(true);
    expect(JSON.parse(localStorage.getItem('twc-prefs')!)).toEqual({
      textSize: 'lg', sound: true, roleSound: {}, warm: true, onboarded: false,
    });
  });
});

import { ApplicationRef as AppRef } from '@angular/core';
