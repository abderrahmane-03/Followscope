import {NextRequest,NextResponse} from 'next/server';
import {createAdminSupabase} from '@/lib/supabase';
import {syncAccountMetrics} from '@/lib/accounts';
export const dynamic='force-dynamic';

export async function GET(request:NextRequest) {
  const secret=process.env.CRON_SECRET;
  if(!secret || request.headers.get('authorization')!==`Bearer ${secret}`)
    return NextResponse.json({error:'Unauthorized'},{status:401});
  const {data:accounts,error}=await createAdminSupabase().from('instagram_accounts').select('id').order('created_at',{ascending:true}).limit(50);
  if(error) return NextResponse.json({error:'Unable to list accounts'},{status:500});
  let synced=0,failed=0;
  for(const account of accounts ?? []) {
    try {await syncAccountMetrics(account.id);synced++;}
    catch{failed++;}
  }
  return NextResponse.json({scope:'counts_only',synced,failed});
}
