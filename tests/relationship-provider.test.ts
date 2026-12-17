import test from 'node:test';
import assert from 'node:assert/strict';
import {
  collectCompleteSide,collectCompleteSnapshot,RelationshipSyncError,
  type ProviderPage,type RelationshipProvider,type RelationshipSide
} from '../src/lib/relationship-provider.ts';
import {runApprovedRelationshipSync} from '../src/lib/verified-relationship-sync.ts';

const approved={ownerGrantedAccess:true,collectionPermitted:true,evidence:'Owner consent and approved provider data license documented.'};
function provider(sides:Record<RelationshipSide,ProviderPage[]>,authorization=approved):RelationshipProvider {
  return {id:'test-provider',authorization,async fetchPage(side,cursor) {
    const pages=sides[side];
    const index=cursor===null?0:Number(cursor);
    if(!pages[index])throw Error('Missing fixture page');
    return pages[index];
  }};
}
function one(names:string[]):ProviderPage[] {
  return [{usernames:names,nextCursor:null,isLastPage:true,expectedTotal:names.length}];
}
function fixture(followers:ProviderPage[],following:ProviderPage[]):RelationshipProvider {
  return provider({follower:followers,following});
}
async function rejectsCode(work:()=>Promise<unknown>, code:string) {
  await assert.rejects(work,e=>e instanceof RelationshipSyncError && e.code===code);
}

test('collects complete paginated sets and computes non-followers with no network calls',async()=>{
  const src=fixture(
    [{usernames:['@Ana'],nextCursor:'1',isLastPage:false,expectedTotal:2},
      {usernames:['Bob'],nextCursor:null,isLastPage:true,expectedTotal:2}],
    one(['ana','carl'])
  );
  let saved=0;
  const output=await runApprovedRelationshipSync(src,async snapshot=>{
    saved++;
    assert.deepEqual(snapshot.followers,['ana','bob']);
    assert.deepEqual(snapshot.following,['ana','carl']);
    return 'test-snapshot-id';
  });
  assert.equal(saved,1);
  assert.deepEqual(output.comparison,{notFollowingBack:['carl'],fans:['bob'],mutuals:['ana']});
});

test('refuses sources without approved owner access and usage permission',async()=>{
  let contacted=false;
  const src:RelationshipProvider={id:'unapproved',authorization:{...approved,collectionPermitted:false},
    async fetchPage(){contacted=true;return one([])[0];}};
  await rejectsCode(()=>collectCompleteSnapshot(src),'PROVIDER_NOT_AUTHORIZED');
  assert.equal(contacted,false);
});

test('incomplete second side is never stored, even after first side completes',async()=>{
  const src=fixture(one(['ana']),[{usernames:['bob'],nextCursor:null,isLastPage:true,expectedTotal:2}]);
  let saved=false;
  await rejectsCode(()=>runApprovedRelationshipSync(src,async()=>{saved=true;return 'id';}),'TOTAL_MISMATCH');
  assert.equal(saved,false);
});

test('rejects pagination cycles',async()=>{
  const src=fixture([
    {usernames:['a'],nextCursor:'1',isLastPage:false,expectedTotal:3},
    {usernames:['b'],nextCursor:'1',isLastPage:false,expectedTotal:3}
  ],one([]));
  await rejectsCode(()=>collectCompleteSide(src,'follower'),'PAGINATION_LOOP');
});

test('rejects duplicate usernames after normalization',async()=>{
  await rejectsCode(()=>collectCompleteSide(fixture(one(['@Ana','ANA']),one([])),'follower'),'DUPLICATE_USERNAME');
});

test('rejects a provider changing expected total between pages',async()=>{
  const src=fixture([
    {usernames:['a'],nextCursor:'1',isLastPage:false,expectedTotal:2},
    {usernames:['b'],nextCursor:null,isLastPage:true,expectedTotal:3}
  ],one([]));
  await rejectsCode(()=>collectCompleteSide(src,'follower'),'TOTAL_CHANGED');
});

test('rejects missing cursor on a purported non-final page',async()=>{
  const src=fixture([{usernames:[],nextCursor:null,isLastPage:false,expectedTotal:1}],one([]));
  await rejectsCode(()=>collectCompleteSide(src,'follower'),'PAGE_MALFORMED');
});

test('rejects Instagram URLs instead of usernames',async()=>{
  const src=fixture(one(['https://instagram.com/ana']),one([]));
  await rejectsCode(()=>collectCompleteSide(src,'follower'),'USERNAME_INVALID');
});

test('rejects untrustworthy totals even at final page',async()=>{
  const src=fixture([{usernames:['ana'],nextCursor:null,isLastPage:true,expectedTotal:0}],one([]));
  await rejectsCode(()=>collectCompleteSide(src,'follower'),'TOTAL_MISMATCH');
});

test('does not expose provider errors or partial data in error text',async()=>{
  const src:RelationshipProvider={id:'fixture',authorization:approved,async fetchPage(){throw Error('Sensitive bearer token!');}};
  await assert.rejects(()=>collectCompleteSnapshot(src),e=>{
    assert.ok(e instanceof RelationshipSyncError);
    assert.equal(e.code,'PAGE_FETCH_FAILED');
    assert.ok(!e.message.includes('bearer'));
    return true;
  });
});
