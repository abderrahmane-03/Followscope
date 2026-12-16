import test from 'node:test';
import assert from 'node:assert/strict';
import {compareRelationships, detectUnfollowers, normalizeUsername} from '../src/lib/compare.ts';

test('normalizes account names', () => assert.equal(normalizeUsername(' @Alice  '), 'alice'));
test('compares full lists with deduplication', () => {
  assert.deepEqual(compareRelationships({followers:['Alice','carol','CAROL'],following:['@alice','bob','dan'],complete:true}), {
    notFollowingBack:['bob','dan'],fans:['carol'],mutuals:['alice']
  });
});
test('rejects incomplete pagination', () => {
  assert.throws(() => compareRelationships({followers:[],following:[],complete:false}), /incomplete/);
});
test('unfollowers require two complete snapshots', () => {
  assert.deepEqual(detectUnfollowers({followers:['one','two'],following:[],complete:true},{followers:['two'],following:[],complete:true}),['one']);
  assert.throws(() => detectUnfollowers({followers:[],following:[],complete:false},{followers:[],following:[],complete:true}));
});
