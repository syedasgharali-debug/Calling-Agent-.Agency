import React, { useState } from 'react';
import { Shield, Lock, ArrowRight, UserCheck, Sparkles, CheckCircle2, Phone, Key, Globe } from 'lucide-react';

interface LoginViewProps {
  onLoginSuccess?: (user: { email: string; role: 'admin' | 'customer'; name: string }) => void;
  onLogin?: (email: string, role: any, fallbackUser?: any) => Promise<void> | void;
  theme?: 'dark' | 'light';
  onNavigateHome?: () => void;
}

export const LoginView: React.FC<LoginViewProps> = ({ onLoginSuccess, onLogin, theme = 'dark', onNavigateHome }) => {
  const [email, setEmail] = useState('admin@callingagent.agency');
  const [password, setPassword] = useState('••••••••••••');
  const [role, setRole] = useState<'admin' | 'customer'>('admin');
  const [name, setName] = useState('Syed Asghar Kazmi');
  const [isAuthenticating, setIsAuthenticating] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!email) return;
    setIsAuthenticating(true);
    setTimeout(() => {
      setIsAuthenticating(false);
      const userObj = {
        email,
        role,
        name: name || (role === 'admin' ? 'Syed Asghar Kazmi' : 'Customer Account')
      };
      if (onLogin) {
        onLogin(email, role, userObj);
      } else if (onLoginSuccess) {
        onLoginSuccess(userObj);
      }
    }, 600);
  };

  const handleQuickLogin = (quickRole: 'admin' | 'customer') => {
    setIsAuthenticating(true);
    setTimeout(() => {
      setIsAuthenticating(false);
      if (quickRole === 'admin') {
        onLoginSuccess({
          email: 'admin@callingagent.agency',
          role: 'admin',
          name: 'Syed Asghar Kazmi'
        });
      } else {
        onLoginSuccess({
          email: 'customer@callingagent.agency',
          role: 'customer',
          name: 'Agency Client'
        });
      }
    }, 500);
  };

  return (
    <div className={`min-h-screen flex flex-col justify-center items-center p-6 relative overflow-hidden transition-colors duration-500 font-sans ${
      theme === 'dark' ? 'bg-[#000000] text-slate-100' : 'bg-slate-50 text-slate-900'
    }`}>
      {/* Background glow effects */}
      <div className="absolute top-1/4 left-1/4 w-[30rem] h-[30rem] bg-indigo-600/10 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute bottom-1/4 right-1/4 w-[30rem] h-[30rem] bg-purple-600/10 rounded-full blur-3xl pointer-events-none" />

      {/* Header Branding */}
      <div className="mb-8 text-center space-y-3 relative z-10">
        <div 
          onClick={onNavigateHome}
          className="inline-flex items-center space-x-3 cursor-pointer group mb-2"
        >
          <div className="w-10 h-10 rounded-2xl bg-slate-950 border border-white/10 flex items-center justify-center text-indigo-400 shadow-xl group-hover:scale-105 transition-transform">
            <Phone className="w-5 h-5" />
          </div>
          <span className={`text-2xl font-black tracking-tighter ${theme === 'dark' ? 'text-white' : 'text-slate-900'}`}>
            Calling<span className="text-indigo-500">Agent</span>.agency
          </span>
        </div>

        <h1 className={`text-3xl sm:text-4xl font-black tracking-tight ${theme === 'dark' ? 'text-white' : 'text-slate-900'}`}>
          Sign In to CallingAgent Portal
        </h1>
        <p className={`text-sm max-w-md mx-auto font-medium ${theme === 'dark' ? 'text-slate-400' : 'text-slate-600'}`}>
          Manage 24/7 autonomous AI voice agents, live campaign dispatchers, SIP trunks, and call analytics.
        </p>
      </div>

      {/* Card */}
      <div className={`w-full max-w-lg border rounded-[2.5rem] p-8 sm:p-10 relative z-10 backdrop-blur-xl shadow-2xl transition-colors ${
        theme === 'dark' ? 'bg-slate-950/80 border-white/10' : 'bg-white border-slate-200'
      }`}>
        {/* Status Badge */}
        <div className={`mb-6 p-3 rounded-2xl border flex items-center justify-between text-xs font-mono font-bold ${
          theme === 'dark' ? 'bg-emerald-950/30 border-emerald-500/20 text-emerald-400' : 'bg-emerald-50 border-emerald-200 text-emerald-700'
        }`}>
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4" />
            <span>TELECOM ENGINE • 24/7 LIVE GRID</span>
          </div>
          <span className="opacity-75">140MS LATENCY</span>
        </div>

        {isAuthenticating && (
          <div className="mb-6 p-4 rounded-2xl bg-indigo-500/10 border border-indigo-500/30 text-indigo-400 text-xs flex items-center gap-3 animate-pulse">
            <div className="w-4 h-4 border-2 border-indigo-400 border-t-transparent rounded-full animate-spin" />
            <span>Authenticating credentials... Pointing SIP Trunk session...</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-5">
          <div>
            <label className={`block text-xs font-bold uppercase tracking-wider mb-2 font-mono ${
              theme === 'dark' ? 'text-slate-300' : 'text-slate-700'
            }`}>
              Account Holder Name
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Syed Asghar Kazmi"
              className={`w-full px-4 py-3 rounded-xl border text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-colors ${
                theme === 'dark' 
                  ? 'bg-slate-900 border-white/10 text-white placeholder-slate-500' 
                  : 'bg-slate-50 border-slate-200 text-slate-900 placeholder-slate-400'
              }`}
            />
          </div>

          <div>
            <label className={`block text-xs font-bold uppercase tracking-wider mb-2 font-mono ${
              theme === 'dark' ? 'text-slate-300' : 'text-slate-700'
            }`}>
              Business Email Address
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="admin@callingagent.agency"
              className={`w-full px-4 py-3 rounded-xl border text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-colors ${
                theme === 'dark' 
                  ? 'bg-slate-900 border-white/10 text-white placeholder-slate-500' 
                  : 'bg-slate-50 border-slate-200 text-slate-900 placeholder-slate-400'
              }`}
            />
          </div>

          <div>
            <label className={`block text-xs font-bold uppercase tracking-wider mb-2 font-mono ${
              theme === 'dark' ? 'text-slate-300' : 'text-slate-700'
            }`}>
              Password
            </label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className={`w-full px-4 py-3 rounded-xl border text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-colors ${
                theme === 'dark' 
                  ? 'bg-slate-900 border-white/10 text-white' 
                  : 'bg-slate-50 border-slate-200 text-slate-900'
              }`}
            />
          </div>

          <div>
            <label className={`block text-xs font-bold uppercase tracking-wider mb-2 font-mono ${
              theme === 'dark' ? 'text-slate-300' : 'text-slate-700'
            }`}>
              Target Dashboard Role
            </label>
            <select
              value={role}
              onChange={(e) => setRole(e.target.value as 'admin' | 'customer')}
              className={`w-full px-4 py-3 rounded-xl border text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-colors ${
                theme === 'dark' 
                  ? 'bg-slate-900 border-white/10 text-white' 
                  : 'bg-slate-50 border-slate-200 text-slate-900'
              }`}
            >
              <option value="admin">Admin Panel (Full Telephony Control & Campaign Dispatch)</option>
              <option value="customer">Customer Panel (Client View & Campaign Monitoring)</option>
            </select>
          </div>

          <button
            type="submit"
            disabled={isAuthenticating}
            className="w-full py-4 bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-sm rounded-xl shadow-xl shadow-indigo-600/30 transition-all flex items-center justify-center space-x-2 active:scale-95 cursor-pointer mt-4"
          >
            <span>Launch Dashboard</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </form>

        {/* 1-Click Fast Presets */}
        <div className={`mt-8 pt-6 border-t ${theme === 'dark' ? 'border-white/10' : 'border-slate-200'}`}>
          <div className="flex items-center justify-between mb-3">
            <span className="text-[10px] font-mono font-black uppercase text-indigo-400 tracking-wider flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-amber-400" />
              1-Click Demo Presets
            </span>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => handleQuickLogin('admin')}
              className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                theme === 'dark' 
                  ? 'bg-slate-900 hover:bg-slate-800 border-white/10 text-white' 
                  : 'bg-slate-50 hover:bg-slate-100 border-slate-200 text-slate-900'
              }`}
            >
              <div className="font-bold text-xs text-indigo-400">🛡️ Admin Account</div>
              <div className="text-[10px] font-mono opacity-70">Syed Asghar Kazmi</div>
            </button>

            <button
              type="button"
              onClick={() => handleQuickLogin('customer')}
              className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                theme === 'dark' 
                  ? 'bg-slate-900 hover:bg-slate-800 border-white/10 text-white' 
                  : 'bg-slate-50 hover:bg-slate-100 border-slate-200 text-slate-900'
              }`}
            >
              <div className="font-bold text-xs text-emerald-400">👤 Customer Panel</div>
              <div className="text-[10px] font-mono opacity-70">Client Access</div>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default LoginView;
