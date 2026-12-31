import { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { supabase } from './supabase';
import type { User, Session } from '@supabase/supabase-js';
import { clearAllOfflineVideos } from './offline-store';
import { sendDeviceHeartbeat, type ActiveDeviceInfo } from './device-session';

const API_BASE = 'https://api.haitiannud.com';
const BLOCKED_NOTICE_KEY = 'hn_blocked_notice';
const PENDING_REF_KEY = 'hn_pending_ref';
export const PENDING_FRIEND_INVITE_KEY = 'hn_pending_friend_invite';
const HEARTBEAT_INTERVAL_MS = 3 * 60 * 1000;

export function getPendingFriendInvite(): string | null {
  try {
    const params = new URLSearchParams(window.location.search);
    const fromUrl = params.get('friend_invite')?.trim();
    if (fromUrl) {
      localStorage.setItem(PENDING_FRIEND_INVITE_KEY, fromUrl);
      return fromUrl;
    }
    const stored = localStorage.getItem(PENDING_FRIEND_INVITE_KEY)?.trim();
    return stored || null;
  } catch {
    return null;
  }
}

export function clearPendingFriendInvite(): void {
  try {
    localStorage.removeItem(PENDING_FRIEND_INVITE_KEY);
  } catch {
    // ignore
  }
}

export interface BlockedNotice {
  reason: string | null;
}

export interface DeviceLimitState {
  limit: number;
  isVip: boolean;
  activeDevices: ActiveDeviceInfo[];
}

export interface AppUser {
  id: string;
  email: string;
  displayName: string | null;
  plan: 'free' | 'vip';
  isAdmin: boolean;
  blocked: boolean;
  blockedReason: string | null;
  vipDowngradedReason: string | null;
  vipDowngradedAt: string | null;
  ageConfirmed: boolean;
  freeDownloadsUsed: number;
  subscriptionEndsAt: string | null;
  createdAt: string;
  avatarUrl?: string;
}

interface AuthContextType {
  user: User | null;
  appUser: AppUser | null;
  session: Session | null;
  isLoading: boolean;
  isAdmin: boolean;
  isVip: boolean;
  hasOwnVip: boolean;
  hasSharedVip: boolean;
  sharedVipExpiresAt: string | null;
  sharedVipOwnerEmail: string | null;
  isSignedIn: boolean;
  blockedNotice: BlockedNotice | null;
  clearBlockedNotice: () => void;
  deviceLimitState: DeviceLimitState | null;
  takeoverDevice: () => Promise<boolean>;
  dismissDeviceLimit: () => void;
  signIn: (email: string, password: string) => Promise<{ error: any }>;
  signUp: (email: string, password: string, displayName?: string) => Promise<{ error: any; data: any }>;
  signOut: () => Promise<void>;
  refreshUser: () => Promise<void>;
  resetPassword: (email: string) => Promise<{ error: any }>;
  updatePassword: (password: string) => Promise<{ error: any }>;
}

export function isActiveVipUser(appUser: AppUser | null | undefined): boolean {
  if (!appUser || appUser.blocked) return false;
  if (appUser.isAdmin) return true;
  if (appUser.plan !== 'vip') return false;
  if (!appUser.subscriptionEndsAt) return true;
  return new Date(appUser.subscriptionEndsAt).getTime() > Date.now();
}

function readStoredBlockedNotice(): BlockedNotice | null {
  try {
    const raw = sessionStorage.getItem(BLOCKED_NOTICE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object') {
      return { reason: typeof parsed.reason === 'string' && parsed.reason.trim() ? parsed.reason.trim() : null };
    }
  } catch {
    // ignore storage errors
  }
  return null;
}

function writeStoredBlockedNotice(notice: BlockedNotice | null): void {
  try {
    if (!notice) {
      sessionStorage.removeItem(BLOCKED_NOTICE_KEY);
    } else {
      sessionStorage.setItem(BLOCKED_NOTICE_KEY, JSON.stringify(notice));
    }
  } catch {
    // ignore storage errors
  }
}

function captureReferralFromUrl(): void {
  try {
    const params = new URLSearchParams(window.location.search);
    const ref = params.get('ref')?.trim();
    if (ref && /^[0-9a-f-]{36}$/i.test(ref)) {
      localStorage.setItem(PENDING_REF_KEY, ref);
    }
    const friendInvite = params.get('friend_invite')?.trim();
    if (friendInvite) {
      localStorage.setItem(PENDING_FRIEND_INVITE_KEY, friendInvite);
    }
  } catch {
    // ignore
  }
}

async function claimPendingReferral(userId: string, accessToken: string): Promise<void> {
  try {
    const pendingRef = localStorage.getItem(PENDING_REF_KEY)?.trim();
    if (!pendingRef || pendingRef === userId) {
      if (pendingRef === userId) localStorage.removeItem(PENDING_REF_KEY);
      return;
    }

    const res = await fetch(`${API_BASE}/api/referrals/claim`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        Authorization: `Bearer ${accessToken}`,
      },
      body: JSON.stringify({ referrerUserId: pendingRef }),
    });
    if (res.ok || res.status === 400 || res.status === 404) {
      localStorage.removeItem(PENDING_REF_KEY);
    }
  } catch {
    // retry on next session load
  }
}

