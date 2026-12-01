/**
 * Google / Facebook sign-in for mobile, mirroring the web's SocialAuthRow.
 *
 * The app gets a provider-issued token (Google ID token / Facebook access
 * token) via expo-auth-session and sends it to the backend, which verifies it
 * with the provider (see backend social-token.middleware.ts).
 *
 * A button is shown when the platform settings enable that provider for this
 * role (same rules as the web). It works once its client ID is configured in
 * the app env; until then, tapping it explains that it isn't set up yet:
 *      EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID / _IOS_CLIENT_ID / _WEB_CLIENT_ID
 *      EXPO_PUBLIC_FACEBOOK_APP_ID
 */
import React, { useEffect, useState } from 'react';
import { View, Text, TouchableOpacity, ActivityIndicator, Platform } from 'react-native';
import * as WebBrowser from 'expo-web-browser';
import * as Google from 'expo-auth-session/providers/google';
import * as Facebook from 'expo-auth-session/providers/facebook';
import FontAwesome from '@expo/vector-icons/FontAwesome';
import Constants, { ExecutionEnvironment } from 'expo-constants';
import { useQuery } from '@tanstack/react-query';
import { useColorScheme } from 'nativewind';
import { apiClient } from '@/lib/api/client';
import { completeSignIn, displayName, readAuthPayload } from '@/lib/auth/session';
import { toAppRole, type AppRole } from '@/lib/theme/roleTheme';
import { requestDeviceLocationPermission } from '@/lib/utils/deviceLocation';
import { showErrorToast, showInfoToast } from '@/lib/utils/toast';

WebBrowser.maybeCompleteAuthSession();

const GOOGLE_IDS = {
  androidClientId: process.env.EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID,
  iosClientId: process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID,
  webClientId: process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID,
};
const FACEBOOK_APP_ID = process.env.EXPO_PUBLIC_FACEBOOK_APP_ID;

const googleConfigured = Boolean(
  Platform.OS === 'ios' ? GOOGLE_IDS.iosClientId : Platform.OS === 'android' ? GOOGLE_IDS.androidClientId : GOOGLE_IDS.webClientId,
);
const facebookConfigured = Boolean(FACEBOOK_APP_ID);

/**
 * Google and Facebook reject sign-in from Expo Go (its exp:// redirect isn't
 * registered to our OAuth clients → "Access blocked"). It only works in a
 * development or store build of this app.
 */
const isExpoGo = Constants.executionEnvironment === ExecutionEnvironment.StoreClient;

export interface WrongPortalInfo {
  message: string;
  detectedRole: string;
}

interface SocialAuthRowProps {
  role: AppRole;
  mode?: 'signin' | 'signup';
  onWrongPortal?: (info: WrongPortalInfo) => void;
}

type Provider = 'google' | 'facebook';

function useProviderSettings(role: AppRole) {
  const { data: settings } = useQuery({
    queryKey: ['public-platform-settings'],
    queryFn: async () => {
      const { data } = await apiClient.get('/platform/settings/public');
      return (data?.data ?? data ?? null) as Record<string, any> | null;
    },
    staleTime: 10 * 60 * 1000,
    retry: 1,
  });

  // Same rules as the web: global switch, then per-role feature flag
  const googleGlobal = settings ? String(settings.google_auth_enabled) !== 'false' : true;
  const facebookGlobal = settings ? String(settings.facebook_auth_enabled) !== 'false' : true;
  const googleFeature = settings?.google_login_feature as Record<string, boolean> | undefined;
  const facebookFeature = settings?.facebook_login_feature as Record<string, boolean> | undefined;

  return {
    google: googleGlobal && (googleFeature ? googleFeature[role] !== false : true),
    facebook: facebookGlobal && (facebookFeature ? facebookFeature[role] !== false : true),
  };
}

