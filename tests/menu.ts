/** The escape menu's hands (item 225): opened with Esc, pressed with the mouse. For tests/menu.spec.ts, sideTrip.spec.ts and the checker. */

import type { Page } from '@playwright/test';

import { until, type WWState } from './harness';

export const open = async (page: Page): Promise<WWState> => {
  await page.keyboard.press('Escape');
  return until(page, (s) => s.menu === 'menu', 10_000, 'the menu');
};

export const click = (page: Page, label: string): Promise<void> => page.getByRole('button', { name: label, exact: true }).click();

export const keepOn = async (page: Page): Promise<WWState> => {
  await click(page, 'Keep playing');
  return until(page, (s) => s.menu === null, 10_000, 'the menu closed');
};

/** All that may not move under the menu. */
export const still = ({ waits: _w, voice, ...s }: WWState) => ({ ...s, said: voice.history, speaking: voice.speaking, at: voice.at });