async function fetchBlockedReasonByEmail(email: string): Promise<string | null> {
  try {
    const res = await fetch(`${API_BASE}/api/auth/blocked-notice`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({ email: email.trim().toLowerCase() }),
    });
    const payload = await res.json().catch(() => null);
    if (res.ok && payload?.blocked && typeof payload.reason === 'string' && payload.reason.trim()) {
      return payload.reason.trim();
    }
  } catch {
    // ignore network failure and fall back to generic block message
  }
  return null;
}

const AuthContext = createContext<AuthContextType>({} as AuthContextType);

export function useAuth() {
  return useContext(AuthContext);
}

function mapUser(data: any, emailOverride?: string): AppUser {
  const email = data.email || emailOverride || '';
  return {
    id: data.id,
    email,
    displayName: data.display_name || null,
    plan: data.plan || 'free',
    isAdmin: data.is_admin === true,
    blocked: data.blocked === true,
    blockedReason: typeof data.blocked_reason === 'string' ? data.blocked_reason : null,
    vipDowngradedReason: typeof data.vip_downgraded_reason === 'string' ? data.vip_downgraded_reason : null,
    vipDowngradedAt: typeof data.vip_downgraded_at === 'string' ? data.vip_downgraded_at : null,
    ageConfirmed: data.age_confirmed === true,
    freeDownloadsUsed: data.free_downloads_used || 0,
    subscriptionEndsAt: data.subscription_ends_at || null,
    createdAt: data.created_at || new Date().toISOString(),
  };
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [appUser, setAppUser] = useState<AppUser | null>(null);
  const [hasSharedVip, setHasSharedVip] = useState(false);
  const [sharedVipExpiresAt, setSharedVipExpiresAt] = useState<string | null>(null);
  const [sharedVipOwnerEmail, setSharedVipOwnerEmail] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [blockedNotice, setBlockedNoticeState] = useState<BlockedNotice | null>(() => readStoredBlockedNotice());
  const [deviceLimitState, setDeviceLimitState] = useState<DeviceLimitState | null>(null);

  const setBlockedNotice = useCallback((notice: BlockedNotice | null) => {
    setBlockedNoticeState(notice);
    writeStoredBlockedNotice(notice);
  }, []);

  const clearBlockedNotice = useCallback(() => {
    setBlockedNotice(null);
  }, [setBlockedNotice]);

  useEffect(() => {
    captureReferralFromUrl();
  }, []);

  const resolveSharedVipSeat = useCallback(async (accessToken?: string | null): Promise<boolean> => {
    if (!accessToken) {
      setHasSharedVip(false);
      setSharedVipExpiresAt(null);
      setSharedVipOwnerEmail(null);
      return false;
    }
    try {
      const res = await fetch(`${API_BASE}/api/vip/friend-profile`, {
        headers: {
          Accept: 'application/json',
          Authorization: `Bearer ${accessToken}`,
        },
      });
      const data = await res.json().catch(() => null);
      if (res.ok && data?.ok && data.vipStatus?.hasSharedVip === true) {
        setHasSharedVip(true);
        setSharedVipExpiresAt(data.vipStatus.sharedExpiresAt ?? null);
        setSharedVipOwnerEmail(data.vipStatus.sharedByEmail ?? null);
        return true;
      }
    } catch {
      // ignore transient errors
    }
    setHasSharedVip(false);
    setSharedVipExpiresAt(null);
    setSharedVipOwnerEmail(null);
    return false;
  }, []);

  const fetchAppUser = useCallback(async (authUser: User, accessToken?: string | null) => {
    try {
      const email = authUser.email || '';
      const { data, error } = await supabase
        .from('users')
        .select('*')
        .eq('id', authUser.id)
        .single();

      let mapped: AppUser;
      if (error || !data) {
        console.error('User profile row is missing; verify handle_new_user():', error);
        const displayName = authUser.user_metadata?.display_name
          || authUser.user_metadata?.name
          || email.split('@')[0]
          || null;
        mapped = {
          id: authUser.id,
          email,
          displayName,
          plan: 'free',
          isAdmin: false,
          blocked: false,
          blockedReason: null,
          vipDowngradedReason: null,
          vipDowngradedAt: null,
          ageConfirmed: false,
          freeDownloadsUsed: 0,
          subscriptionEndsAt: null,
          createdAt: authUser.created_at || new Date().toISOString(),
        };
      } else {
        if (data.blocked === true) {
          const reason = typeof data.blocked_reason === 'string' && data.blocked_reason.trim()
            ? data.blocked_reason.trim()
            : null;
          setBlockedNotice({ reason });
          void clearAllOfflineVideos();
          await supabase.auth.signOut().catch(() => undefined);
          setUser(null);
          setSession(null);
          setAppUser(null);
          setHasSharedVip(false);
          setDeviceLimitState(null);
          return;
        }

        const now = new Date().toISOString();
        if (data.plan === 'vip' && data.subscription_ends_at && data.subscription_ends_at <= now) {
          mapped = mapUser({ ...data, plan: 'free' }, email);
        } else {
          mapped = mapUser(data, email);
        }
      }

      setAppUser(mapped);

      const ownActive = isActiveVipUser(mapped);
      const sharedActive = ownActive ? false : await resolveSharedVipSeat(accessToken);

      // Automatically purge IndexedDB offline videos whenever VIP access is inactive (expired/downgraded/free).
      if (!ownActive && !sharedActive) {
        void clearAllOfflineVideos();
      }

      if (accessToken) {
        void claimPendingReferral(authUser.id, accessToken);
      }
    } catch (err) {
      console.error('Failed to fetch app user:', err);
    }
  }, [setBlockedNotice, resolveSharedVipSeat]);

  useEffect(() => {
    const init = async () => {
      try {
        const { data: { session: s } } = await supabase.auth.getSession();
        setSession(s);
        setUser(s?.user ?? null);
        if (s?.user) {
          await fetchAppUser(s.user, s.access_token);
        }
      } catch (err) {
        console.error('Failed to initialize auth:', err);
      } finally {
        setIsLoading(false);
      }
    };
    init();

    const { data: listener } = supabase.auth.onAuthStateChange(async (_event, s) => {
      setSession(s);
      setUser(s?.user ?? null);
      if (s?.user) {
        await fetchAppUser(s.user, s.access_token);
      } else {
        setAppUser(null);
        setHasSharedVip(false);
        setSharedVipExpiresAt(null);
        setSharedVipOwnerEmail(null);
        setDeviceLimitState(null);
      }
      setIsLoading(false);
    });

    return () => {
      listener.subscription.unsubscribe();
    };
  }, [fetchAppUser]);

  // Controlled multi-device session heartbeat (Free: 1 device, VIP: 5 devices).
  useEffect(() => {
    const token = session?.access_token;
    if (!token || !user || appUser?.blocked) return;

    let cancelled = false;
    const runHeartbeat = async () => {
      const result = await sendDeviceHeartbeat(token);
      if (cancelled) return;
      if (result.status === 'revoked') {
        await supabase.auth.signOut().catch(() => undefined);
        setUser(null);
        setSession(null);
        setAppUser(null);
        setDeviceLimitState(null);
        return;
      }
      if (result.status === 'limit_reached') {
        setDeviceLimitState({
          limit: result.limit ?? 1,
          isVip: result.isVip === true,
          activeDevices: result.activeDevices ?? [],
        });
      } else if (result.status === 'ok') {
        setDeviceLimitState(null);
      }
    };

    void runHeartbeat();
    const timer = window.setInterval(() => {
      void runHeartbeat();
    }, HEARTBEAT_INTERVAL_MS);

    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [session?.access_token, user, appUser?.blocked]);

  const takeoverDevice = useCallback(async (): Promise<boolean> => {
    const token = session?.access_token;
    if (!token) return false;
    const result = await sendDeviceHeartbeat(token, { forceTakeover: true });
    if (result.status === 'ok') {
      setDeviceLimitState(null);
      return true;
    }
    return false;
  }, [session?.access_token]);

  const dismissDeviceLimit = useCallback(() => {
    setDeviceLimitState(null);
  }, []);

  const signIn = async (email: string, password: string) => {
    clearBlockedNotice();
    try {
      const { data, error } = await supabase.auth.signInWithPassword({ email, password });

      if (error) {
        const isBanned =
          (error as any)?.code === 'user_banned' ||
          /banned/i.test(error.message || '');

        if (isBanned) {
          const reason = await fetchBlockedReasonByEmail(email);
          setBlockedNotice({ reason });
          return {
            error: {
              code: 'ACCOUNT_BLOCKED',
              reason,
              message: 'ACCOUNT_BLOCKED',
            },
          };
        }

        return { error };
      }

      if (data?.user) {
        const { data: profile } = await supabase
          .from('users')
          .select('blocked, blocked_reason')
          .eq('id', data.user.id)
          .maybeSingle();

        if (profile?.blocked === true) {
          const reason =
            typeof (profile as any).blocked_reason === 'string' && (profile as any).blocked_reason.trim()
              ? (profile as any).blocked_reason.trim()
              : null;
          setBlockedNotice({ reason });
          await supabase.auth.signOut().catch(() => undefined);
          setUser(null);
          setSession(null);
          setAppUser(null);
          return {
            error: {
              code: 'ACCOUNT_BLOCKED',
              reason,
              message: 'ACCOUNT_BLOCKED',
            },
          };
        }
      }

      return { error: null };
    } catch (err) {
      return { error: err };
    }
  };

  const signUp = async (email: string, password: string, displayName?: string) => {
    try {
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: {
            display_name: displayName || email.split('@')[0],
          },
        },
      });
      return { data, error };
    } catch (err) {
      return { data: null, error: err };
    }
  };

  const signOut = async () => {
    try {
      await supabase.auth.signOut();
      setUser(null);
      setAppUser(null);
      setSession(null);
      setHasSharedVip(false);
      setSharedVipExpiresAt(null);
      setSharedVipOwnerEmail(null);
      setDeviceLimitState(null);
    } catch (err) {
      console.error('Failed to sign out:', err);
    }
  };

  const refreshUser = async () => {
    if (user) {
      await fetchAppUser(user, session?.access_token);
    }
  };

  const resetPassword = async (email: string) => {
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: `${window.location.origin}/reset-password`,
      });
      return { error };
    } catch (err) {
      return { error: err };
    }
  };

  const updatePassword = async (password: string) => {
    try {
      const { error } = await supabase.auth.updateUser({ password });
      return { error };
    } catch (err) {
      return { error: err };
    }
  };

  const isAdmin = appUser?.isAdmin ?? false;
  const hasOwnVip = isActiveVipUser(appUser);
  const isVip = hasOwnVip || (appUser?.blocked !== true && hasSharedVip);
  const isSignedIn = !!user && appUser?.blocked !== true;

  return (
    <AuthContext.Provider value={{
      user,
      appUser,
      session,
      isLoading,
      isAdmin,
      isVip,
      hasOwnVip,
      hasSharedVip,
      sharedVipExpiresAt,
      sharedVipOwnerEmail,
      isSignedIn,
      blockedNotice,
      clearBlockedNotice,
      deviceLimitState,
      takeoverDevice,
      dismissDeviceLimit,
      signIn,
      signUp,
      signOut,
      refreshUser,
      resetPassword,
      updatePassword,
    }}>
      {children}
    </AuthContext.Provider>
  );
}
