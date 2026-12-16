import {isAuthorizedOwner} from '@/lib/owner';
import { timingSafeEqual } from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import {createAdminSupabase,createServerSupabase} from '@/lib/supabase';
import {encryptToken} from '@/lib/crypto';
import {exchangeInstagramCode,exchangeLongLived,fetchInstagramProfile} from '@/lib/instagram';
import {hasMeta,hasSupabase} from '@/lib/env';

function sameState(a: string | undefined,b: string | null): boolean {
  if (!a || !b) return false;
  const left = Buffer.from(a),right=Buffer.from(b);
  return left.length===right.length && timingSafeEqual(left,right);
}
export async function GET(request: NextRequest) {
  const base = request.nextUrl.origin;
  const returnTo = (notice: string) => {
    const response = NextResponse.redirect(new URL(`/?notice=${notice}`,base));
    response.cookies.delete('fs_ig_oauth_state');
    response.headers.set('Cache-Control','no-store');
    return response;
  };
  if (!hasMeta() || !hasSupabase()) return returnTo('setup_required');
  if (request.nextUrl.searchParams.get('error')) return returnTo('instagram_declined');
  const code = request.nextUrl.searchParams.get('code')?.replace(/#_$/,'');
  if (!code || !sameState(request.cookies.get('fs_ig_oauth_state')?.value,request.nextUrl.searchParams.get('state')))
    return returnTo('invalid_oauth_state');
  const supabase = await createServerSupabase();
  const {data:{user},error:userError}=await supabase.auth.getUser();
  if (userError || !user) return returnTo('login_required');
  if(!isAuthorizedOwner(user.email)) return returnTo('access_restricted');
  try {
    const short = await exchangeInstagramCode(code);
    const long = await exchangeLongLived(short.access_token);
    const profile = await fetchInstagramProfile(long.access_token);
    const admin = createAdminSupabase();
    const {data:account,error:upsertError} = await admin.from('instagram_accounts').upsert({
      owner_id:user.id,
      instagram_user_id:profile.user_id || profile.id || short.user_id || '',
      username:profile.username,
      display_name:profile.name || null,
      avatar_url:profile.profile_picture_url || null,
      followers_count:profile.followers_count ?? null,
      following_count:profile.follows_count ?? null,
      last_count_sync:new Date().toISOString(),
      status:'connected',updated_at:new Date().toISOString()
    },{onConflict:'owner_id'}).select('id').single();
    if(upsertError || !account) throw upsertError || Error('Account save failed');
    const {error:credentialError} = await admin.from('instagram_credentials').upsert({
      account_id:account.id,
      token_encrypted:encryptToken(long.access_token),
      issued_at:new Date().toISOString(),
      expires_at:new Date(Date.now()+(long.expires_in ?? 5184000)*1000).toISOString()
    },{onConflict:'account_id'});
    if(credentialError) throw credentialError;
    await admin.from('count_history').insert({
      account_id:account.id,
      followers_count:profile.followers_count ?? null,
      following_count:profile.follows_count ?? null
    });
    return returnTo('instagram_connected');
  } catch (error) {
    // Intentionally do not log sensitive token responses or authorization codes.
    console.error('Instagram connection failed:',error instanceof Error?error.message:'Unexpected failure');
    return returnTo('instagram_connection_failed');
  }
}
