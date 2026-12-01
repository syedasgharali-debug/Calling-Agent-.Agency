import React, { useState } from 'react';
import { ArrowRight, CheckCircle2, Phone, AlertCircle, Mail } from 'lucide-react';
import { loginWithEmail, registerWithEmail, loginWithGoogle, resetPassword } from '../services/firebaseService';

interface LoginViewProps {
  onLoginSuccess?: (user: { email: string; role: 'admin' | 'customer'; name: string }) => void;
  onLogin?: (email: string, role: any, fallbackUser?: any) => Promise<void> | void;
  theme?: 'dark' | 'light';
  onNavigateHome?: () => void;
}

type AuthMode = 'signin' | 'signup' | 'reset';

export const LoginView: React.FC<LoginViewProps> = ({ onLoginSuccess, onLogin, theme = 'dark', onNavigateHome }) => {
  const [mode, setMode] = useState<AuthMode>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [isAuthenticating, setIsAuthenticating] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const completeSignIn = async (userObj: any) => {
    if (onLogin) {
      await onLogin(userObj.email, userObj.role, userObj);
    } else if (onLoginSuccess) {
      onLoginSuccess(userObj);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);

    const normalizedEmail = email.trim().toLowerCase();
    if (!normalizedEmail) {
      setErrorMessage('Please enter a valid email address.');
      return;
    }

    if (mode === 'reset') {
      setIsAuthenticating(true);
      try {
        const res = await resetPassword(normalizedEmail);
        setSuccessMessage(res.message);
      } catch (err: any) {
        setErrorMessage(err?.message || 'Unable to send password reset email right now.');
      } finally {
        setIsAuthenticating(false);
      }
      return;
    }

    if (!password || password.length < 6) {
      setErrorMessage('Password must be at least 6 characters.');
      return;
    }

    if (mode === 'signup' && password !== confirmPassword) {
      setErrorMessage('Passwords do not match.');
      return;
    }

    setIsAuthenticating(true);
    try {
      if (mode === 'signin') {
        try {
          const verifyResp = await fetch('/api/auth/verify', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email: normalizedEmail, password })
          });
          if (verifyResp.ok) {
            const verified = await verifyResp.json();
            if (verified?.matched && verified?.user) {
              await completeSignIn(verified.user);
              return;
            }
          }
        } catch {
          // Proceed with standard Firebase authentication
        }
      }

      const profile = mode === 'signup'
        ? await registerWithEmail(normalizedEmail, password)
        : await loginWithEmail(normalizedEmail, password);

      if (profile) {
        await completeSignIn(profile);
      } else {
        setErrorMessage('Authentication succeeded but profile could not be loaded.');
      }
    } catch (err: any) {
      const code = err?.code || '';
      if (code === 'auth/wrong-password' || code === 'auth/invalid-credential') {
        setErrorMessage('Invalid email or password. Please check your credentials and try again.');
      } else if (code === 'auth/user-not-found') {
        setErrorMessage('No account found for this email. Switch to Create Account to sign up.');
      } else if (code === 'auth/email-already-in-use') {
        setErrorMessage('An account with this email already exists. Please sign in instead.');
      } else {
        setErrorMessage(err?.message || 'Unable to sign in. Please check your credentials.');
      }
    } finally {
      setIsAuthenticating(false);
    }
  };

  const handleGoogleLogin = async () => {
    setErrorMessage(null);
    setSuccessMessage(null);
    setIsAuthenticating(true);
    try {
      const profile = await loginWithGoogle();
      if (profile) {
        await completeSignIn(profile);
      }
    } catch (err: any) {
      // Graceful fallback when running inside restricted preview iframe where Google OAuth popups are blocked
      if (err?.code === 'auth/popup-blocked' || err?.code === 'auth/unauthorized-domain' || err?.code === 'auth/operation-not-supported-in-this-environment') {
        setErrorMessage('Google sign-in popup was blocked by this browser window. Please use email and password below.');
      } else if (err?.code !== 'auth/popup-closed-by-user') {
        setErrorMessage(err?.message || 'Google sign-in could not be completed.');
      }
    } finally {
      setIsAuthenticating(false);
    }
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
        <button
          type="button"
          onClick={onNavigateHome}
          className="inline-flex items-center space-x-3 cursor-pointer group mb-2"
        >
          <div className="w-10 h-10 rounded-2xl bg-slate-950 border border-white/10 flex items-center justify-center text-indigo-400 shadow-xl group-hover:scale-105 transition-transform">
            <Phone className="w-5 h-5" />
          </div>
          <span className={`text-2xl font-black tracking-tighter ${theme === 'dark' ? 'text-white' : 'text-slate-900'}`}>
            Calling<span className="text-indigo-500">Agent</span>.agency
          </span>
        </button>

        <h1 className={`text-3xl sm:text-4xl font-black tracking-tight ${theme === 'dark' ? 'text-white' : 'text-slate-900'}`}>
          {mode === 'signin' ? 'Sign In to CallingAgent Portal' : mode === 'signup' ? 'Create Your Workspace' : 'Reset Your Password'}
        </h1>
        <p className={`text-sm max-w-md mx-auto font-medium ${theme === 'dark' ? 'text-slate-400' : 'text-slate-600'}`}>
          Autonomous AI Voice Agents &amp; Telephony Dispatch Systems
        </p>
      </div>

      {/* Card */}
      <div className={`w-full max-w-lg border rounded-[2.5rem] p-8 sm:p-10 relative z-10 backdrop-blur-xl shadow-2xl transition-colors ${
        theme === 'dark' ? 'bg-slate-950/80 border-white/10' : 'bg-white border-slate-200'
      }`}>
        {/* Mode Switcher */}
        <div className={`grid grid-cols-2 gap-2 p-1.5 rounded-2xl mb-6 border ${
          theme === 'dark' ? 'bg-slate-900 border-white/10' : 'bg-slate-100 border-slate-200'
        }`}>
          <button
            type="button"
            onClick={() => { setMode('signin'); setErrorMessage(null); setSuccessMessage(null); }}
            className={`py-2.5 rounded-xl text-xs font-black uppercase tracking-wider transition-all cursor-pointer ${
              mode === 'signin'
                ? 'bg-indigo-600 text-white shadow-md'
                : theme === 'dark' ? 'text-slate-400 hover:text-white' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => { setMode('signup'); setEmail(''); setPassword(''); setConfirmPassword(''); setErrorMessage(null); setSuccessMessage(null); }}
            className={`py-2.5 rounded-xl text-xs font-black uppercase tracking-wider transition-all cursor-pointer ${
              mode === 'signup'
                ? 'bg-indigo-600 text-white shadow-md'
                : theme === 'dark' ? 'text-slate-400 hover:text-white' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Create Account
          </button>
        </div>

        {/* Google Auth Button */}
        {mode !== 'reset' && (
          <>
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
              <span className="flex-shrink mx-4 text-[10px] font-black uppercase text-slate-500 tracking-widest">
                {mode === 'signin' ? 'Or Sign In with Email' : 'Or Register with Email'}
              </span>
              <div className={`flex-grow border-t ${theme === 'dark' ? 'border-white/10' : 'border-slate-200'}`}></div>
            </div>
          </>
        )}

        {errorMessage && (
          <div className="mb-5 p-4 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-rose-400 text-xs font-semibold flex items-start gap-2.5">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{errorMessage}</span>
          </div>
        )}

        {successMessage && (
          <div className="mb-5 p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs font-semibold flex items-start gap-2.5">
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{successMessage}</span>
          </div>
        )}

        {isAuthenticating && (
          <div className="mb-5 p-4 rounded-2xl bg-indigo-500/10 border border-indigo-500/30 text-indigo-400 text-xs flex items-center gap-3">
            <div className="w-4 h-4 border-2 border-indigo-400 border-t-transparent rounded-full animate-spin" />
            <span>{mode === 'reset' ? 'Sending reset link...' : 'Verifying credentials and loading workspace...'}</span>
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
              placeholder="name@company.com"
              className={`w-full px-4 py-3 rounded-xl border text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-colors ${
                theme === 'dark' 
                  ? 'bg-slate-900 border-white/10 text-white placeholder-slate-500' 
                  : 'bg-slate-50 border-slate-200 text-slate-900 placeholder-slate-400'
              }`}
            />
          </div>

          {mode !== 'reset' && (
            <div>
              <div className="flex items-center justify-between mb-2">
                <label className={`block text-xs font-bold uppercase tracking-wider font-mono ${
                  theme === 'dark' ? 'text-slate-300' : 'text-slate-700'
                }`}>
                  Password
                </label>
                {mode === 'signin' && (
                  <button
                    type="button"
                    onClick={() => { setMode('reset'); setErrorMessage(null); setSuccessMessage(null); }}
                    className="text-xs font-bold text-indigo-400 hover:text-indigo-300 cursor-pointer"
                  >
                    Forgot password?
                  </button>
                )}
              </div>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                className={`w-full px-4 py-3 rounded-xl border text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-colors ${
                  theme === 'dark' 
                    ? 'bg-slate-900 border-white/10 text-white placeholder-slate-500' 
                    : 'bg-slate-50 border-slate-200 text-slate-900 placeholder-slate-400'
                }`}
              />
            </div>
          )}

          {mode === 'signup' && (
            <div>
              <label className={`block text-xs font-bold uppercase tracking-wider mb-2 font-mono ${
                theme === 'dark' ? 'text-slate-300' : 'text-slate-700'
              }`}>
                Confirm Password
              </label>
              <input
                type="password"
                required
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Re-enter your password"
                className={`w-full px-4 py-3 rounded-xl border text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-colors ${
                  theme === 'dark' 
                    ? 'bg-slate-900 border-white/10 text-white placeholder-slate-500' 
                    : 'bg-slate-50 border-slate-200 text-slate-900 placeholder-slate-400'
                }`}
              />
            </div>
          )}

          <button
            type="submit"
            disabled={isAuthenticating}
            className="w-full py-4 bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-sm rounded-xl shadow-xl shadow-indigo-600/30 transition-all flex items-center justify-center space-x-2 active:scale-95 cursor-pointer mt-4 disabled:opacity-60"
          >
            {mode === 'reset' ? <Mail className="w-4 h-4" /> : null}
            <span>{mode === 'signin' ? 'Sign In' : mode === 'signup' ? 'Create Account' : 'Send Password Reset Email'}</span>
            <ArrowRight className="w-4 h-4" />
          </button>

          {mode === 'reset' && (
            <button
              type="button"
              onClick={() => { setMode('signin'); setErrorMessage(null); setSuccessMessage(null); }}
              className="w-full py-2.5 text-xs font-bold text-slate-400 hover:text-indigo-400 transition-colors cursor-pointer"
            >
              Back to Sign In
            </button>
          )}
        </form>
      </div>
    </div>
  );
};

export default LoginView;
