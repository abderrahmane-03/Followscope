/** Official Instagram API with Instagram Login. Never calls undocumented relationship endpoints. */
const LOGIN_HOST = 'https://www.instagram.com/oauth/authorize';
const TOKEN_HOST = 'https://api.instagram.com/oauth/access_token';
const GRAPH_HOST = 'https://graph.instagram.com';
const PROFILE_FIELDS = 'user_id,username,name,account_type,profile_picture_url,followers_count,follows_count';

export interface InstagramProfile {
  id?: string;
  user_id?: string;
  username: string;
  name?: string;
  account_type?: string;
  profile_picture_url?: string;
  followers_count?: number;
  follows_count?: number;
}
type AccessToken = {access_token: string; user_id?: string; expires_in?: number};

async function readJson<T>(response: Response, action: string): Promise<T> {
  // Never put Instagram responses in client-facing errors (they may contain sensitive data).
  if (!response.ok) throw new Error(`${action} failed with HTTP ${response.status}`);
  const result: unknown = await response.json();
  if (result === null || typeof result !== 'object') throw new Error(`${action}: invalid response`);
  return result as T;
}

export function instagramAuthorizationUrl(state: string): string {
  const appId = process.env.INSTAGRAM_APP_ID!;
  const redirect = process.env.INSTAGRAM_REDIRECT_URI!;
  const url = new URL(LOGIN_HOST);
  url.searchParams.set('client_id', appId);
  url.searchParams.set('redirect_uri', redirect);
  url.searchParams.set('scope', 'instagram_business_basic');
  url.searchParams.set('response_type', 'code');
  url.searchParams.set('state', state);
  return url.toString();
}

export async function exchangeInstagramCode(code: string): Promise<AccessToken> {
  const body = new URLSearchParams({
    client_id: process.env.INSTAGRAM_APP_ID!,
    client_secret: process.env.INSTAGRAM_APP_SECRET!,
    grant_type: 'authorization_code',
    redirect_uri: process.env.INSTAGRAM_REDIRECT_URI!,
    code
  });
  const response = await fetch(TOKEN_HOST, {
    method: 'POST', headers: {'Content-Type':'application/x-www-form-urlencoded'},
    body, cache: 'no-store'
  });
  return readJson<AccessToken>(response,'Instagram authorization');
}

export async function exchangeLongLived(shortToken: string): Promise<AccessToken> {
  const url = new URL('/access_token',GRAPH_HOST);
  url.searchParams.set('grant_type','ig_exchange_token');
  url.searchParams.set('client_secret',process.env.INSTAGRAM_APP_SECRET!);
  url.searchParams.set('access_token',shortToken);
  const response = await fetch(url,{cache:'no-store'});
  return readJson<AccessToken>(response,'Long-lived token exchange');
}

export async function refreshLongLived(token: string): Promise<AccessToken> {
  const url = new URL('/refresh_access_token',GRAPH_HOST);
  url.searchParams.set('grant_type','ig_refresh_token');
  url.searchParams.set('access_token',token);
  const response = await fetch(url,{cache:'no-store'});
  return readJson<AccessToken>(response,'Long-lived token refresh');
}

export async function fetchInstagramProfile(token: string): Promise<InstagramProfile> {
  // Instagram Login profile endpoint: no follower identity list is available.
  const url = new URL('/me',GRAPH_HOST);
  url.searchParams.set('fields', PROFILE_FIELDS);
  const response = await fetch(url,{
    headers: { Authorization: `Bearer ${token}` }, cache:'no-store'
  });
  const profile = await readJson<InstagramProfile>(response,'Instagram profile request');
  if (!profile.username) throw new Error('Instagram profile has no username');
  return profile;
}
