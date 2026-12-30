import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, View } from 'react-native';
import { useAuth } from '@/auth/AuthContext';
import { Button } from '@/components/ui/Button';
import { Checkbox } from '@/components/ui/Checkbox';
import { Input } from '@/components/ui/Input';
import { Screen } from '@/components/ui/Screen';
import { SocialSignIn } from '@/components/ui/SocialSignIn';
import { Text } from '@/components/ui/Text';
import { TopBar } from '@/components/ui/TopBar';
import { VerifyBanner } from '@/components/ui/VerifyBanner';
import { ErrorText } from '@/components/ui/ErrorText';

export default function LogInScreen() {
  const router = useRouter();
  const { signIn } = useAuth();
  const params = useLocalSearchParams<{ email?: string; justSignedUp?: string; passwordReset?: string }>();
  const justSignedUp = params.justSignedUp === '1';
  const passwordReset = params.passwordReset === '1';

  const [email, setEmail] = useState(params.email ?? '');
  const [password, setPassword] = useState('');
  const [remember, setRemember] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    setError(null);
    setSubmitting(true);
    try {
      await signIn(email, password, remember);
      router.replace('/(app)/find');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Something went wrong.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Screen
        scroll
        contentStyle={{ paddingBottom: 40 }}
        edges={['top', 'left', 'right', 'bottom']}
      >
        <TopBar back title="Log in" />
        <Text variant="h2">Welcome back</Text>

        {justSignedUp && (
          <VerifyBanner icon="mail-outline" tone="info">
            <Text style={{ fontWeight: '600' }}>Almost there.</Text> Check your inbox to confirm your email
            {params.email ? ` (${params.email})` : ''}, then log in.
          </VerifyBanner>
        )}

        {passwordReset && (
          <VerifyBanner icon="checkmark">
            <Text style={{ fontWeight: '600' }}>Password updated.</Text> Log in with your new password.
          </VerifyBanner>
        )}

        <View style={{ gap: 10, marginTop: 8 }}>
          <Input
            label="Email"
            placeholder="you@email.com"
            iconChar="@"
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            autoCorrect={false}
            spellCheck={false}
            keyboardType="email-address"
            textContentType="username"
            autoComplete="email"
          />
          <Input
            label="Password"
            placeholder="••••••••"
            iconChar="•"
            value={password}
            onChangeText={setPassword}
            secureTextEntry
            textContentType="password"
            autoComplete="password"
          />
        </View>

        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 4 }}>
          <Pressable
            onPress={() => setRemember((v) => !v)}
            style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}
          >
            <Checkbox value={remember} onChange={setRemember} />
            <Text variant="body" tone="soft">
              Remember me
            </Text>
          </Pressable>
          <Pressable
            hitSlop={6}
            onPress={() =>
              router.push({ pathname: '/(auth)/forgot-password', params: { email: email.trim() } })
            }
          >
            <Text variant="body" tone="soft" style={{ textDecorationLine: 'underline' }}>
              Forgot?
            </Text>
          </Pressable>
        </View>

        {error && (
          <ErrorText>{error}</ErrorText>
        )}

        <View style={{ gap: 12, marginTop: 20 }}>
          <Button kind="primary" size="lg" full loading={submitting} onPress={submit}>
            Log in
          </Button>
          <SocialSignIn remember={remember} disabled={submitting} onError={setError} />
          <Text variant="caption" tone="soft" align="center">
            New to Flyeasy? By continuing with Google or Microsoft, you agree to the{' '}
            <Text
              variant="caption"
              weight="semibold"
              style={{ textDecorationLine: 'underline' }}
              onPress={() => router.push('/legal/terms')}
            >
              Terms
            </Text>{' '}
            &amp;{' '}
            <Text
              variant="caption"
              weight="semibold"
              style={{ textDecorationLine: 'underline' }}
              onPress={() => router.push('/legal/privacy')}
            >
              Privacy Policy
            </Text>
            .
          </Text>
          <Pressable onPress={() => router.replace('/(auth)/sign-up')} style={{ alignItems: 'center' }}>
            <Text variant="body" tone="soft">
              New here?{' '}
              <Text variant="body" weight="semibold" style={{ textDecorationLine: 'underline' }}>
                Create an account
              </Text>
            </Text>
          </Pressable>
        </View>
      </Screen>
    </KeyboardAvoidingView>
  );
}
