import React, { useState } from 'react';
import { motion } from 'framer-motion';
import {
  UserCheck,
  PlusCircle,
  ShieldCheck,
  ArrowRight,
  History,
  Lock,
  Mail,
  Eye,
  EyeOff,
  AlertCircle,
  Sparkles,
  KeyRound,
  CheckCircle2,
} from 'lucide-react';
import { DEMO_USER, useAuth } from '../context/AuthContext';
import { useEnergy } from '../context/EnergyContext';
import { GridwiseLogo } from '../components/ui/GridwiseLogo';
import { EnergyOrb3D, type OrbState } from '../components/three/EnergyOrb3D';
import { formatPKR, PAKISTAN_CITIES, type DiscoProvider } from '../engine/energyEngine';

export const LoginPage: React.FC = () => {
  const {
    users,
    loginAsUser,
    loginWithCredentials,
    registerAndLogin,
    requestPasswordReset,
    confirmPasswordReset,
  } = useAuth();
  const { setCity, setProvider } = useEnergy();

  const [mode, setMode] = useState<'login' | 'signup' | 'forgot'>('login');
  const [orbState, setOrbState] = useState<OrbState>('idle');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [showPass, setShowPass] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // Forgot / Reset Password Form
  const [forgotEmail, setForgotEmail] = useState('');
  const [resetStep, setResetStep] = useState<'request' | 'confirm'>('request');
  const [resetCode, setResetCode] = useState('');
  const [newResetPassword, setNewResetPassword] = useState('');
  const [devResetHint, setDevResetHint] = useState<string | null>(null);

  // Login Form
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');

  // Sign Up Form
  const [name, setName] = useState('');
  const [emailOrPhone, setEmailOrPhone] = useState('');
  const [password, setPassword] = useState('');
  const [refNo, setRefNo] = useState('');
  const [cityInput, setCityInput] = useState('Lahore');
  const [providerInput, setProviderInput] = useState<DiscoProvider>('LESCO');
  const [lastReading, setLastReading] = useState(12500);
  const [lastBill, setLastBill] = useState(4200);

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);
    setSubmitting(true);
    setOrbState('thinking');
    try {
      const res = await loginWithCredentials(loginEmail, loginPassword);
      if (!res.ok) {
        setOrbState('idle');
        setErrorMsg(res.error || 'Invalid credentials.');
        return;
      }
      const found = users.find(
        (u) =>
          (u.emailOrPhone || '').toLowerCase() === loginEmail.trim().toLowerCase() ||
          u.referenceNo.toLowerCase() === loginEmail.trim().toLowerCase()
      );
      if (found) {
        setCity(found.city);
        setProvider(found.provider);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleQuickDemo = () => {
    setOrbState('responding');
    setCity(DEMO_USER.city);
    setProvider(DEMO_USER.provider);
    loginAsUser(DEMO_USER.id);
  };

  const handleSignUp = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);
    setSubmitting(true);
    setOrbState('thinking');
    try {
      const res = await registerAndLogin({
        name,
        emailOrPhone,
        password,
        referenceNo: refNo,
        city: cityInput,
        provider: providerInput,
        lastMeterReading: lastReading,
        lastMonthBillPKR: lastBill,
      });
      if (!res.ok) {
        setOrbState('idle');
        setErrorMsg(res.error || 'Could not create account.');
        return;
      }
      setCity(cityInput);
      setProvider(providerInput);
    } finally {
      setSubmitting(false);
    }
  };

  const handleForgotRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);
    setDevResetHint(null);
    setSubmitting(true);
    setOrbState('thinking');
    try {
      const res = await requestPasswordReset(forgotEmail);
      if (!res.ok) {
        setOrbState('idle');
        setErrorMsg(res.error || 'Could not send reset code.');
        return;
      }
      setOrbState('responding');
      setSuccessMsg(res.message || 'Reset code generated.');
      if (res.devResetCode) {
        setDevResetHint(res.devResetCode);
      }
      setResetStep('confirm');
    } finally {
      setSubmitting(false);
    }
  };

  const handleResetConfirm = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);
    setSubmitting(true);
    setOrbState('thinking');
    try {
      const res = await confirmPasswordReset(forgotEmail, resetCode, newResetPassword);
      if (!res.ok) {
        setOrbState('idle');
        setErrorMsg(res.error || 'Could not reset password.');
        return;
      }
      setOrbState('responding');
      setSuccessMsg('Password updated successfully! You can now sign in.');
      setMode('login');
      setLoginEmail(forgotEmail);
      setLoginPassword('');
      setResetStep('request');
      setResetCode('');
      setNewResetPassword('');
      setDevResetHint(null);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#07080B] bg-mission-grid text-[#F5F5F7] flex items-center justify-center p-4 sm:p-6">
      <motion.div
        initial={{ opacity: 0, y: 18 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
        className="w-full max-w-5xl grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch"
      >
        {/* Left Interactive 3D Core & Brand Intro */}
        <div className="lg:col-span-5 glass-panel rounded-3xl p-6 sm:p-7 flex flex-col justify-between overflow-hidden relative">
          <div className="space-y-4 z-10">
            <div className="flex items-center justify-between">
              <GridwiseLogo size="md" />
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#11131A] border border-white/10 text-[10px] font-mono-num uppercase text-[#E2B96F]">
                <Sparkles className="w-3 h-3" />
                {orbState}
              </span>
            </div>

            {/* Live 3D Interactive Energy Orb reacting to typing & hover */}
            <div className="h-[210px] w-full my-1">
              <EnergyOrb3D state={orbState} />
            </div>

            <div className="space-y-2">
              <h1 className="text-2xl font-bold text-[#F5F5F7] leading-tight">
                Sign in to your <span className="text-[#E2B96F]">3D Energy</span> twin.
              </h1>
              <p className="text-xs text-[#D4D4D8] leading-relaxed">
                Your last month&apos;s bill, meter reading, and appliance history are saved per
                account—so every meter photo upload calculates your new bill automatically.
              </p>
            </div>
          </div>

          <div className="mt-6 pt-4 border-t border-white/10 space-y-2 text-xs text-[#9CA3AF] z-10">
            <div className="flex items-center gap-2 text-[#D4D4D8]">
              <ShieldCheck className="w-4 h-4 text-[#E2B96F] shrink-0" />
              Secure local account &amp; meter profile
            </div>
            <div className="flex items-center gap-2 text-[#D4D4D8]">
              <History className="w-4 h-4 text-[#E2B96F] shrink-0" />
              Auto-loads previous reading &amp; saves every bill
            </div>
          </div>
        </div>

        {/* Right Interactive Login / Sign Up Card */}
        <div className="lg:col-span-7 glass-panel rounded-3xl p-6 sm:p-8">
          <div className="relative inline-flex p-1 rounded-xl bg-[#11131A] border border-white/10 w-full mb-6">
            {(
              [
                ['login', 'Sign In'],
                ['signup', 'Sign Up'],
                ['forgot', 'Reset Password'],
              ] as const
            ).map(([tabKey, label]) => {
              const active = mode === tabKey;
              return (
                <button
                  key={tabKey}
                  type="button"
                  onClick={() => {
                    setMode(tabKey);
                    setErrorMsg(null);
                    setSuccessMsg(null);
                    setOrbState('idle');
                  }}
                  className={`relative flex-1 py-2.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer z-10 ${
                    active ? 'text-[#07080B]' : 'text-[#9CA3AF] hover:text-[#F5F5F7]'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="auth-tab-pill"
                      transition={{ type: 'spring', stiffness: 400, damping: 30 }}
                      className="absolute inset-0 rounded-lg bg-[#E2B96F] -z-10"
                    />
                  )}
                  {label}
                </button>
              );
            })}
          </div>

          {errorMsg && (
            <motion.div
              initial={{ opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              className="mb-4 p-3 rounded-xl bg-amber-500/10 border border-amber-400/35 text-xs text-amber-300 flex items-center gap-2"
            >
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{errorMsg}</span>
            </motion.div>
          )}

          {successMsg && (
            <motion.div
              initial={{ opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              className="mb-4 p-3 rounded-xl bg-emerald-500/10 border border-emerald-400/35 text-xs text-emerald-300 flex items-center gap-2"
            >
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{successMsg}</span>
            </motion.div>
          )}

          {mode === 'login' ? (
            <div className="space-y-5">
              <form onSubmit={handleLoginSubmit} className="space-y-4">
                <div>
                  <label className="block text-xs text-[#9CA3AF] mb-1">
                    Email, Phone, or Meter Reference No.
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-[#9CA3AF] absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      placeholder="ahmed@gridwise.pk"
                      value={loginEmail}
                      onFocus={() => setOrbState('listening')}
                      onBlur={() => setOrbState('idle')}
                      onChange={(e) => setLoginEmail(e.target.value)}
                      className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#07080B] border border-white/15 text-sm text-[#F5F5F7] outline-none focus:border-[#E2B96F] transition-colors"
                      required
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs text-[#9CA3AF] mb-1">Password</label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-[#9CA3AF] absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type={showPass ? 'text' : 'password'}
                      placeholder="••••••••"
                      value={loginPassword}
                      onFocus={() => setOrbState('listening')}
                      onBlur={() => setOrbState('idle')}
                      onChange={(e) => setLoginPassword(e.target.value)}
                      className="w-full pl-10 pr-10 py-2.5 rounded-xl bg-[#07080B] border border-white/15 text-sm text-[#F5F5F7] outline-none focus:border-[#E2B96F] transition-colors"
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowPass(!showPass)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-[#9CA3AF] hover:text-[#F5F5F7] cursor-pointer"
                    >
                      {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <div className="flex items-center justify-end">
                  <button
                    type="button"
                    onClick={() => {
                      setMode('forgot');
                      setForgotEmail(loginEmail);
                      setErrorMsg(null);
                      setSuccessMsg(null);
                    }}
                    className="text-xs text-[#E2B96F] hover:underline cursor-pointer"
                  >
                    Forgot Password?
                  </button>
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full py-3 rounded-xl text-sm btn-primary inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                >
                  {submitting ? 'Signing In...' : 'Sign In to Check Dashboard'}
                  <ArrowRight className="w-4 h-4" />
                </button>
              </form>

              {/* Single 1-Click Demo Account */}
              <div className="pt-4 border-t border-white/10 space-y-2.5">
                <div className="text-[11px] text-[#9CA3AF] uppercase tracking-wider">
                  1-Click Demo Account (Password:{' '}
                  <span className="font-mono-num text-[#D4D4D8]">demo123</span>)
                </div>
                <motion.button
                  type="button"
                  whileHover={{ y: -2, scale: 1.01 }}
                  whileTap={{ scale: 0.98 }}
                  onMouseEnter={() => setOrbState('responding')}
                  onMouseLeave={() => setOrbState('idle')}
                  onClick={handleQuickDemo}
                  className="w-full text-left p-3.5 rounded-xl bg-[#11131A] border border-white/10 hover:border-[#E2B96F]/55 transition-colors cursor-pointer"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <UserCheck className="w-3.5 h-3.5 text-[#E2B96F]" />
                      <span className="text-xs font-semibold text-[#F5F5F7]">{DEMO_USER.name}</span>
                    </div>
                    <span className="text-[10px] text-[#E2B96F]">{DEMO_USER.city}</span>
                  </div>
                  <div className="text-[10px] text-[#9CA3AF] font-mono-num mt-1.5">
                    {DEMO_USER.emailOrPhone} • Last: {formatPKR(DEMO_USER.lastMonthBillPKR)}
                  </div>
                </motion.button>
              </div>
            </div>
          ) : mode === 'forgot' ? (
            <div className="space-y-4">
              {resetStep === 'request' ? (
                <form onSubmit={handleForgotRequest} className="space-y-4">
                  <div>
                    <label className="block text-xs text-[#9CA3AF] mb-1">
                      Registered Email or Phone
                    </label>
                    <div className="relative">
                      <Mail className="w-4 h-4 text-[#9CA3AF] absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        placeholder="user@example.com"
                        value={forgotEmail}
                        onChange={(e) => setForgotEmail(e.target.value)}
                        className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#07080B] border border-white/15 text-sm text-[#F5F5F7] outline-none focus:border-[#E2B96F]"
                        required
                      />
                    </div>
                  </div>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full py-3 rounded-xl text-sm btn-primary inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                  >
                    <KeyRound className="w-4 h-4" />
                    {submitting ? 'Generating Code...' : 'Send 6-Digit Reset Code'}
                  </button>
                </form>
              ) : (
                <form onSubmit={handleResetConfirm} className="space-y-3.5">
                  {devResetHint && (
                    <div className="p-3 rounded-xl bg-[#E2B96F]/10 border border-[#E2B96F]/35 text-xs text-[#F3DCA8]">
                      Verification Code (Dev/Local):{' '}
                      <strong className="font-mono-num text-sm text-white">{devResetHint}</strong>
                    </div>
                  )}
                  <div>
                    <label className="block text-xs text-[#9CA3AF] mb-1">6-Digit Reset Code</label>
                    <input
                      type="text"
                      placeholder="123456"
                      value={resetCode}
                      onChange={(e) => setResetCode(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#07080B] border border-white/15 text-sm font-mono-num text-[#F5F5F7] outline-none focus:border-[#E2B96F]"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-[#9CA3AF] mb-1">
                      New Password (min 6 chars)
                    </label>
                    <input
                      type="password"
                      placeholder="••••••••"
                      minLength={6}
                      value={newResetPassword}
                      onChange={(e) => setNewResetPassword(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#07080B] border border-white/15 text-sm text-[#F5F5F7] outline-none focus:border-[#E2B96F]"
                      required
                    />
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setResetStep('request')}
                      className="px-4 py-2.5 rounded-xl bg-[#11131A] border border-white/15 text-xs text-[#D4D4D8] cursor-pointer"
                    >
                      Back
                    </button>
                    <button
                      type="submit"
                      disabled={submitting}
                      className="flex-1 py-2.5 rounded-xl text-sm btn-primary inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      {submitting ? 'Updating...' : 'Reset Password'}
                    </button>
                  </div>
                </form>
              )}
            </div>
          ) : (
            <form onSubmit={handleSignUp} className="space-y-3.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-[#9CA3AF] mb-1">Full Name</label>
                  <input
                    type="text"
                    placeholder="e.g. Usman Ali"
                    value={name}
                    onFocus={() => setOrbState('listening')}
                    onBlur={() => setOrbState('idle')}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full px-3.5 py-2 rounded-xl bg-[#07080B] border border-white/15 text-sm text-[#F5F5F7] outline-none focus:border-[#E2B96F]"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs text-[#9CA3AF] mb-1">Email or Phone</label>
                  <input
                    type="text"
                    placeholder="usman@example.com"
                    value={emailOrPhone}
                    onFocus={() => setOrbState('listening')}
                    onBlur={() => setOrbState('idle')}
                    onChange={(e) => setEmailOrPhone(e.target.value)}
                    className="w-full px-3.5 py-2 rounded-xl bg-[#07080B] border border-white/15 text-sm text-[#F5F5F7] outline-none focus:border-[#E2B96F]"
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-[#9CA3AF] mb-1">Password</label>
                  <input
                    type="password"
                    placeholder="Create password"
                    value={password}
                    onFocus={() => setOrbState('listening')}
                    onBlur={() => setOrbState('idle')}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full px-3.5 py-2 rounded-xl bg-[#07080B] border border-white/15 text-sm text-[#F5F5F7] outline-none focus:border-[#E2B96F]"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs text-[#9CA3AF] mb-1">Meter Reference No.</label>
                  <input
                    type="text"
                    placeholder="14-11234-0987654"
                    value={refNo}
                    onChange={(e) => setRefNo(e.target.value)}
                    className="w-full px-3.5 py-2 rounded-xl bg-[#07080B] border border-white/15 text-sm text-[#F5F5F7] outline-none focus:border-[#E2B96F]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-[#9CA3AF] mb-1">City</label>
                  <select
                    value={cityInput}
                    onChange={(e) => setCityInput(e.target.value)}
                    className="w-full px-3.5 py-2 rounded-xl bg-[#07080B] border border-white/15 text-sm text-[#F5F5F7] outline-none"
                  >
                    {Object.keys(PAKISTAN_CITIES).map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs text-[#9CA3AF] mb-1">DISCO Provider</label>
                  <select
                    value={providerInput}
                    onChange={(e) => setProviderInput(e.target.value as DiscoProvider)}
                    className="w-full px-3.5 py-2 rounded-xl bg-[#07080B] border border-white/15 text-sm text-[#F5F5F7] outline-none"
                  >
                    <option value="LESCO">LESCO</option>
                    <option value="K-Electric">K-Electric</option>
                    <option value="IESCO">IESCO</option>
                    <option value="MEPCO">MEPCO</option>
                    <option value="FESCO">FESCO</option>
                    <option value="GEPCO">GEPCO</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-[#9CA3AF] mb-1">
                    Last Month Meter Reading
                  </label>
                  <input
                    type="number"
                    value={lastReading}
                    onChange={(e) => setLastReading(Number(e.target.value))}
                    className="w-full px-3.5 py-2 rounded-xl bg-[#07080B] border border-white/15 text-sm font-mono-num text-[#F5F5F7] outline-none focus:border-[#E2B96F]"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[#9CA3AF] mb-1">
                    Last Month Bill (PKR)
                  </label>
                  <input
                    type="number"
                    value={lastBill}
                    onChange={(e) => setLastBill(Number(e.target.value))}
                    className="w-full px-3.5 py-2 rounded-xl bg-[#07080B] border border-white/15 text-sm font-mono-num text-[#F5F5F7] outline-none focus:border-[#E2B96F]"
                  />
                </div>
              </div>

              <button
                type="submit"
                className="w-full py-3 rounded-xl text-sm btn-primary inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <PlusCircle className="w-4 h-4" />
                Create Account &amp; Sign In
              </button>
            </form>
          )}
        </div>
      </motion.div>
    </div>
  );
};
