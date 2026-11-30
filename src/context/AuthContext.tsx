import React, { createContext, useContext, useEffect, useState } from 'react';
import { type DiscoProvider } from '../engine/energyEngine';
import { supabase, isSupabaseConfigured } from '../lib/supabase';

export interface BillHistoryEntry {
  id: string;
  date: string;
  prevReading: number;
  currReading: number;
  units: number;
  billPKR: number;
  provider: DiscoProvider;
  source: 'Vision AI' | 'OCR Photo' | 'Manual' | 'Demo Scan';
}

export interface UserProfile {
  id: string;
  name: string;
  emailOrPhone: string;
  passwordHash?: string;
  referenceNo: string;
  city: string;
  provider: DiscoProvider;
  lastMonthUnits: number;
  lastMonthBillPKR: number;
  lastMeterReading: number;
  history: BillHistoryEntry[];
  isDemo?: boolean;
}

interface AuthResult {
  ok: boolean;
  error?: string;
}

interface ForgotResult extends AuthResult {
  message?: string;
  devResetCode?: string;
}

interface AuthContextValue {
  users: UserProfile[];
  currentUser: UserProfile;
  isAuthenticated: boolean;
  loginModalOpen: boolean;
  setLoginModalOpen: (open: boolean) => void;
  loginAsUser: (userId: string) => void;
  loginWithCredentials: (emailOrPhone: string, password: string) => Promise<AuthResult>;
  registerAndLogin: (data: {
    name: string;
    emailOrPhone: string;
    password: string;
    referenceNo: string;
    city: string;
    provider: DiscoProvider;
    lastMeterReading: number;
    lastMonthBillPKR: number;
  }) => Promise<AuthResult>;
  requestPasswordReset: (emailOrPhone: string) => Promise<ForgotResult>;
  confirmPasswordReset: (
    emailOrPhone: string,
    code: string,
    newPassword: string
  ) => Promise<AuthResult>;
  changePassword: (currentPassword: string, newPassword: string) => Promise<AuthResult>;
  deleteAccount: (userId: string) => Promise<AuthResult>;
  logout: () => void;
  recordMeterBill: (entry: Omit<BillHistoryEntry, 'id'>) => void;
}

const STORAGE_KEY = 'gridwise_real_users_v2';
const ACTIVE_USER_KEY = 'gridwise_active_user_v2';
const SESSION_KEY = 'gridwise_session_active_v2';
const RESET_STORE_KEY = 'gridwise_reset_codes_v2';

// Single 1-click Demo Account for quick evaluation
export const DEMO_USER: UserProfile = {
  id: 'demo-ahmed',
  name: 'Ahmed Khan (Demo)',
  emailOrPhone: 'ahmed@gridwise.pk',
  referenceNo: '14-11234-0987654',
  city: 'Lahore',
  provider: 'LESCO',
  lastMonthUnits: 192,
  lastMonthBillPKR: 4480,
  lastMeterReading: 14210,
  isDemo: true,
  history: [
    {
      id: 'h-1',
      date: '2026-10-28',
      prevReading: 14018,
      currReading: 14210,
      units: 192,
      billPKR: 4480,
      provider: 'LESCO',
      source: 'OCR Photo',
    },
  ],
};

