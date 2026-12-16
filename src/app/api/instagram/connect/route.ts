import {isAuthorizedOwner} from '@/lib/owner';
import { randomBytes } from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { hasMeta, hasSupabase } from '@/lib/env';
import { createServerSupabase } from '@/lib/supabase';
import { instagramAuthorizationUrl } from '@/lib/instagram';

export async function GET(request: NextRequest) {
  const base = request.nextUrl.origin;
  if (!hasSupabase() || !hasMeta()) return NextResponse.redirect(new URL('/?notice=setup_required',base));
  const supabase = await createServerSupabase();
  const {data:{user},error} = await supabase.auth.getUser();
  if (error || !user) return NextResponse.redirect(new URL('/login',base));
  if(!isAuthorizedOwner(user.email)) return NextResponse.redirect(new URL('/?notice=access_restricted',base));
  const state = randomBytes(32).toString('base64url');
  const response = NextResponse.redirect(instagramAuthorizationUrl(state));
  response.cookies.set('fs_ig_oauth_state',state,{
    httpOnly:true,secure:process.env.NODE_ENV==='production',sameSite:'lax',path:'/',maxAge:600
  });
  response.headers.set('Cache-Control','no-store');
  return response;
}
