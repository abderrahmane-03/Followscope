import {redirect} from 'next/navigation';
import {isAuthorizedOwner} from '@/lib/owner';
import {Dashboard} from '@/components/dashboard';
import {hasMeta,hasSupabase} from '@/lib/env';
import {createServerSupabase} from '@/lib/supabase';
import type {AccountRecord} from '@/lib/accounts';

export const dynamic='force-dynamic';
export default async function Home({searchParams}:{searchParams:Promise<{notice?:string}>}) {
  const params=await searchParams;
  if (!hasSupabase() || !process.env.FOLLOWSCOPE_OWNER_EMAIL) redirect('/login?error=setup_required');
  let userEmail:string|null=null;
  let account:AccountRecord|null=null;
  let history:{recorded_at:string;followers_count:number|null}[]=[];
  if(hasSupabase()) {
    const supabase=await createServerSupabase();
    const {data:{user}}=await supabase.auth.getUser();
    if(!user) redirect('/login');
    if(!isAuthorizedOwner(user.email)) redirect('/login?error=access_restricted');
    if(user && isAuthorizedOwner(user.email)) {
      userEmail=user.email ?? null;
      const {data}=await supabase.from('instagram_accounts').select('id,owner_id,instagram_user_id,username,display_name,avatar_url,followers_count,following_count,last_count_sync,status').eq('owner_id',user.id).maybeSingle();
      account=data as AccountRecord|null;
      if(account) {
        const {data:rows}=await supabase.from('count_history').select('recorded_at,followers_count').eq('account_id',account.id).order('recorded_at',{ascending:false}).limit(30);
        history=(rows || []).reverse();
      }
    }
  }
  return <Dashboard mode="live" setup={{supabase:hasSupabase(),meta:hasMeta()}} account={account} userEmail={userEmail} history={history} notice={params.notice ?? null}/>;
}
