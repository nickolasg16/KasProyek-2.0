import test from 'node:test';
import assert from 'node:assert/strict';
import { diagnoseAuthError } from './authDiagnostics';

test('diagnoseAuthError identifies popup-blocked and recommends opening in a new tab', () => {
  const diag = diagnoseAuthError({ code: 'auth/popup-blocked', message: 'Popup blocked' });
  assert.equal(diag.code, 'auth/popup-blocked');
  assert.equal(diag.recommendNewTab, true);
  assert.match(diag.title, /Popup/i);
});

test('diagnoseAuthError extracts auth code from wrapped Firebase error message', () => {
  const diag = diagnoseAuthError(
    new Error('Firebase: Error (auth/unauthorized-domain).'),
    'preview.example.app'
  );
  assert.equal(diag.code, 'auth/unauthorized-domain');
  assert.match(diag.explanation, /preview\.example\.app/);
  assert.equal(diag.recommendNewTab, true);
});

test('diagnoseAuthError handles network error without forcing new tab', () => {
  const diag = diagnoseAuthError({ code: 'auth/network-request-failed' });
  assert.equal(diag.code, 'auth/network-request-failed');
  assert.equal(diag.recommendNewTab, false);
});
