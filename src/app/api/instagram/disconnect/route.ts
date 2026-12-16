import {isAuthorizedOwner} from '@/lib/owner';
import { NextRequest,NextResponse } from 'next/server';
import { createServerSupabase } from '@/lib/supabase';
import {hasSupabase} from '@/lib/env';
import {isSameOrigin} from '@/lib/secure-requests';
export async function POST(request: NextRequest) {
  if (!isSameOrigin(request)) return NextResponse.json({error:'Invalid request origin'},{status:403});
  if (!hasSupabase()) return NextResponse.json({error:'Not configured'},{status:503});
  const supabase=await createServerSupabase();
  const {data:{user}}=await supabase.auth.getUser();
  if (!user) return NextResponse.json({error:'Not signed in'},{status:401});
  // Owner RLS allows deletion only if policy granted; use server administrator after checking identity.
  const {data:account}=await supabase.from('instagram_accounts').select('id').eq('owner_id',user.id).maybeSingle();
  if(!account) return NextResponse.json({ok:true});
  const {createAdminSupabase}=await import('@/lib/supabase');
  const {error}=await createAdminSupabase().from('instagram_accounts').delete().eq('id',account.id).eq('owner_id',user.id);
  if(error) return NextResponse.json({error:'Could not disconnect account'},{status:500});
  return NextResponse.json({ok:true});
}
