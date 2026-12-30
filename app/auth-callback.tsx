import { Redirect } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';

// Web only: this page loads in the sign-in popup and hands the result back to
// the window that opened it. In the app, the redirect never opens a screen.
WebBrowser.maybeCompleteAuthSession();

export default function AuthCallback() {
  return <Redirect href="/" />;
}
