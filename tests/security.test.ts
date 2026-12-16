import test from 'node:test';
import assert from 'node:assert/strict';
import {randomBytes} from 'node:crypto';
import {encryptToken,decryptToken} from '../src/lib/crypto.ts';
import {instagramAuthorizationUrl} from '../src/lib/instagram.ts';

test('symmetric encryption is authenticated and randomized', () => {
  process.env.APP_ENCRYPTION_KEY=randomBytes(32).toString('base64');
  const x=encryptToken('fake-test-token');
  const y=encryptToken('fake-test-token');
  assert.notEqual(x,y);
  assert.equal(decryptToken(x),'fake-test-token');
  const parts=x.split('.');
  parts[2]=(parts[2].startsWith('A')?'B':'A')+parts[2].slice(1);
  assert.throws(()=>decryptToken(parts.join('.')));
});

test('authorization requests minimum scope with a CSRF state', () => {
  process.env.INSTAGRAM_APP_ID='test-instagram-app';
  process.env.INSTAGRAM_REDIRECT_URI='https://example.com/api/instagram/callback';
  const url=new URL(instagramAuthorizationUrl('test-state'));
  assert.equal(url.origin,'https://www.instagram.com');
  assert.equal(url.searchParams.get('scope'),'instagram_business_basic');
  assert.equal(url.searchParams.get('state'),'test-state');
  assert.equal(url.searchParams.get('redirect_uri'),'https://example.com/api/instagram/callback');
});

test('private owner allowlist is case-insensitive and fails closed', async () => {
  const {isAuthorizedOwner} = await import('../src/lib/owner.ts');
  delete process.env.FOLLOWSCOPE_OWNER_EMAIL;
  assert.equal(isAuthorizedOwner('person@example.com'),false);
  process.env.FOLLOWSCOPE_OWNER_EMAIL=' Owner@Example.COM ';
  assert.equal(isAuthorizedOwner('owner@example.com'),true);
  assert.equal(isAuthorizedOwner('other@example.com'),false);
});
