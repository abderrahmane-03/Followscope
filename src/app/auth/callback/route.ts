import {NextRequest,NextResponse} from 'next/server';
import {createServerSupabase} from '@/lib/supabase';
import {hasSupabase} from '@/lib/env';
import {isAuthorizedOwner} from '@/lib/owner';
export async function GET(request:NextRequest) {
  const url=request.nextUrl;
  const code=url.searchParams.get('code');
  if(!code || !hasSupabase()) return NextResponse.redirect(new URL('/login?error=invalid_link',url.origin));
  const supabase=await createServerSupabase();
  const {error}=await supabase.auth.exchangeCodeForSession(code);
  if (error) return NextResponse.redirect(new URL('/login?error=expired_link',url.origin));
  const {data:{user}}=await supabase.auth.getUser();
  if (!user || !isAuthorizedOwner(user.email)) {
    await supabase.auth.signOut();
    return NextResponse.redirect(new URL('/login?error=access_restricted',url.origin));
  }
  return NextResponse.redirect(new URL('/',url.origin));
}
