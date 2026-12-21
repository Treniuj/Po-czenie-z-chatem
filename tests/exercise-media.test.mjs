import test from 'node:test';
import assert from 'node:assert/strict';
import { getExerciseMediaStoragePath, signExerciseMediaRows } from '../lib/exercise-media.js';

test('extracts object paths from existing public Supabase URLs', () => {
  const url = 'https://project.supabase.co/storage/v1/object/public/exercise-media/exercise-1/photo1.webp';
  assert.equal(getExerciseMediaStoragePath(url), 'exercise-1/photo1.webp');
});

test('extracts object paths from signed Supabase URLs', () => {
  const url = 'https://project.supabase.co/storage/v1/object/sign/exercise-media/exercise-1/photo2.webp?token=abc';
  assert.equal(getExerciseMediaStoragePath(url), 'exercise-1/photo2.webp');
});

test('accepts raw object paths and ignores external URLs', () => {
  assert.equal(getExerciseMediaStoragePath('exercise-1/photo1.webp'), 'exercise-1/photo1.webp');
  assert.equal(getExerciseMediaStoragePath('https://cdn.example.com/photo.webp'), null);
  assert.equal(getExerciseMediaStoragePath(''), null);
});

test('signs unique paths in one batch and preserves unrelated URLs', async () => {
  const calls = [];
  const sb = {
    storage: {
      from(bucket) {
        assert.equal(bucket, 'exercise-media');
        return {
          async createSignedUrls(paths, expiresIn) {
            calls.push({ paths, expiresIn });
            return {
              data: paths.map(path => ({ path, signedUrl: 'https://signed.example/' + path })),
              error: null,
            };
          },
        };
      },
    },
  };
  const rows = [
    { id: '1', photo1_url: 'https://project.supabase.co/storage/v1/object/public/exercise-media/a.webp', photo2_url: 'a.webp' },
    { id: '2', photo1_url: 'https://cdn.example.com/b.webp', photo2_url: null },
  ];
  const result = await signExerciseMediaRows(sb, rows, 600);
  assert.equal(calls.length, 1);
  assert.deepEqual(calls[0], { paths: ['a.webp'], expiresIn: 600 });
  assert.equal(result[0].photo1_url, 'https://signed.example/a.webp');
  assert.equal(result[0].photo2_url, 'https://signed.example/a.webp');
  assert.equal(result[1].photo1_url, 'https://cdn.example.com/b.webp');
  assert.equal(result[1].photo2_url, '');
});
