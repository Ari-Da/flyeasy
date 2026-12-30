import type { Session, SupabaseClient, User } from '@supabase/supabase-js';
import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';
import { createOAuthClient } from '@/lib/supabase';

/** Supabase's provider ids. `azure` covers Microsoft work and personal (Outlook) accounts. */
export type SocialProvider = 'google' | 'azure';

/**
 * Where the provider sends the user back: `flyeasy://auth-callback` in the app.
 * It must be in the Supabase dashboard's Redirect URLs. See also
 * app/+native-intent.ts and app/auth-callback.tsx.
 */
const CALLBACK_PATH = 'auth-callback';

/**
 * Run the provider's sign-in page and return the resulting session, or null if
 * the user closed the page. The caller hands the session to the main client.
 */
export async function authorizeWithProvider(provider: SocialProvider): Promise<Session | null> {
  const client = createOAuthClient();
  const redirectTo = Linking.createURL(CALLBACK_PATH);

  const { data, error } = await client.auth.signInWithOAuth({
    provider,
    options: {
      redirectTo,
      skipBrowserRedirect: true,
      // Microsoft only shares the email address when asked for it.
      ...(provider === 'azure' ? { scopes: 'email' } : {}),
    },
  });
  if (error) throw new Error(error.message);

  const result = await WebBrowser.openAuthSessionAsync(data.url, redirectTo);
  if (result.type !== 'success') return null;

  const params = new URL(result.url).searchParams;
  const code = params.get('code');
  if (!code) throw new Error(params.get('error_description') ?? 'Could not sign in. Please try again.');

  const { data: exchanged, error: exchangeError } = await client.auth.exchangeCodeForSession(code);
  if (exchangeError) throw new Error(exchangeError.message);

  await ensureProfileName(client, exchanged.user);
  return exchanged.session;
}

/**
 * These users never fill in the sign-up form, so take their name from the
 * provider. A name that is already on the profile is left alone.
 */
async function ensureProfileName(client: SupabaseClient, user: User): Promise<void> {
  const { data: profile, error } = await client
    .from('profiles')
    .select('first_name')
    .eq('id', user.id)
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (profile?.first_name) return;

  const names = providerName(user);
  const { error: saveError } = profile
    ? await client.from('profiles').update(names).eq('id', user.id)
    : await client.from('profiles').insert({ id: user.id, ...names });
  if (saveError) throw new Error(saveError.message);
}

function providerName(user: User): { first_name: string; last_name: string } {
  const meta = user.user_metadata as Record<string, string | undefined>;
  const [first, ...rest] = (meta.full_name ?? meta.name ?? '').trim().split(/\s+/);
  // Never fall back to the email address: other travelers see this name.
  return { first_name: first || 'Traveler', last_name: rest.join(' ') };
}
