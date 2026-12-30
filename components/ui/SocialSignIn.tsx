import { useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Path, Rect } from 'react-native-svg';
import { useAuth } from '@/auth/AuthContext';
import { Button } from '@/components/ui/Button';
import { Text } from '@/components/ui/Text';
import type { SocialProvider } from '@/lib/socialAuth';
import { useTheme } from '@/theme';

type SocialSignInProps = {
  /** Same meaning as "Remember me" for a password login. */
  remember?: boolean;
  /** False while the terms checkbox on the sign-up form is unticked. */
  agreed?: boolean;
  disabled?: boolean;
  onError: (message: string | null) => void;
};

/** "Continue with Google / Microsoft", shared by the log-in and sign-up screens. */
export function SocialSignIn({ remember = true, agreed = true, disabled, onError }: SocialSignInProps) {
  const t = useTheme();
  const router = useRouter();
  const { signInWithProvider } = useAuth();
  const [pending, setPending] = useState<SocialProvider | null>(null);

  const start = async (provider: SocialProvider) => {
    if (!agreed) {
      onError('Please agree to terms & privacy.');
      return;
    }
    onError(null);
    setPending(provider);
    try {
      const session = await signInWithProvider(provider, remember);
      if (session) router.replace('/(app)/find');
    } catch (e) {
      onError(e instanceof Error ? e.message : 'Something went wrong.');
    } finally {
      setPending(null);
    }
  };

  const rule = <View style={{ flex: 1, height: 1, backgroundColor: t.colors.rule }} />;
  const button = (provider: SocialProvider, label: string, logo: React.ReactNode) => (
    <Button
      kind="secondary"
      size="lg"
      full
      leftIcon={logo}
      loading={pending === provider}
      disabled={disabled || (pending !== null && pending !== provider)}
      onPress={() => start(provider)}
    >
      {label}
    </Button>
  );

  return (
    <View style={{ gap: 10 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        {rule}
        <Text variant="caption" tone="soft">
          or
        </Text>
        {rule}
      </View>
      {button('google', 'Continue with Google', <GoogleLogo />)}
      {button('azure', 'Continue with Microsoft', <MicrosoftLogo />)}
    </View>
  );
}

// Both brands require their own colors, so these don't follow the theme.
function GoogleLogo() {
  return (
    <Svg width={18} height={18} viewBox="0 0 48 48">
      <Path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
      <Path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
      <Path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
      <Path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
    </Svg>
  );
}

function MicrosoftLogo() {
  return (
    <Svg width={18} height={18} viewBox="0 0 21 21">
      <Rect x={0} y={0} width={10} height={10} fill="#F25022" />
      <Rect x={11} y={0} width={10} height={10} fill="#7FBA00" />
      <Rect x={0} y={11} width={10} height={10} fill="#00A4EF" />
      <Rect x={11} y={11} width={10} height={10} fill="#FFB900" />
    </Svg>
  );
}
