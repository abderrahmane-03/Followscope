import {NextRequest,NextResponse} from 'next/server';
import {createServerSupabase} from '@/lib/supabase';
import {hasSupabase} from '@/lib/env';
export async function GET(request:NextRequest) {
  const url=request.nextUrl;
  const code=url.searchParams.get('code');
  if(!code || !hasSupabase()) return NextResponse.redirect(new URL('/login?error=invalid_link',url.origin));
  const supabase=await createServerSupabase();
  const {error}=await supabase.auth.exchangeCodeForSession(code);
  return NextResponse.redirect(new URL(error?'/login?error=expired_link':'/',url.origin));
}
