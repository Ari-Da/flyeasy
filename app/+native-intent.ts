/**
 * On Android the Google/Microsoft redirect reaches Expo Router as well as the
 * sign-in code that is waiting for it (lib/socialAuth.ts). Ignore it here, so
 * the user stays on the screen they started from.
 */
export function redirectSystemPath({ path, initial }: { path: string; initial: boolean }) {
  if (path.includes('auth-callback')) return initial ? '/' : null;
  return path;
}
