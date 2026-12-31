import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import type { Session, User } from "@supabase/supabase-js";
import { supabase, LIVE_ADMIN_EMAIL } from "./supabase";

export interface AdminProfile {
  id: string;
  email: string;
  displayName: string | null;
  isAdmin: boolean;
  blocked: boolean;
  createdAt: string;
}

interface AuthContextValue {
  user: User | null;
  appUser: AdminProfile | null;
  session: Session | null;
  isLoading: boolean;
  isSignedIn: boolean;
  isAdmin: boolean;
  isLiveAdmin: boolean;
  signIn: (email: string, password: string) => Promise<{ error: any }>;
  signOut: () => Promise<void>;
  resetPassword: (email: string) => Promise<{ error: any }>;
  updatePassword: (password: string) => Promise<{ error: any }>;
}

const AuthContext = createContext<AuthContextValue>({} as AuthContextValue);

export function useAuth() {
  return useContext(AuthContext);
}

const LIVE_ADMIN_ALLOWLIST = [LIVE_ADMIN_EMAIL.toLowerCase(), "dghaitiannud@gmail.com"];

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [appUser, setAppUser] = useState<AdminProfile | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const loadProfile = useCallback(async (authUser: User) => {
    try {
      const email = authUser.email || "";
      const { data, error } = await supabase
        .from("users")
        .select("id, email, display_name, is_admin, blocked, created_at")
        .eq("id", authUser.id)
        .single();

      if (error || !data) {
        setAppUser({
          id: authUser.id,
          email,
          displayName: authUser.user_metadata?.display_name || email.split("@")[0] || null,
          isAdmin: false,
          blocked: false,
          createdAt: authUser.created_at || new Date().toISOString(),
        });
        return;
      }

      if (data.blocked === true) {
        await supabase.auth.signOut().catch(() => undefined);
        setUser(null);
        setSession(null);
        setAppUser(null);
        return;
      }

      setAppUser({
        id: data.id,
        email: data.email || email,
        displayName: data.display_name || null,
        isAdmin: data.is_admin === true,
        blocked: false,
        createdAt: data.created_at || authUser.created_at || new Date().toISOString(),
      });
    } catch (err) {
      console.error("Failed to load admin profile:", err);
      setAppUser(null);
    }
  }, []);

  useEffect(() => {
    let active = true;
    const init = async () => {
      try {
        const { data } = await supabase.auth.getSession();
        if (!active) return;
        const s = data.session;
        setSession(s);
        setUser(s?.user ?? null);
        if (s?.user) {
          await loadProfile(s.user);
        }
      } catch (err) {
        console.error("Admin auth init failed:", err);
      } finally {
        if (active) setIsLoading(false);
      }
    };

    void init();

    const { data: listener } = supabase.auth.onAuthStateChange(async (_event, nextSession) => {
      if (!active) return;
      setSession(nextSession);
      setUser(nextSession?.user ?? null);
      if (nextSession?.user) {
        await loadProfile(nextSession.user);
      } else {
        setAppUser(null);
      }
      setIsLoading(false);
    });

    return () => {
      active = false;
      listener.subscription.unsubscribe();
    };
  }, [loadProfile]);

  const signIn = async (email: string, password: string) => {
    try {
      const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
      return { error };
    } catch (err) {
      return { error: err };
    }
  };

  const signOut = async () => {
    await supabase.auth.signOut().catch(() => undefined);
    setUser(null);
    setSession(null);
    setAppUser(null);
  };

  const resetPassword = async (email: string) => {
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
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

  const isSignedIn = Boolean(user && appUser && !appUser.blocked);
  const isAdmin = Boolean(isSignedIn && appUser?.isAdmin);
  const isLiveAdmin = Boolean(
    isSignedIn &&
      (isAdmin || LIVE_ADMIN_ALLOWLIST.includes((appUser?.email || "").toLowerCase()))
  );

  return (
    <AuthContext.Provider
      value={{
        user,
        appUser,
        session,
        isLoading,
        isSignedIn,
        isAdmin,
        isLiveAdmin,
        signIn,
        signOut,
        resetPassword,
        updatePassword,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
