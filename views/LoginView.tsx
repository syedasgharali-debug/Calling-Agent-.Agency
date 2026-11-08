import React, { useState } from 'react';
import { Shield, Lock, ArrowRight, CheckCircle2, Phone, Sparkles } from 'lucide-react';

interface LoginViewProps {
  onLoginSuccess?: (user: { email: string; role: 'admin' | 'customer'; name: string }) => void;
  onLogin?: (email: string, role: any, fallbackUser?: any) => Promise<void> | void;
  theme?: 'dark' | 'light';
  onNavigateHome?: () => void;
}

export const LoginView: React.FC<LoginViewProps> = ({ onLoginSuccess, onLogin, theme = 'dark', onNavigateHome }) => {
  const [email, setEmail] = useState('essadhiif@gmail.com');
  const [password, setPassword] = useState('Ilmadhiif1$');
  const [isAuthenticating, setIsAuthenticating] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!email) return;
    setIsAuthenticating(true);
    setTimeout(() => {
      setIsAuthenticating(false);
      const isSystemAdmin = email.toLowerCase().includes('essadhiif') || email.toLowerCase().includes('admin') || email.toLowerCase().includes('syed');
      const userObj = {
        email,
        role: (isSystemAdmin ? 'admin' : 'customer') as 'admin' | 'customer',
        name: isSystemAdmin ? 'Syed Asghar Kazmi (Admin)' : 'CallingAgent Client'
      };
      if (onLogin) {
        onLogin(email, userObj.role, userObj);
      } else if (onLoginSuccess) {
        onLoginSuccess(userObj);
      }
    }, 500);
  };

  const handleGoogleLogin = () => {
    setIsAuthenticating(true);
    setTimeout(() => {
      setIsAuthenticating(false);
      const googleUser = {
        email: 'essadhiif@gmail.com',
        role: 'admin' as const,
        name: 'Syed Asghar Kazmi (Admin)'
      };
      if (onLogin) {
        onLogin('essadhiif@gmail.com', 'admin', googleUser);
      } else if (onLoginSuccess) {
        onLoginSuccess(googleUser);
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
          Autonomous AI Voice Agents & Telephony Dispatch Systems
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

        {/* Google Auth Button */}
        <button
          type="button"
          onClick={handleGoogleLogin}
          disabled={isAuthenticating}
          className={`w-full py-3.5 px-4 rounded-2xl border flex items-center justify-center gap-3 text-sm font-bold transition-all shadow-md active:scale-95 cursor-pointer mb-5 ${
            theme === 'dark' 
              ? 'bg-slate-900 hover:bg-slate-800 text-white border-white/15' 
              : 'bg-white hover:bg-slate-50 text-slate-900 border-slate-300'
          }`}
        >
          <svg className="w-5 h-5 shrink-0" viewBox="0 0 24 24">
            <path fill="#4285F4" d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17z"/>
            <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.15C3.26 21.3 7.31 24 12 24z"/>
            <path fill="#FBBC05" d="M5.28 14.24c-.25-.72-.38-1.49-.38-2.24s.13-1.52.38-2.24V6.61H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.39l3.99-3.15z"/>
            <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 12 0 7.31 0 3.26 2.7 1.29 6.61l3.99 3.15c.95-2.85 3.6-4.96 6.72-4.96z"/>
          </svg>
          <span>Continue with Google</span>
        </button>

        <div className="relative flex py-2 items-center mb-5">
          <div className={`flex-grow border-t ${theme === 'dark' ? 'border-white/10' : 'border-slate-200'}`}></div>
          <span className="flex-shrink mx-4 text-[10px] font-black uppercase text-slate-500 tracking-widest">Or Sign In with Email</span>
          <div className={`flex-grow border-t ${theme === 'dark' ? 'border-white/10' : 'border-slate-200'}`}></div>
        </div>

        {isAuthenticating && (
          <div className="mb-6 p-4 rounded-2xl bg-indigo-500/10 border border-indigo-500/30 text-indigo-400 text-xs flex items-center gap-3 animate-pulse">
            <div className="w-4 h-4 border-2 border-indigo-400 border-t-transparent rounded-full animate-spin" />
            <span>Authenticating credentials... Connecting session...</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className={`block text-xs font-bold uppercase tracking-wider mb-2 font-mono ${
              theme === 'dark' ? 'text-slate-300' : 'text-slate-700'
            }`}>
              Email Address
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="essadhiif@gmail.com"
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
              placeholder="Ilmadhiif1$"
              className={`w-full px-4 py-3 rounded-xl border text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-colors ${
                theme === 'dark' 
                  ? 'bg-slate-900 border-white/10 text-white placeholder-slate-500' 
                  : 'bg-slate-50 border-slate-200 text-slate-900 placeholder-slate-400'
              }`}
            />
          </div>

          <button
            type="submit"
            disabled={isAuthenticating}
            className="w-full py-4 bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-sm rounded-xl shadow-xl shadow-indigo-600/30 transition-all flex items-center justify-center space-x-2 active:scale-95 cursor-pointer mt-4"
          >
            <span>Sign In</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </form>

        <div className={`mt-6 pt-4 border-t text-center text-xs text-slate-500 font-medium ${
          theme === 'dark' ? 'border-white/10' : 'border-slate-200'
        }`}>
          <span>Preset Credentials: <strong className="text-indigo-400">essadhiif@gmail.com</strong> / <strong className="text-indigo-400 font-mono">Ilmadhiif1$</strong></span>
        </div>
      </div>
    </div>
  );
};

export default LoginView;


