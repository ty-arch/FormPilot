import assert from 'node:assert/strict';
import test from 'node:test';
import { matchDraftRoute } from '../src/drafts/matchDraftRoute.ts';

const cases = [
  ['GET', '/api/drafts/123', { kind: 'get', id: '123' }],
  ['PUT', '/api/drafts/abc-123', { kind: 'save', id: 'abc-123' }],
  ['GET', '/api/drafts/123?version=5', { kind: 'get', id: '123' }],
  ['GET', '/api/drafts/', { kind: 'notFound' }],
  ['GET', '/api/drafts/123/', { kind: 'notFound' }],
  ['GET', '/api/drafts/123/edit', { kind: 'notFound' }],
  ['POST', '/api/drafts/123', { kind: 'methodNotAllowed', allow: 'GET, PUT' }],
  ['POST', '/api/unknown', { kind: 'notFound' }],
];

for (const [method, url, expected] of cases) {
  test(`${method} ${url}`, () => {
    assert.deepEqual(matchDraftRoute(method, url), expected);
  });
}
