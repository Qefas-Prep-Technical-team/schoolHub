/**
 * Shared "finish signing in" logic for login, 2FA and verification, mirroring
 * the web's use-auth-mutations: store the session, then show the role
 * transition screen, which greets the user and routes to the dashboard
 * (or to plan selection for admins without a plan).
 */
import { router } from 'expo-router';
import { setTokens, setUserRole } from './secure-store';
import { toAppRole, type AppRole } from '../theme/roleTheme';

export interface AuthPayload {
  accessToken?: string;
  refreshToken?: string;
  user?: any;
  userRole?: string;
  require2FA?: boolean;
  tempToken?: string;
}

/** Backend responses nest the payload as either `data` or `data.data`. */
export function readAuthPayload(body: any): AuthPayload {
  const inner = body?.data && typeof body.data === 'object' ? body.data : {};
  const pick = (k: string) => inner?.[k] ?? body?.[k] ?? inner?.data?.[k];
  return {
    accessToken: pick('accessToken') ?? pick('token'),
    refreshToken: pick('refreshToken'),
    user: pick('user'),
    userRole: pick('userRole') ?? pick('user')?.role,
    require2FA: Boolean(pick('require2FA')),
    tempToken: pick('tempToken'),
  };
}

export function displayName(user: any, email?: string): string {
  return user?.name || user?.fullName || (email ? email.split('@')[0] : '') || 'User';
}

export async function completeSignIn(options: {
  accessToken: string;
  refreshToken?: string;
  role: AppRole | string;
  name: string;
  /** Admin accounts without a plan are sent to plan selection, like the web. */
  needsPlan?: boolean;
}) {
  const role = toAppRole(options.role) ?? 'student';
  await setTokens(options.accessToken, options.refreshToken || '');
  await setUserRole(role);
  router.replace({
    pathname: '/(auth)/signing-in',
    params: { role, name: options.name, needsPlan: options.needsPlan ? '1' : '0' },
  });
}
