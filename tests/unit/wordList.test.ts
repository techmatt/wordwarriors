/**
 * docs/words.txt (item 217), the live words on one page: current, complete and
 * small enough to read in one call. `npm run bank:audit` rewrites it.
 */

import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { test } from 'node:test';

import { BANK_BY_WORD, LIVE, STORED_WHY } from '../../content/phonics/bank';
import { LITTLE_WORDS } from '../../content/phonics/little';
import { ROLE_MARK, WORDS_FILE, wordListText } from '../../tools/phonics/wordList';

const STALE = 'docs/words.txt is stale: run `npm run bank:audit` and commit it';
const file = existsSync(WORDS_FILE) ? readFileSync(WORDS_FILE, 'utf8') : '';

test('word list: docs/words.txt is what the bank says', () => {
  assert.ok(file === wordListText(), STALE);
});

test('word list: every live word once, with its role, under its own spelling; under 8 KB', () => {
  assert.ok(file, STALE);
  assert.ok(Buffer.byteLength(file) < 8 * 1024, `${Buffer.byteLength(file)} bytes`);
  const [, live, rest] = file.trimEnd().split('\n\n');
  const listed: string[] = [];
  for (const line of live!.split('\n')) {
    const [name, words] = line.split(': ') as [string, string];
    const short = name.match(/^(CVC|blend|digraph) ([AEIOU])$/);
    for (const token of words.split(' ')) {
      listed.push(token);
      const w = BANK_BY_WORD[token.replace(/[*+]$/, '').toLowerCase()];
      assert.ok(w, `${token} is not in the bank: ${STALE}`);
      if (short) assert.deepEqual([w.level, w.vowel], [['CVC', 'blend', 'digraph'].indexOf(short[1]!) + 1, short[2]!.toLowerCase()], token);
      else assert.equal(w.vowel, null, token);
      const spelling = name.split(', ')[1];
      if (spelling) assert.match(w.word, new RegExp(spelling.toLowerCase().replace('_', '.+')), `${token} under ${name}`);
    }
  }
  assert.deepEqual(listed.sort(), LIVE.map((w) => `${w.word.toUpperCase()}${ROLE_MARK[w.role]}`).sort());
  for (const [label, words] of [['little words', LITTLE_WORDS], ['stored', Object.keys(STORED_WHY)]] as const) {
    const line = rest!.split('\n').find((l) => l.startsWith(label))!;
    assert.equal(line.split(': ')[1], words.join(' ').toUpperCase() || 'none');
  }
});
