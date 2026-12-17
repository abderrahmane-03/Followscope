import {NextRequest,NextResponse} from 'next/server';
import {createServerSupabase} from '@/lib/supabase';
import {hasSupabase} from '@/lib/env';
import {isAuthorizedOwner} from '@/lib/owner';
import {isSameOrigin} from '@/lib/secure-requests';

// Only the configured owner can trigger a sign-in email. Other addresses
// receive the same generic message to avoid leaking the allowlist.
export async function POST(request: NextRequest) {
  if (!isSameOrigin(request)) return NextResponse.json({error:'Invalid origin'},{status:403});
  if (!hasSupabase() || !process.env.FOLLOWSCOPE_OWNER_EMAIL)
    return NextResponse.json({error:'Configure Supabase and FOLLOWSCOPE_OWNER_EMAIL in Vercel.'},{status:503});
  const input=await request.json().catch(()=>null);
  const email=typeof input?.email==='string'?input.email.trim().toLowerCase():'';
  if (email.length>254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
    return NextResponse.json({error:'Enter a valid email address.'},{status:400});
  const okMessage='If this is your configured owner email, a secure sign-in link will arrive shortly.';
  if (!isAuthorizedOwner(email)) return NextResponse.json({message:okMessage});
  const configuredUrl=process.env.APP_URL;
  if (!configuredUrl?.startsWith('https://'))
    return NextResponse.json({error:'Configure APP_URL to your live HTTPS site in Vercel.'},{status:503});
  const db=await createServerSupabase();
  const {error}=await db.auth.signInWithOtp({
    email,
    options:{emailRedirectTo:`${configuredUrl.replace(/\/$/,'')}/auth/callback`,shouldCreateUser:true}
  });
  if(error) {
    console.error('FollowScope sign-in request failed:',error.message);
    return NextResponse.json({error:'Could not send email. Check Supabase Auth settings or email limits.'},{status:503});
  }
  return NextResponse.json({message:okMessage});
}
