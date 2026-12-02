import assert from 'node:assert/strict';
import { test } from 'node:test';
import { blogDocumentMiss } from '../src/lib/marketing/blog-document-status.ts';

test('cross-origin 404 defers and does not become a document 404', () => {
  assert.equal(blogDocumentMiss(404, true), 'defer');
  assert.equal(blogDocumentMiss(null, true), 'defer');
});

test('same-origin 404 and a missing post are real 404s', () => {
  assert.equal(blogDocumentMiss(404, false), 'not-found');
  assert.equal(blogDocumentMiss(null, false), 'not-found');
});

test('410 stays gone on every origin', () => {
  assert.equal(blogDocumentMiss(410, true), 'gone');
  assert.equal(blogDocumentMiss(410, false), 'gone');
});
