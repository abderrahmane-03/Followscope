export const hasSupabase = () => Boolean(
  process.env.NEXT_PUBLIC_SUPABASE_URL?.startsWith('https://') &&
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY &&
  !process.env.NEXT_PUBLIC_SUPABASE_URL?.includes('YOUR_PROJECT')
);

export const hasMeta = () => Boolean(
  process.env.INSTAGRAM_APP_ID && !process.env.INSTAGRAM_APP_ID.startsWith('YOUR_') &&
  process.env.INSTAGRAM_APP_SECRET && !process.env.INSTAGRAM_APP_SECRET.startsWith('YOUR_') &&
  process.env.INSTAGRAM_REDIRECT_URI?.startsWith('https://') &&
  process.env.APP_ENCRYPTION_KEY && !process.env.APP_ENCRYPTION_KEY.startsWith('YOUR_') &&
  process.env.SUPABASE_SERVICE_ROLE_KEY && !process.env.SUPABASE_SERVICE_ROLE_KEY.startsWith('YOUR_') &&
  process.env.FOLLOWSCOPE_OWNER_EMAIL && process.env.FOLLOWSCOPE_OWNER_EMAIL.includes('@')
);
