import { NextRequest } from 'next/server';
export function isSameOrigin(request: NextRequest): boolean {
  const origin = request.headers.get('origin');
  if (!origin) return false;
  const expected = process.env.APP_URL || request.nextUrl.origin;
  try { return new URL(origin).origin === new URL(expected).origin; }
  catch { return false; }
}
