import React from 'react';
import { useKlar } from '../services/klarStore';
import { Shield, UserCheck, RefreshCw, Lock, Eye, Building2, CheckCircle2 } from 'lucide-react';

export const AdminTopBar: React.FC = () => {
  const { state, effectiveRole, toggleImpersonationMode, stopImpersonating, resetDatabase } = useKlar();

  const realRole = state.currentUser.role;

  // Don't render top bar for pure USER accounts who aren't impersonating
  if (realRole !== 'ADMIN' && !state.isImpersonating) {
    return (
      <div className="bg-slate-900 border-b border-slate-800 text-slate-300 px-4 py-2 text-xs flex items-center justify-between shadow-sm">
        <div className="flex items-center gap-2">
          <div className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
          <span className="font-mono text-[11px] uppercase tracking-wider text-emerald-400 font-bold">
            LIVE PRODUCTION • ISO 27001 • DSGVO/DSG
          </span>
          <span className="text-slate-600">|</span>
          <span className="text-slate-300 font-medium flex items-center gap-1">
            <Building2 className="w-3.5 h-3.5 text-indigo-400" />
            Mandant: <strong className="text-white">{state.currentUser.tenant}</strong>
          </span>
        </div>
        <div className="flex items-center gap-3">
          <span className="text-slate-400 flex items-center gap-1">
            <UserCheck className="w-3.5 h-3.5 text-slate-400" />
            Angemeldet als: <strong className="text-slate-200">{state.currentUser.email}</strong> (Role: <span className="text-indigo-300 font-semibold">{effectiveRole}</span>)
          </span>
        </div>
      </div>
    );
  }

  return (
    <div className={`border-b text-xs px-4 py-2 flex flex-wrap items-center justify-between gap-2 shadow-md transition-colors ${
      state.isImpersonating
        ? 'bg-amber-950/90 border-amber-800 text-amber-200'
        : 'bg-slate-950 border-indigo-900/60 text-slate-200'
    }`}>
      <div className="flex items-center gap-3">
        {/* Production Status Badge */}
        <div className="flex items-center gap-1.5 px-2.5 py-1 rounded bg-emerald-950/60 border border-emerald-800/80 text-emerald-400 font-mono text-[11px] font-bold">
          <CheckCircle2 className="w-3.5 h-3.5" />
          <span>LIVE PRODUCTION • ISO 27001 • DSGVO/DSG</span>
        </div>

        <div className="h-4 w-px bg-slate-800 hidden sm:block" />

        {/* RBAC Simulator Banner Header */}
        <div className="flex items-center gap-2">
          <Shield className="w-4 h-4 text-indigo-400" />
          <span className="font-bold tracking-wide text-white uppercase text-[11px] font-mono">
            ADMIN SELF-TEST & RBAC SIMULATOR
          </span>
          <span className="text-slate-400">|</span>
          <span className="text-slate-300">
            Aktiver Modus:{' '}
            <strong className={`px-2 py-0.5 rounded font-mono font-bold ${
              effectiveRole === 'ADMIN'
                ? 'bg-indigo-900/80 text-indigo-200 border border-indigo-700'
                : 'bg-amber-900/80 text-amber-200 border border-amber-700'
            }`}>
              {effectiveRole === 'ADMIN' ? '🛡️ ADMIN (Vollzugriff)' : '👤 USER (Controller-Ansicht)'}
            </strong>
          </span>
        </div>
      </div>

      <div className="flex items-center gap-2">
        {/* 1-Click Role Simulator Toggle Buttons */}
        <div className="inline-flex rounded-lg p-0.5 bg-slate-900 border border-slate-800">
          <button
            type="button"
            onClick={() => {
              if (state.isImpersonating) stopImpersonating();
              else toggleImpersonationMode('ADMIN');
            }}
            className={`px-2.5 py-1 rounded-md font-medium text-[11px] transition-all flex items-center gap-1.5 ${
              effectiveRole === 'ADMIN' && !state.isImpersonating
                ? 'bg-indigo-600 text-white shadow-sm font-bold'
                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800'
            }`}
          >
            <Shield className="w-3 h-3" />
            <span>🛡️ Admin-Modus (Vollzugriff)</span>
          </button>

          <button
            type="button"
            onClick={() => toggleImpersonationMode('USER')}
            className={`px-2.5 py-1 rounded-md font-medium text-[11px] transition-all flex items-center gap-1.5 ${
              state.isImpersonating || effectiveRole === 'USER'
                ? 'bg-amber-600 text-white shadow-sm font-bold'
                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800'
            }`}
          >
            <Eye className="w-3 h-3" />
            <span>👤 User-Panel testen (Controller-Ansicht)</span>
          </button>
        </div>

        {state.isImpersonating && (
          <button
            type="button"
            onClick={stopImpersonating}
            className="px-2.5 py-1 bg-slate-800 hover:bg-slate-700 text-amber-300 border border-amber-700/50 rounded-md font-medium text-[11px] flex items-center gap-1"
            title="Zurück zu Admin-Vollzugriff"
          >
            <Lock className="w-3 h-3 text-amber-400" />
            <span>Impersonation beenden</span>
          </button>
        )}

        {/* Database Reset Button */}
        <button
          type="button"
          onClick={() => {
            if (window.confirm('Möchten Sie die lokale Datenbank auf den Schweizer B2B-Standardzustand zurücksetzen?')) {
              resetDatabase();
            }
          }}
          className="px-2 py-1 bg-slate-900 hover:bg-slate-800 text-slate-400 hover:text-red-400 border border-slate-800 hover:border-red-900/50 rounded-md font-mono text-[11px] flex items-center gap-1 transition-colors"
          title="Reset database to initial state"
        >
          <RefreshCw className="w-3 h-3" />
          <span>Reset DB</span>
        </button>
      </div>
    </div>
  );
};
