import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, UserCheck, PlusCircle, Receipt, Trash2, KeyRound, AlertCircle, CheckCircle2 } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useEnergy } from '../../context/EnergyContext';
import { formatPKR, PAKISTAN_CITIES, type DiscoProvider } from '../../engine/energyEngine';

export const LoginModal: React.FC = () => {
  const {
    users,
    currentUser,
    loginModalOpen,
    setLoginModalOpen,
    loginAsUser,
    registerAndLogin,
    changePassword,
    deleteAccount,
  } = useAuth();
  const { setCity, setProvider } = useEnergy();

  const [tab, setTab] = useState<'existing' | 'new' | 'security'>('existing');
  const [name, setName] = useState('');
  const [emailOrPhone, setEmailOrPhone] = useState('');
  const [password, setPassword] = useState('');
  const [refNo, setRefNo] = useState('');
  const [newCity, setNewCity] = useState('Lahore');
  const [newProvider, setNewProvider] = useState<DiscoProvider>('LESCO');
  const [lastReading, setLastReading] = useState(12500);
  const [lastBill, setLastBill] = useState(4200);

  // Change password state
  const [currPass, setCurrPass] = useState('');
  const [nextPass, setNextPass] = useState('');
  const [msg, setMsg] = useState<{ type: 'error' | 'ok'; text: string } | null>(null);

  const handleSelectUser = (userId: string) => {
    const u = users.find((x) => x.id === userId);
    if (u) {
      setCity(u.city);
      setProvider(u.provider);
    }
    loginAsUser(userId);
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg(null);
    const res = await registerAndLogin({
      name,
      emailOrPhone,
      password,
      referenceNo: refNo,
      city: newCity,
      provider: newProvider,
      lastMeterReading: lastReading,
      lastMonthBillPKR: lastBill,
    });
    if (!res.ok) {
      setMsg({ type: 'error', text: res.error || 'Could not create account.' });
      return;
    }
    setCity(newCity);
    setProvider(newProvider);
    setName('');
    setEmailOrPhone('');
    setPassword('');
    setRefNo('');
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg(null);
    const res = await changePassword(currPass, nextPass);
    if (!res.ok) {
      setMsg({ type: 'error', text: res.error || 'Failed to update password.' });
      return;
    }
    setCurrPass('');
    setNextPass('');
    setMsg({ type: 'ok', text: 'Password updated successfully!' });
  };

  return (
    <AnimatePresence>
      {loginModalOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/75 backdrop-blur-md p-4"
        >
          <motion.div
            initial={{ scale: 0.95, y: 12 }}
            animate={{ scale: 1, y: 0 }}
            exit={{ scale: 0.95, y: 12 }}
            className="w-full max-w-lg glass-panel rounded-2xl p-6 border border-white/15 max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="text-lg font-bold text-[#F5F5F7]">Account & Security</h2>
                <p className="text-xs text-[#9CA3AF]">
                  Switch account, register a real profile, or update your password
                </p>
              </div>
              <button
                onClick={() => setLoginModalOpen(false)}
                className="p-1.5 rounded-lg bg-[#11131A] border border-white/10 text-[#9CA3AF] hover:text-[#F5F5F7] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="inline-flex p-1 rounded-xl bg-[#11131A] border border-white/10 mb-5 w-full">
              <button
                onClick={() => {
                  setTab('existing');
                  setMsg(null);
                }}
                className={`flex-1 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                  tab === 'existing' ? 'bg-[#E2B96F] text-[#07080B]' : 'text-[#9CA3AF]'
                }`}
              >
                Accounts ({users.length})
              </button>
              <button
                onClick={() => {
                  setTab('new');
                  setMsg(null);
                }}
                className={`flex-1 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                  tab === 'new' ? 'bg-[#E2B96F] text-[#07080B]' : 'text-[#9CA3AF]'
                }`}
              >
                + Register
              </button>
              <button
                onClick={() => {
                  setTab('security');
                  setMsg(null);
                }}
                className={`flex-1 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                  tab === 'security' ? 'bg-[#E2B96F] text-[#07080B]' : 'text-[#9CA3AF]'
                }`}
              >
                Password
              </button>
            </div>

            {msg && (
              <div
                className={`mb-4 p-3 rounded-xl border text-xs flex items-center gap-2 ${
                  msg.type === 'error'
                    ? 'bg-amber-500/10 border-amber-400/35 text-amber-300'
                    : 'bg-emerald-500/10 border-emerald-400/35 text-emerald-300'
                }`}
              >
                {msg.type === 'error' ? (
                  <AlertCircle className="w-4 h-4 shrink-0" />
                ) : (
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                )}
                <span>{msg.text}</span>
              </div>
            )}

            {tab === 'existing' ? (
              <div className="space-y-3">
                {users.map((u) => {
                  const isActive = u.id === currentUser.id;
                  return (
                    <div
                      key={u.id}
                      className={`w-full text-left p-4 rounded-xl border transition-all ${
                        isActive
                          ? 'bg-[#E2B96F]/10 border-[#E2B96F]/50'
                          : 'bg-[#11131A] border-white/10 hover:border-[#E2B96F]/35'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => handleSelectUser(u.id)}
                          className="flex items-center gap-2.5 text-left cursor-pointer flex-1"
                        >
                          <UserCheck className="w-4 h-4 text-[#E2B96F] shrink-0" />
                          <span className="font-semibold text-sm text-[#F5F5F7]">{u.name}</span>
                          {u.isDemo && (
                            <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#E2B96F]/20 text-[#E2B96F]">
                              Demo
                            </span>
                          )}
                        </button>
                        <div className="flex items-center gap-2">
                          <span className="text-[11px] font-mono-num text-[#9CA3AF]">
                            {u.city} • {u.provider}
                          </span>
                          {!u.isDemo && (
                            <button
                              type="button"
                              onClick={() => void deleteAccount(u.id)}
                              title="Delete Account"
                              className="p-1 rounded text-[#9CA3AF] hover:text-rose-400 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>

                      <div className="grid grid-cols-3 gap-2 mt-3 pt-2.5 border-t border-white/10 text-xs">
                        <div>
                          <div className="text-[10px] text-[#9CA3AF]">Last Month Bill</div>
                          <div className="font-mono-num font-semibold text-[#F5F5F7]">
                            {formatPKR(u.lastMonthBillPKR)}
                          </div>
                        </div>
                        <div>
                          <div className="text-[10px] text-[#9CA3AF]">Last Reading</div>
                          <div className="font-mono-num font-semibold text-[#F5F5F7]">
                            {u.lastMeterReading} kWh
                          </div>
                        </div>
                        <div>
                          <div className="text-[10px] text-[#9CA3AF]">Saved Bills</div>
                          <div className="font-mono-num font-semibold text-[#E2B96F]">
                            {u.history.length}
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : tab === 'new' ? (
              <form onSubmit={handleCreate} className="space-y-3.5">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs text-[#9CA3AF] mb-1">Full Name</label>
                    <input
                      type="text"
                      placeholder="e.g. Bilal Ahmed"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-[#07080B] border border-white/15 text-sm text-[#F5F5F7] outline-none focus:border-[#E2B96F]"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-[#9CA3AF] mb-1">Email or Phone</label>
                    <input
                      type="text"
                      placeholder="bilal@gmail.com"
                      value={emailOrPhone}
                      onChange={(e) => setEmailOrPhone(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-[#07080B] border border-white/15 text-sm text-[#F5F5F7] outline-none focus:border-[#E2B96F]"
                      required
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs text-[#9CA3AF] mb-1">Password (min 6)</label>
                    <input
                      type="password"
                      placeholder="••••••"
                      minLength={6}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-[#07080B] border border-white/15 text-sm text-[#F5F5F7] outline-none focus:border-[#E2B96F]"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-[#9CA3AF] mb-1">Meter Ref No.</label>
                    <input
                      type="text"
                      placeholder="14-11234-..."
                      value={refNo}
                      onChange={(e) => setRefNo(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-[#07080B] border border-white/15 text-sm text-[#F5F5F7] outline-none focus:border-[#E2B96F]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs text-[#9CA3AF] mb-1">City</label>
                    <select
                      value={newCity}
                      onChange={(e) => setNewCity(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-[#07080B] border border-white/15 text-sm text-[#F5F5F7] outline-none"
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
                      value={newProvider}
                      onChange={(e) => setNewProvider(e.target.value as DiscoProvider)}
                      className="w-full px-3 py-2 rounded-xl bg-[#07080B] border border-white/15 text-sm text-[#F5F5F7] outline-none"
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
                      Last Meter Reading (kWh)
                    </label>
                    <input
                      type="number"
                      value={lastReading}
                      onChange={(e) => setLastReading(Number(e.target.value))}
                      className="w-full px-3 py-2 rounded-xl bg-[#07080B] border border-white/15 text-sm font-mono-num text-[#F5F5F7] outline-none"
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
                      className="w-full px-3 py-2 rounded-xl bg-[#07080B] border border-white/15 text-sm font-mono-num text-[#F5F5F7] outline-none"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  className="w-full py-2.5 rounded-xl text-xs btn-primary inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  <PlusCircle className="w-4 h-4" />
                  Create Real Account & Sign In
                </button>
              </form>
            ) : (
              <form onSubmit={handleChangePassword} className="space-y-3.5">
                {currentUser.isDemo ? (
                  <div className="p-3.5 rounded-xl bg-[#11131A] border border-white/10 text-xs text-[#9CA3AF]">
                    You are currently using the 1-click Demo account. Register or sign in with a real account to change your password.
                  </div>
                ) : (
                  <>
                    <div>
                      <label className="block text-xs text-[#9CA3AF] mb-1">Current Password</label>
                      <input
                        type="password"
                        value={currPass}
                        onChange={(e) => setCurrPass(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl bg-[#07080B] border border-white/15 text-sm text-[#F5F5F7] outline-none focus:border-[#E2B96F]"
                        required
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-[#9CA3AF] mb-1">New Password (min 6)</label>
                      <input
                        type="password"
                        minLength={6}
                        value={nextPass}
                        onChange={(e) => setNextPass(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl bg-[#07080B] border border-white/15 text-sm text-[#F5F5F7] outline-none focus:border-[#E2B96F]"
                        required
                      />
                    </div>
                    <button
                      type="submit"
                      className="w-full py-2.5 rounded-xl text-xs btn-primary inline-flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <KeyRound className="w-4 h-4" />
                      Update Password
                    </button>
                  </>
                )}
              </form>
            )}

            {/* Current User Recent History Preview */}
            {currentUser.history.length > 0 && (
              <div className="mt-5 pt-4 border-t border-white/10">
                <div className="text-xs font-semibold text-[#D4D4D8] flex items-center gap-1.5 mb-2">
                  <Receipt className="w-3.5 h-3.5 text-[#E2B96F]" />
                  {currentUser.name}&apos;s Recent Bill History
                </div>
                <div className="space-y-1.5 max-h-32 overflow-y-auto">
                  {currentUser.history.slice(0, 3).map((item) => (
                    <div
                      key={item.id}
                      className="flex items-center justify-between text-xs px-3 py-1.5 rounded-lg bg-[#07080B] border border-white/5"
                    >
                      <span className="text-[#9CA3AF] font-mono-num">{item.date}</span>
                      <span className="text-[#D4D4D8] font-mono-num">{item.units} units</span>
                      <span className="font-mono-num font-semibold text-[#F5F5F7]">
                        {formatPKR(item.billPKR)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
