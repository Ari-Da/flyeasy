import { useCallback, useEffect } from 'react';
import { Redirect, Tabs, useFocusEffect } from 'expo-router';
import { AppState, View, type ColorValue } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '@/auth/AuthContext';
import { Avatar } from '@/components/ui/Avatar';
import { fetchChatThreads } from '@/lib/chat';
import { refreshNewRequests } from '@/lib/connections';
import { FEATURE_FLAGS } from '@/lib/featureFlags';
import { resetTabCounts, useTabCounts } from '@/lib/tabCounts';
import { useTheme } from '@/theme';

// INTERIM-POLLING: how often the tab badges refresh. Remove when Supabase
// Realtime lands (see README "Chat delivery — interim polling").
const BADGE_POLL_MS = 15000;

type IconName = keyof typeof Ionicons.glyphMap;

export default function AppTabsLayout() {
  const t = useTheme();
  const { session, loading } = useAuth();
  const { unreadMessages, newRequests } = useTabBadges(session?.id);

  if (loading) return null;
  if (!session) return <Redirect href="/" />;

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarStyle: {
          backgroundColor: t.colors.paper,
          borderTopColor: t.colors.rule,
          borderTopWidth: 1,
          height: 76,
          paddingTop: 8,
          paddingBottom: 16,
        },
        tabBarLabelStyle: {
          fontFamily: t.fontFamily.uiMedium,
          fontSize: 10,
          marginTop: 2,
        },
        tabBarActiveTintColor: t.colors.ink,
        tabBarInactiveTintColor: t.colors.inkMute,
        tabBarBadgeStyle: {
          // Not the accent: the focused tab's icon circle already has that color.
          backgroundColor: t.colors.ink,
          color: t.colors.paper,
          fontFamily: t.fontFamily.uiBold,
          fontSize: 10,
        },
      }}
    >
      <Tabs.Screen
        name="find"
        options={{
          title: 'Find',
          tabBarIcon: ({ focused, color }) => (
            <TabIcon name="search" focused={focused} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="flights"
        options={{
          title: 'Flights',
          tabBarIcon: ({ focused, color }) => (
            <TabIcon name="airplane" focused={focused} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="connections"
        options={{
          title: 'Connect',
          tabBarBadge: badge(newRequests),
          tabBarIcon: ({ focused, color }) => (
            <TabIcon name="people" focused={focused} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="chat"
        options={{
          title: 'Chat',
          tabBarBadge: badge(unreadMessages),
          tabBarIcon: ({ focused, color }) => (
            <TabIcon name="chatbubble" focused={focused} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="me"
        options={{
          title: 'Me',
          tabBarIcon: ({ focused, color }) => (
            <MeTabIcon focused={focused} color={color} />
          ),
        }}
      />
    </Tabs>
  );
}

/** Badge text for a count, or no badge at zero. */
function badge(count: number): string | undefined {
  if (count <= 0) return undefined;
  return count > 99 ? '99+' : String(count);
}

/**
 * Unread messages and new requests, refreshed while any tab is on screen. Coming
 * back from a chat refreshes at once, so a badge clears after reading. An open
 * chat covers the tabs and does its own polling, so this one stops there.
 */
function useTabBadges(userId: string | undefined) {
  useFocusEffect(
    useCallback(() => {
      if (!userId || FEATURE_FLAGS.useMockPeople) return;
      const refresh = () => {
        // A failed refresh keeps the last counts; the next one tries again.
        fetchChatThreads().catch(() => {});
        refreshNewRequests().catch(() => {});
      };
      let timer: ReturnType<typeof setInterval> | undefined;
      const start = () => {
        if (timer) return;
        refresh();
        timer = setInterval(refresh, BADGE_POLL_MS);
      };
      const stop = () => {
        clearInterval(timer);
        timer = undefined;
      };
      start();
      const sub = AppState.addEventListener('change', (s) => (s === 'active' ? start() : stop()));
      return () => {
        stop();
        sub.remove();
      };
    }, [userId]),
  );
  // Never show one account's counts to the next.
  useEffect(() => resetTabCounts, [userId]);
  return useTabCounts();
}

// The "Me" tab shows the user's profile photo when they have one, falling back
// to the person icon. A focused avatar gets an accent ring instead of the
// accent-filled circle, since you can't tint a photo.
function MeTabIcon({ focused, color }: { focused: boolean; color: ColorValue }) {
  const t = useTheme();
  const { session } = useAuth();
  const BOX = 32;

  if (!session?.avatarUrl) {
    return <TabIcon name="person" focused={focused} color={color} />;
  }

  const initials = `${session.firstName[0] ?? ''}${session.lastName[0] ?? ''}`.toUpperCase();
  return (
    <View
      style={{
        width: BOX,
        height: BOX,
        borderRadius: BOX / 2,
        alignItems: 'center',
        justifyContent: 'center',
        borderWidth: 2,
        borderColor: focused ? t.colors.accent : 'transparent',
      }}
    >
      <Avatar size={BOX - 6} initials={initials} uri={session.avatarUrl} />
    </View>
  );
}

function TabIcon({ name, focused, color }: { name: IconName; focused: boolean; color: ColorValue }) {
  const t = useTheme();
  const ICON_SIZE = 20;
  const PAD = 6;
  const BOX = ICON_SIZE + PAD * 2;
  return (
    <View
      style={{
        width: BOX,
        height: BOX,
        borderRadius: BOX / 2,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: focused ? t.colors.accent : 'transparent',
      }}
    >
      <Ionicons
        name={name}
        size={ICON_SIZE}
        color={focused ? t.colors.accentOn : color}
      />
    </View>
  );
}