async function sha256Hex(text: string): Promise<string> {
  const bytes = new TextEncoder().encode(text);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

async function hashLocalPassword(password: string, salt?: string): Promise<string> {
  const s = salt || crypto.randomUUID().replace(/-/g, '').slice(0, 16);
  const h = await sha256Hex(`${s}:${password}`);
  return `${s}:${h}`;
}

async function verifyLocalPassword(password: string, stored?: string): Promise<boolean> {
  if (!stored || !stored.includes(':')) return false;
  const [salt, expected] = stored.split(':');
  const actual = await sha256Hex(`${salt}:${password}`);
  return actual === expected;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [registeredUsers, setRegisteredUsers] = useState<UserProfile[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed.filter((u) => !u.isDemo);
      }
    } catch {
      // ignore storage errors
    }
    return [];
  });

  const users = [DEMO_USER, ...registeredUsers];

  const [activeId, setActiveId] = useState<string>(() => {
    try {
      return localStorage.getItem(ACTIVE_USER_KEY) || DEMO_USER.id;
    } catch {
      return DEMO_USER.id;
    }
  });

  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(() => {
    try {
      return localStorage.getItem(SESSION_KEY) === 'true';
    } catch {
      return false;
    }
  });
  const [loginModalOpen, setLoginModalOpen] = useState<boolean>(false);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(registeredUsers));
    } catch {
      // ignore
    }
  }, [registeredUsers]);

  useEffect(() => {
    try {
      localStorage.setItem(ACTIVE_USER_KEY, activeId);
    } catch {
      // ignore
    }
  }, [activeId]);

  const currentUser = users.find((u) => u.id === activeId) || DEMO_USER;

  const persistSession = (userId: string) => {
    setActiveId(userId);
    setIsAuthenticated(true);
    setLoginModalOpen(false);
    try {
      localStorage.setItem(SESSION_KEY, 'true');
      localStorage.setItem(ACTIVE_USER_KEY, userId);
    } catch {
      // ignore
    }
  };

  const upsertRegisteredUser = (user: UserProfile) => {
    setRegisteredUsers((prev) => [user, ...prev.filter((u) => u.id !== user.id)]);
  };

  const loginAsUser = (userId: string) => {
    persistSession(userId);
  };

  const loginWithCredentials = async (
    emailOrPhone: string,
    password: string
  ): Promise<AuthResult> => {
    const key = emailOrPhone.trim().toLowerCase();
    if (!key || !password) {
      return { ok: false, error: 'Email/phone and password are required.' };
    }

    // 1. Single Demo Account check
    if (
      key === DEMO_USER.emailOrPhone.toLowerCase() ||
      key === DEMO_USER.referenceNo.toLowerCase()
    ) {
      if (password !== 'demo123') {
        return { ok: false, error: 'Incorrect password for demo account (use demo123).' };
      }
      persistSession(DEMO_USER.id);
      return { ok: true };
    }

    // 2. Supabase Auth (when configured)
    if (isSupabaseConfigured && supabase && key.includes('@')) {
      const { data, error } = await supabase.auth.signInWithPassword({
        email: emailOrPhone.trim(),
        password,
      });
      if (!error && data.user) {
        const existing = registeredUsers.find(
          (u) => u.emailOrPhone.toLowerCase() === key
        );
        const profile: UserProfile = existing || {
          id: data.user.id,
          name: data.user.user_metadata?.name || emailOrPhone.split('@')[0],
          emailOrPhone: emailOrPhone.trim(),
          referenceNo: data.user.user_metadata?.referenceNo || 'SUPA-001',
          city: data.user.user_metadata?.city || 'Lahore',
          provider: data.user.user_metadata?.provider || 'LESCO',
          lastMonthUnits: 0,
          lastMonthBillPKR: 0,
          lastMeterReading: 12000,
          history: [],
          isDemo: false,
        };
        upsertRegisteredUser(profile);
        persistSession(profile.id);
        return { ok: true };
      }
      if (error) {
        return { ok: false, error: error.message };
      }
    }

    // 3. Backend /api/auth/login (scrypt hashed)
    try {
      const resp = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ emailOrPhone: emailOrPhone.trim(), password }),
      });
      if (resp.ok) {
        const json = await resp.json();
        if (json?.user) {
          upsertRegisteredUser(json.user);
          persistSession(json.user.id);
          return { ok: true };
        }
      } else if (resp.status === 401 || resp.status === 400) {
        const err = await resp.json().catch(() => ({}));
        // Also check local hashed store in case user was created offline
        const localMatch = registeredUsers.find(
          (u) =>
            u.emailOrPhone.toLowerCase() === key ||
            u.referenceNo.toLowerCase() === key
        );
        if (localMatch && (await verifyLocalPassword(password, localMatch.passwordHash))) {
          persistSession(localMatch.id);
          return { ok: true };
        }
        return { ok: false, error: err?.error || 'Invalid email/phone or password.' };
      }
    } catch {
      // Backend offline — fall through to local WebCrypto verification
    }

    // 4. Local WebCrypto verification fallback
    const matched = registeredUsers.find(
      (u) =>
        u.emailOrPhone.toLowerCase() === key ||
        u.referenceNo.toLowerCase() === key
    );
    if (!matched) {
      return { ok: false, error: 'Account not found. Please Sign Up to create a real account.' };
    }
    const valid = await verifyLocalPassword(password, matched.passwordHash);
    if (!valid) {
      return { ok: false, error: 'Incorrect password. Use Forgot Password if needed.' };
    }
    persistSession(matched.id);
    return { ok: true };
  };

  const registerAndLogin = async (data: {
    name: string;
    emailOrPhone: string;
    password: string;
    referenceNo: string;
    city: string;
    provider: DiscoProvider;
    lastMeterReading: number;
    lastMonthBillPKR: number;
  }): Promise<AuthResult> => {
    const key = data.emailOrPhone.trim().toLowerCase();
    if (!key || data.password.trim().length < 6) {
      return {
        ok: false,
        error: 'Valid email/phone and a password of at least 6 characters are required.',
      };
    }
    if (key === DEMO_USER.emailOrPhone.toLowerCase()) {
      return { ok: false, error: 'This email is reserved for the demo account.' };
    }
    if (registeredUsers.some((u) => u.emailOrPhone.toLowerCase() === key)) {
      return { ok: false, error: 'An account with this email/phone already exists.' };
    }

    // 1. Supabase SignUp if configured
    if (isSupabaseConfigured && supabase && key.includes('@')) {
      const { data: supaData, error } = await supabase.auth.signUp({
        email: data.emailOrPhone.trim(),
        password: data.password,
        options: {
          data: {
            name: data.name.trim() || 'Home User',
            city: data.city,
            provider: data.provider,
            referenceNo: data.referenceNo.trim() || 'REF-0001',
          },
        },
      });
      if (error) {
        return { ok: false, error: error.message };
      }
      if (supaData.user) {
        const newUser: UserProfile = {
          id: supaData.user.id,
          name: data.name.trim() || 'Home User',
          emailOrPhone: data.emailOrPhone.trim(),
          referenceNo: data.referenceNo.trim() || 'REF-0001',
          city: data.city,
          provider: data.provider,
          lastMonthUnits: 0,
          lastMonthBillPKR: data.lastMonthBillPKR,
          lastMeterReading: data.lastMeterReading,
          history: [],
          isDemo: false,
        };
        await supabase.from('users').upsert({
          id: newUser.id,
          name: newUser.name,
          email_or_phone: newUser.emailOrPhone,
          reference_no: newUser.referenceNo,
          city: newUser.city,
          provider: newUser.provider,
          last_month_bill_pkr: newUser.lastMonthBillPKR,
          last_meter_reading: newUser.lastMeterReading,
        });
        upsertRegisteredUser(newUser);
        persistSession(newUser.id);
        return { ok: true };
      }
    }

    // 2. Backend /api/auth/register
    try {
      const resp = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });
      if (resp.ok) {
        const json = await resp.json();
        if (json?.user) {
          const passwordHash = await hashLocalPassword(data.password);
          upsertRegisteredUser({ ...json.user, passwordHash, isDemo: false });
          persistSession(json.user.id);
          return { ok: true };
        }
      } else if (resp.status === 400 || resp.status === 409) {
        const err = await resp.json().catch(() => ({}));
        return { ok: false, error: err?.error || 'Could not register account.' };
      }
    } catch {
      // Backend offline — fall back to local WebCrypto hashed registration
    }

    const passwordHash = await hashLocalPassword(data.password);
    const localUser: UserProfile = {
      id: `u-${Date.now()}`,
      name: data.name.trim() || 'Home User',
      emailOrPhone: data.emailOrPhone.trim(),
      passwordHash,
      referenceNo: data.referenceNo.trim() || 'REF-0001',
      city: data.city,
      provider: data.provider,
      lastMonthUnits: 0,
      lastMonthBillPKR: data.lastMonthBillPKR,
      lastMeterReading: data.lastMeterReading,
      history: [],
      isDemo: false,
    };
    upsertRegisteredUser(localUser);
    persistSession(localUser.id);
    return { ok: true };
  };

  const requestPasswordReset = async (emailOrPhone: string): Promise<ForgotResult> => {
    const key = emailOrPhone.trim().toLowerCase();
    if (!key) {
      return { ok: false, error: 'Please enter your registered email or phone.' };
    }
    if (key === DEMO_USER.emailOrPhone.toLowerCase()) {
      return { ok: false, error: 'Demo account password is fixed as demo123.' };
    }

    // 1. Supabase reset email
    if (isSupabaseConfigured && supabase && key.includes('@')) {
      const { error } = await supabase.auth.resetPasswordForEmail(emailOrPhone.trim(), {
        redirectTo: window.location.origin,
      });
      if (error) return { ok: false, error: error.message };
      return { ok: true, message: 'Password reset link sent to your email.' };
    }

    // 2. Backend /api/auth/forgot-password
    try {
      const resp = await fetch('/api/auth/forgot-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ emailOrPhone: emailOrPhone.trim() }),
      });
      const json = await resp.json().catch(() => ({}));
      if (resp.ok) {
        return {
          ok: true,
          message: json.message || '6-digit reset code generated.',
          devResetCode: json.devResetCode,
        };
      }
      if (resp.status === 404) {
        // Also check local users before failing
        if (!registeredUsers.some((u) => u.emailOrPhone.toLowerCase() === key)) {
          return { ok: false, error: json.error || 'Account not found.' };
        }
      }
    } catch {
      // Fall through to local reset code
    }

    // 3. Local WebCrypto reset code fallback
    const localUser = registeredUsers.find((u) => u.emailOrPhone.toLowerCase() === key);
    if (!localUser) {
      return { ok: false, error: 'No registered account found for that email/phone.' };
    }
    const code = String(Math.floor(100000 + Math.random() * 900000));
    try {
      const store = JSON.parse(localStorage.getItem(RESET_STORE_KEY) || '{}');
      store[key] = { code, expiresAt: Date.now() + 15 * 60 * 1000 };
      localStorage.setItem(RESET_STORE_KEY, JSON.stringify(store));
    } catch {
      // ignore
    }
    return {
      ok: true,
      message: '6-digit reset code generated (valid 15 mins).',
      devResetCode: code,
    };
  };

  const confirmPasswordReset = async (
    emailOrPhone: string,
    code: string,
    newPassword: string
  ): Promise<AuthResult> => {
    const key = emailOrPhone.trim().toLowerCase();
    if (!key || !code.trim() || newPassword.trim().length < 6) {
      return {
        ok: false,
        error: 'Email/phone, 6-digit code, and new password (min 6 chars) are required.',
      };
    }

    try {
      const resp = await fetch('/api/auth/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          emailOrPhone: emailOrPhone.trim(),
          code: code.trim(),
          newPassword,
        }),
      });
      if (resp.ok) {
        const newHash = await hashLocalPassword(newPassword);
        setRegisteredUsers((prev) =>
          prev.map((u) =>
            u.emailOrPhone.toLowerCase() === key ? { ...u, passwordHash: newHash } : u
          )
        );
        return { ok: true };
      }
      if (resp.status === 400 || resp.status === 404) {
        const err = await resp.json().catch(() => ({}));
        return { ok: false, error: err?.error || 'Invalid or expired reset code.' };
      }
    } catch {
      // Fall through to local reset verification
    }

    try {
      const store = JSON.parse(localStorage.getItem(RESET_STORE_KEY) || '{}');
      const record = store[key];
      if (!record || record.code !== code.trim()) {
        return { ok: false, error: 'Invalid reset code.' };
      }
      if (Date.now() > record.expiresAt) {
        return { ok: false, error: 'Reset code expired. Request a new code.' };
      }
      const newHash = await hashLocalPassword(newPassword);
      setRegisteredUsers((prev) =>
        prev.map((u) =>
          u.emailOrPhone.toLowerCase() === key ? { ...u, passwordHash: newHash } : u
        )
      );
      delete store[key];
      localStorage.setItem(RESET_STORE_KEY, JSON.stringify(store));
      return { ok: true };
    } catch {
      return { ok: false, error: 'Could not reset password.' };
    }
  };

  const changePassword = async (
    currentPassword: string,
    newPassword: string
  ): Promise<AuthResult> => {
    if (currentUser.isDemo) {
      return { ok: false, error: 'Cannot change password on the Demo account.' };
    }
    if (newPassword.trim().length < 6) {
      return { ok: false, error: 'New password must be at least 6 characters.' };
    }

    if (isSupabaseConfigured && supabase) {
      const { error } = await supabase.auth.updateUser({ password: newPassword });
      if (!error) return { ok: true };
    }

    try {
      const resp = await fetch('/api/auth/change-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: currentUser.id, currentPassword, newPassword }),
      });
      if (resp.ok) {
        const newHash = await hashLocalPassword(newPassword);
        setRegisteredUsers((prev) =>
          prev.map((u) => (u.id === currentUser.id ? { ...u, passwordHash: newHash } : u))
        );
        return { ok: true };
      }
      if (resp.status === 401) {
        return { ok: false, error: 'Current password is incorrect.' };
      }
    } catch {
      // Local fallback
    }

    const valid = await verifyLocalPassword(currentPassword, currentUser.passwordHash);
    if (!valid) return { ok: false, error: 'Current password is incorrect.' };
    const newHash = await hashLocalPassword(newPassword);
    setRegisteredUsers((prev) =>
      prev.map((u) => (u.id === currentUser.id ? { ...u, passwordHash: newHash } : u))
    );
    return { ok: true };
  };

  const deleteAccount = async (userId: string): Promise<AuthResult> => {
    if (userId === DEMO_USER.id) {
      return { ok: false, error: 'Demo account cannot be deleted.' };
    }
    try {
      await fetch(`/api/auth/account/${encodeURIComponent(userId)}`, { method: 'DELETE' });
    } catch {
      // ignore offline
    }
    setRegisteredUsers((prev) => prev.filter((u) => u.id !== userId));
    if (activeId === userId) {
      setActiveId(DEMO_USER.id);
      setIsAuthenticated(false);
    }
    return { ok: true };
  };

  const logout = () => {
    setIsAuthenticated(false);
    setLoginModalOpen(false);
    if (supabase) {
      void supabase.auth.signOut();
    }
    try {
      localStorage.removeItem(SESSION_KEY);
    } catch {
      // ignore
    }
  };

  const recordMeterBill = (entry: Omit<BillHistoryEntry, 'id'>) => {
    if (!currentUser.isDemo) {
      setRegisteredUsers((prev) =>
        prev.map((u) => {
          if (u.id !== currentUser.id) return u;
          const newEntry: BillHistoryEntry = {
            ...entry,
            id: `bill-${Date.now()}`,
          };
          return {
            ...u,
            lastMonthUnits: entry.units,
            lastMonthBillPKR: entry.billPKR,
            lastMeterReading: entry.currReading,
            history: [newEntry, ...u.history].slice(0, 12),
          };
        })
      );

      void fetch('/api/auth/record-bill', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: currentUser.id, entry }),
      }).catch(() => {});
    }

    if (isSupabaseConfigured && supabase) {
      void supabase.auth.getUser().then(({ data }) => {
        if (data.user) {
          void supabase!.from('readings').insert({
            user_id: data.user.id,
            reading_date: entry.date,
            prev_reading: entry.prevReading,
            curr_reading: entry.currReading,
            source: entry.source,
          });
          void supabase!.from('bills').insert({
            user_id: data.user.id,
            billing_date: entry.date,
            provider: entry.provider,
            units: entry.units,
            bill_pkr: entry.billPKR,
            source: entry.source,
          });
        }
      });
    }
  };

  return (
    <AuthContext.Provider
      value={{
        users,
        currentUser,
        isAuthenticated,
        loginModalOpen,
        setLoginModalOpen,
        loginAsUser,
        loginWithCredentials,
        registerAndLogin,
        requestPasswordReset,
        confirmPasswordReset,
        changePassword,
        deleteAccount,
        logout,
        recordMeterBill,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
