import {NextRequest,NextResponse} from 'next/server';
import {createServerSupabase} from '@/lib/supabase';
import {hasSupabase} from '@/lib/env';
import {isAuthorizedOwner} from '@/lib/owner';
import {isSameOrigin} from '@/lib/secure-requests';
import {isReviewStatus,normalizeReviewUsername} from '@/lib/review';
import type {User} from '@supabase/supabase-js';

type OwnerAccess =
  | {db: Awaited<ReturnType<typeof createServerSupabase>>;user:User}
  | {error:string;status:number};

async function ownerClient():Promise<OwnerAccess> {
  if (!hasSupabase()) return {error:'Supabase not configured',status:503} as const;
  const db=await createServerSupabase();
  const {data:{user},error}=await db.auth.getUser();
  if (error || !user) return {error:'Authentication required',status:401} as const;
  if (!isAuthorizedOwner(user.email)) return {error:'Unauthorized',status:403} as const;
  return {db,user} as const;
}
function fail(error:string,status:number) {
  return NextResponse.json({error},{status,headers:{'Cache-Control':'no-store'}});
}
function sameOrigin(request:NextRequest) {return isSameOrigin(request);}

export async function GET() {
  const access=await ownerClient();
  if ('error' in access) return fail(access.error ?? 'Access denied',access.status);
  const {data,error}=await access.db.from('manual_review_queue')
    .select('id,username,review_status,added_at,reviewed_at')
    .eq('owner_id',access.user.id).order('added_at',{ascending:false}).limit(500);
  if (error) return fail('Unable to read review queue. Apply SQL migration 0002 in Supabase.',503);
  return NextResponse.json({items:data ?? []},{headers:{'Cache-Control':'no-store'}});
}

export async function POST(request:NextRequest) {
  if (!sameOrigin(request)) return fail('Invalid origin',403);
  const access=await ownerClient();
  if ('error' in access) return fail(access.error ?? 'Access denied',access.status);
  const input=await request.json().catch(()=>null);
  const username=normalizeReviewUsername(input?.username);
  if (!username) return fail('Enter a valid Instagram username (1-30 characters).',400);
  const {data,error}=await access.db.from('manual_review_queue').insert({
    owner_id:access.user.id,username,review_status:'pending'
  }).select('id,username,review_status,added_at,reviewed_at').single();
  if (error?.code==='23505') return fail('Username already exists in your review list.',409);
  if (error) return fail('Cannot save review item. Check migration 0002.',503);
  return NextResponse.json({item:data},{status:201,headers:{'Cache-Control':'no-store'}});
}

export async function PATCH(request:NextRequest) {
  if (!sameOrigin(request)) return fail('Invalid origin',403);
  const access=await ownerClient();
  if ('error' in access) return fail(access.error ?? 'Access denied',access.status);
  const input=await request.json().catch(()=>null);
  if (typeof input?.id!=='string' || !/^[0-9a-f-]{36}$/i.test(input.id) || !isReviewStatus(input.status))
    return fail('Invalid item or status.',400);
  const {data,error}=await access.db.from('manual_review_queue').update({
    review_status:input.status,
    reviewed_at:input.status==='pending'?null:new Date().toISOString()
  }).eq('owner_id',access.user.id).eq('id',input.id)
    .select('id,username,review_status,added_at,reviewed_at').maybeSingle();
  if (error) return fail('Unable to update review item.',503);
  if (!data) return fail('Review item not found.',404);
  return NextResponse.json({item:data},{headers:{'Cache-Control':'no-store'}});
}

export async function DELETE(request:NextRequest) {
  if (!sameOrigin(request)) return fail('Invalid origin',403);
  const access=await ownerClient();
  if ('error' in access) return fail(access.error ?? 'Access denied',access.status);
  const input=await request.json().catch(()=>null);
  if (typeof input?.id!=='string' || !/^[0-9a-f-]{36}$/i.test(input.id)) return fail('Invalid item.',400);
  const {data,error}=await access.db.from('manual_review_queue').delete()
    .eq('owner_id',access.user.id).eq('id',input.id).select('id').maybeSingle();
  if (error) return fail('Unable to remove review item.',503);
  if (!data) return fail('Review item not found.',404);
  return NextResponse.json({ok:true},{headers:{'Cache-Control':'no-store'}});
}
