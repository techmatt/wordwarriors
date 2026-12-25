/** Item 219: Evil Julia's costumes, their draw and rotation, and who she is once good again. */
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { test } from 'node:test';

import { ART_BY_ID } from '../../content/art/assets';
import { keyMode, spriteStyle } from '../../content/art/prompts';
import { CHARACTER_BY_ID, canFace, reformedId, twinOf } from '../../content/battle/roster';
import { castArt, castScale } from '../../src/episode/cast';
import { chooseAlly, chooseVillain, rememberCast, resetEpisode, seedRands, setCastOptions } from '../../src/episode/draws';
import { episode } from '../../src/episode/state';
import { DEFAULT_LOOK, LOOK_ROTATION, lookOrder, wornLook } from '../../src/rules/looks';
import { progress } from '../../src/state/progress';

const LOOKS = CHARACTER_BY_ID.julia!.looks!;
const IDS = ['shadow', 'robot', 'raven', 'midnight'];

test('her four costumes (Matt\'s and Julia\'s picks): each with its own art, evil and good again, and its own move', () => {
  assert.deepEqual(LOOKS.map((l) => l.id), IDS);
  for (const l of LOOKS) for (const art of [l.art, l.goodArt]) assert.ok(ART_BY_ID[art] && existsSync(`public/art/${art}.png`), art);
  assert.equal(new Set(LOOKS.map((l) => l.move.id)).size, 4);
  assert.equal(LOOKS[0]!.art, 'char_julia_evil', 'the first is her roster picture');
  // Raven Girl was drawn on magenta: cut so, and asked for so.
  for (const id of ['char_julia_evil_raven', 'char_julia_reformed_raven']) {
    assert.equal(keyMode(id), 'magenta');
    assert.match(spriteStyle(id), /#FF00FF magenta/);
    assert.ok(!spriteStyle(id).includes('#00FF00'));
  }
  assert.equal(keyMode('char_julia_evil'), 'noGreen');
});

test('one costume an episode, all four before any comes back, remembered only when she is the villain', () => {
  progress.reset();
  try {
    setCastOptions({ fixed: false, always: '', ...seedRands(5), overrides: { villain: 'julia' } });
    const had: string[] = [];
    for (let i = 0; i < 12; i++) {
      resetEpisode();
      rememberCast();
      had.push(episode.look);
      assert.equal(castArt('julia', true), wornLook('julia', episode.look)!.art);
    }
    for (let i = 0; i + 4 <= had.length; i++) assert.equal(new Set(had.slice(i, i + 4)).size, 4, had.join(' '));
    const kept = progress.recentOf(LOOK_ROTATION);
    setCastOptions({ overrides: { villain: 'smaug' } });
    resetEpisode();
    rememberCast();
    assert.deepEqual(progress.recentOf(LOOK_ROTATION), kept);
    setCastOptions({ look: 'raven', overrides: { villain: 'julia' } });
    assert.equal(episode.look, 'raven');
    rememberCast();
    assert.deepEqual(progress.recentOf(LOOK_ROTATION), kept, 'a forced look is not her rotation');
  } finally {
    setCastOptions({ fixed: true, overrides: {}, look: null });
    progress.reset();
  }
  assert.equal(episode.look, DEFAULT_LOOK);
});

test('choice mode: the costume on her card is the one she wears', () => {
  try {
    setCastOptions({ fixed: false, always: '', ...seedRands(9), overrides: {} });
    for (let i = 0; i < 12; i++) {
      resetEpisode();
      episode.choice = true;
      const card = episode.look;
      chooseAlly('ellie');
      chooseVillain('julia');
      assert.deepEqual([episode.hero, episode.villain, episode.look], ['julia', 'julia', card]);
    }
  } finally {
    setCastOptions({ fixed: true, overrides: {} });
  }
});

test('her fight goes through all four, from the one she wears', () => {
  assert.deepEqual(lookOrder('julia', 'raven').map((l) => l.id), ['raven', 'midnight', 'shadow', 'robot']);
  assert.deepEqual(lookOrder('smaug', 'raven'), []);
});

test('good again she is somebody of her own: not Julia, in her own colors', () => {
  assert.equal(reformedId('julia'), 'julia_reformed');
  assert.equal(reformedId('smaug'), 'smaug');
  assert.equal(twinOf('julia_reformed')?.id, 'julia');
  assert.equal(twinOf('julia'), undefined);
  assert.ok(canFace('julia', 'julia'));
  assert.ok(!canFace('smaug', 'smaug'));
  for (const l of LOOKS) {
    const state = { ...episode, villain: 'julia', look: l.id };
    assert.equal(castArt('julia_reformed', false, state), l.goodArt);
    assert.notEqual(castArt('julia', false, state), l.goodArt);
    // As tall as Julia, head to soles: her crown is not her height.
    assert.ok(castScale('julia_reformed', state) >= 1 && castScale('julia_reformed', state) < 1.06, l.id);
  }
});
