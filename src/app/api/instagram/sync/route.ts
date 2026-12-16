import {isAuthorizedOwner} from '@/lib/owner';
import { NextRequest,NextResponse } from 'next/server';
import { createServerSupabase } from '@/lib/supabase';
import { hasSupabase } from '@/lib/env';
import { syncAccountMetrics } from '@/lib/accounts';
import {isSameOrigin} from '@/lib/secure-requests';

export async function POST(request: NextRequest) {
  if (!isSameOrigin(request)) return NextResponse.json({error:'Invalid request origin'},{status:403});
  if (!hasSupabase()) return NextResponse.json({error:'Supabase is not configured'},{status:503});
  const supabase = await createServerSupabase();
  const {data:{user}} = await supabase.auth.getUser();
  if (!user) return NextResponse.json({error:'Not signed in'},{status:401});
  if(!isAuthorizedOwner(user.email)) return NextResponse.json({error:'Not authorized for this private workspace'},{status:403});
  const {data:account} = await supabase.from('instagram_accounts').select('id').eq('owner_id',user.id).maybeSingle();
  if (!account) return NextResponse.json({error:'Connect Instagram first'},{status:404});
  try { await syncAccountMetrics(account.id); return NextResponse.json({ok:true,scope:'profile_counts_only'}); }
  catch (error) {
    console.error('Instagram sync failed:',error instanceof Error?error.message:'Unexpected failure');
    return NextResponse.json({error:'Sync failed. Check the Meta connection or try reconnecting.'},{status:502});
  }
}