export function SocialAuthRow({ role, mode = 'signin', onWrongPortal }: SocialAuthRowProps) {
  const enabled = useProviderSettings(role);
  const [busy, setBusy] = useState<Provider | null>(null);
  const { colorScheme } = useColorScheme();
  const isDark = colorScheme === 'dark';

  const showGoogle = enabled.google;
  const showFacebook = enabled.facebook;
  if (!showGoogle && !showFacebook) return null;

  const signInWith = async (provider: Provider, token: string) => {
    setBusy(provider);
    try {
      await requestDeviceLocationPermission();
      const res =
        provider === 'google'
          ? await apiClient.post('/auth/google', { googleIdToken: token, userRole: role.toUpperCase() })
          : await apiClient.post('/auth/facebook', { facebookAccessToken: token, userRole: role.toUpperCase() });

      const payload = readAuthPayload(res.data);
      if (!payload.accessToken) throw new Error('No access token returned.');
      const actualRole = payload.userRole || role;
      await completeSignIn({
        accessToken: payload.accessToken,
        refreshToken: payload.refreshToken,
        role: actualRole,
        name: displayName(payload.user),
        needsPlan: toAppRole(actualRole) === 'admin' && !payload.user?.plan,
      });
    } catch (error: any) {
      const data = error?.response?.data || {};
      const message = data.message || error?.message || 'Sign-in failed. Please try again.';
      if (data.code === 'WRONG_PORTAL' && onWrongPortal) {
        onWrongPortal({ message, detectedRole: data.detectedRole || '' });
      }
      showErrorToast({ title: provider === 'google' ? 'Google sign-in failed' : 'Facebook sign-in failed', message });
    } finally {
      setBusy(null);
    }
  };

  const buttonStyle = {
    flex: 1,
    height: 52,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: isDark ? '#1e293b' : '#e2e8f0',
    backgroundColor: isDark ? '#0f172a' : '#ffffff',
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    gap: 10,
  };
  const labelStyle = { fontFamily: 'LexendBold', fontSize: 14, color: isDark ? '#ffffff' : '#0f172a' };

  return (
    <View style={{ gap: 16 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <View style={{ flex: 1, height: 1, backgroundColor: isDark ? '#1e293b' : '#e2e8f0' }} />
        <Text style={{ fontFamily: 'Lexend', fontSize: 12, color: isDark ? '#64748b' : '#94a3b8' }}>{mode === 'signup' ? 'or sign up with' : 'or sign in with'}</Text>
        <View style={{ flex: 1, height: 1, backgroundColor: isDark ? '#1e293b' : '#e2e8f0' }} />
      </View>
      <View style={{ flexDirection: 'row', gap: 12 }}>
        {showGoogle &&
          (googleConfigured && !isExpoGo ? (
            <GoogleButton busy={busy} onToken={(t) => signInWith('google', t)} style={buttonStyle} labelStyle={labelStyle} />
          ) : (
            <UnconfiguredButton provider="google" style={buttonStyle} labelStyle={labelStyle} />
          ))}
        {showFacebook &&
          (facebookConfigured && !isExpoGo ? (
            <FacebookButton busy={busy} onToken={(t) => signInWith('facebook', t)} style={buttonStyle} labelStyle={labelStyle} />
          ) : (
            <UnconfiguredButton provider="facebook" style={buttonStyle} labelStyle={labelStyle} />
          ))}
      </View>
    </View>
  );
}

// Provider hooks throw when their client ID is missing, so each lives in its
// own component that is only rendered when configured.

interface ButtonProps {
  busy: Provider | null;
  onToken: (token: string) => void;
  style: object;
  labelStyle: object;
}

function GoogleButton({ busy, onToken, style, labelStyle }: ButtonProps) {
  const [request, response, promptAsync] = Google.useIdTokenAuthRequest(GOOGLE_IDS);

  useEffect(() => {
    if (response?.type === 'success') {
      const idToken = response.params?.id_token || response.authentication?.idToken;
      if (idToken) onToken(idToken);
      else showErrorToast({ title: 'Google sign-in failed', message: 'Google did not return an ID token.' });
    } else if (response?.type === 'error') {
      showErrorToast({ title: 'Google sign-in failed', message: response.error?.message });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [response]);

  return (
    <TouchableOpacity
      onPress={() => promptAsync()}
      disabled={!request || busy !== null}
      activeOpacity={0.85}
      style={[style, { opacity: !request || (busy && busy !== 'google') ? 0.6 : 1 }]}
      accessibilityLabel="Sign in with Google"
    >
      {busy === 'google' ? <ActivityIndicator size="small" color="#ea4335" /> : <FontAwesome name="google" size={18} color="#ea4335" />}
      <Text style={labelStyle}>Google</Text>
    </TouchableOpacity>
  );
}

function FacebookButton({ busy, onToken, style, labelStyle }: ButtonProps) {
  const [request, response, promptAsync] = Facebook.useAuthRequest({ clientId: FACEBOOK_APP_ID! });

  useEffect(() => {
    if (response?.type === 'success') {
      const token = response.authentication?.accessToken || response.params?.access_token;
      if (token) onToken(token);
      else showErrorToast({ title: 'Facebook sign-in failed', message: 'Facebook did not return an access token.' });
    } else if (response?.type === 'error') {
      showErrorToast({ title: 'Facebook sign-in failed', message: response.error?.message });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [response]);

  return (
    <TouchableOpacity
      onPress={() => promptAsync()}
      disabled={!request || busy !== null}
      activeOpacity={0.85}
      style={[style, { opacity: !request || (busy && busy !== 'facebook') ? 0.6 : 1 }]}
      accessibilityLabel="Sign in with Facebook"
    >
      {busy === 'facebook' ? <ActivityIndicator size="small" color="#1877f2" /> : <FontAwesome name="facebook" size={18} color="#1877f2" />}
      <Text style={labelStyle}>Facebook</Text>
    </TouchableOpacity>
  );
}

/** Shown inside Expo Go, or until the provider's client ID is added to the app env. */
function UnconfiguredButton({ provider, style, labelStyle }: { provider: Provider; style: object; labelStyle: object }) {
  const isGoogle = provider === 'google';
  return (
    <TouchableOpacity
      onPress={() =>
        showInfoToast(
          isExpoGo
            ? {
                title: `${isGoogle ? 'Google' : 'Facebook'} sign-in needs the app build`,
                message: "It doesn't work inside Expo Go. Use the QefasHub development build, or sign in with email.",
                duration: 6000,
              }
            : {
                title: `${isGoogle ? 'Google' : 'Facebook'} sign-in is not available yet`,
                message: 'Please sign in with your email and password for now.',
              },
        )
      }
      activeOpacity={0.85}
      style={style}
      accessibilityLabel={`Sign in with ${isGoogle ? 'Google' : 'Facebook'}`}
    >
      <FontAwesome name={isGoogle ? 'google' : 'facebook'} size={18} color={isGoogle ? '#ea4335' : '#1877f2'} />
      <Text style={labelStyle}>{isGoogle ? 'Google' : 'Facebook'}</Text>
    </TouchableOpacity>
  );
}
