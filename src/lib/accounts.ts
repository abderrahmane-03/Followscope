import {createAdminSupabase} from './supabase';
import {decryptToken,encryptToken} from './crypto';
import {fetchInstagramProfile,refreshLongLived} from './instagram';

export type AccountRecord = {
  id: string; owner_id: string; instagram_user_id: string; username: string; display_name: string | null;
  avatar_url: string | null; followers_count: number | null; following_count: number | null;
  last_count_sync: string | null; status: 'connected'|'reauth_required'|'sync_error';
};

export async function syncAccountMetrics(accountId: string): Promise<void> {
  const admin = createAdminSupabase();
  const {data: account,error: accountError} = await admin.from('instagram_accounts').select('*').eq('id',accountId).single();
  if (accountError || !account) throw new Error('Account not found');
  const {data: credentials,error: tokenError} = await admin.from('instagram_credentials').select('*').eq('account_id',accountId).single();
  if (tokenError || !credentials) throw new Error('Instagram credentials not found');
  let token = decryptToken(credentials.token_encrypted);
  const expires = new Date(credentials.expires_at).getTime();
  const issued = new Date(credentials.issued_at).getTime();
  const now = Date.now();
  try {
    // Refresh well before expiration; Meta requires the token to be at least 24 hours old.
    if (expires - now < 30*24*3600*1000 && now-issued > 25*3600*1000) {
      const refreshed = await refreshLongLived(token);
      token = refreshed.access_token;
      const {error} = await admin.from('instagram_credentials').update({
        token_encrypted: encryptToken(token),
        issued_at: new Date().toISOString(),
        expires_at: new Date(Date.now()+(refreshed.expires_in ?? 5184000)*1000).toISOString()
      }).eq('account_id',accountId);
      if (error) throw error;
    }
    const profile = await fetchInstagramProfile(token);
    const {error} = await admin.from('instagram_accounts').update({
      username: profile.username, display_name: profile.name ?? null,
      avatar_url: profile.profile_picture_url ?? null,
      followers_count: profile.followers_count ?? null,
      following_count: profile.follows_count ?? null,
      status:'connected',last_count_sync: new Date().toISOString(), updated_at:new Date().toISOString()
    }).eq('id',accountId);
    if (error) throw error;
    await admin.from('count_history').insert({
      account_id:accountId, followers_count:profile.followers_count ?? null,
      following_count:profile.follows_count ?? null
    });
  } catch(err) {
    await admin.from('instagram_accounts').update({
      status: (Date.now() > expires) ? 'reauth_required' : 'sync_error', updated_at: new Date().toISOString()
    }).eq('id',accountId);
    throw err;
  }
}
