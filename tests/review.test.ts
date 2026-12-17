import test from 'node:test';
import assert from 'node:assert/strict';
import {normalizeReviewUsername,isReviewStatus} from '../src/lib/review.ts';

test('manual username validation handles case and leading @',()=>{
  assert.equal(normalizeReviewUsername(' @Mode.Frame '),'mode.frame');
  assert.equal(normalizeReviewUsername('my_model_1'),'my_model_1');
  assert.equal(normalizeReviewUsername('a'), 'a');
});
test('manual username validation rejects profile URLs and invalid names',()=>{
  for(const val of ['https://instagram.com/user','@name/abc','a..b','.user','user.','','a'.repeat(31),null,12])
    assert.equal(normalizeReviewUsername(val),null);
});
test('review status is limited to manually confirmed states',()=>{
  assert.equal(isReviewStatus('pending'),true);
  assert.equal(isReviewStatus('reviewed'),true);
  assert.equal(isReviewStatus('skipped'),true);
  assert.equal(isReviewStatus('unfollowed'),false);
});
