import React from 'react';
import { ShieldAlert, Lock, ArrowLeft, Shield, Building2 } from 'lucide-react';
import { useKlar } from '../services/klarStore';

interface Rbac403ViewProps {
  attemptedModule?: string;
  onBackToOperational?: () => void;
}

export const Rbac403View: React.FC<Rbac403ViewProps> = ({ attemptedModule = 'Admin-Konfiguration', onBackToOperational }) => {
  const { state, effectiveRole, toggleImpersonationMode } = useKlar();

  return (
    <div className="p-6 sm:p-12 max-w-3xl mx-auto my-8 bg-slate-900 border border-red-900/60 rounded-2xl shadow-2xl text-slate-100 relative overflow-hidden">
      <div className="absolute top-0 right-0 w-64 h-64 bg-red-600/10 rounded-full blur-3xl pointer-events-none" />

      <div className="flex items-center gap-4 mb-6 pb-6 border-b border-slate-800">
        <div className="w-14 h-14 rounded-2xl bg-red-950/80 border border-red-800 flex items-center justify-center text-red-400 shrink-0 shadow-lg">
          <ShieldAlert className="w-8 h-8" />
        </div>
        <div>
          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded bg-red-950 border border-red-800 text-red-400 font-mono text-[11px] font-bold mb-1">
            <Lock className="w-3 h-3" />
            <span>HTTP 403 FORBIDDEN • RBAC ACCESS DENIED</span>
          </div>
          <h2 className="text-2xl font-black text-white">Zugriff verweigert – Keine Admin-Berechtigung</h2>
        </div>
      </div>

      <div className="space-y-4 text-sm text-slate-300">
        <p>
          Sie sind aktuell als <strong className="text-white font-mono">{state.currentUser.email}</strong> mit der Rolle{' '}
          <span className="px-2 py-0.5 rounded bg-slate-800 border border-slate-700 font-mono font-bold text-amber-300">
            {effectiveRole} ({state.currentUser.title || 'Controller / Kreditorenbuchhaltung'})
          </span>{' '}
          angemeldet.
        </p>

        <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 font-mono text-xs text-slate-400 space-y-2">
          <div className="flex justify-between">
            <span className="text-slate-500">Versuchtes Modul:</span>
            <span className="text-red-400 font-bold">{attemptedModule}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-500">Mandant:</span>
            <span className="text-slate-200">{state.currentUser.tenant}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-500">Erforderliche Mindestrolle:</span>
            <span className="text-indigo-400 font-bold">ADMIN (Administrator Vollzugriff)</span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-500">Audit-Log Eintrag:</span>
            <span className="text-emerald-400">Automatisch im Compliance Log registriert</span>
          </div>
        </div>

        <p className="text-slate-400 text-xs">
          Gemäss den Governance-Richtlinien der <strong>KlarSolution B2B Audit Platform</strong> ist der Zugriff auf Systemeinstellungen, Benutzerverwaltung, SSO & API-Schlüssel ausschliesslich zertifizierten System-Administratoren vorbehalten.
        </p>

        {/* If Admin is simulating User, provide instant switch back */}
        {state.currentUser.role === 'ADMIN' && state.isImpersonating && (
          <div className="p-4 rounded-xl bg-indigo-950/60 border border-indigo-700 text-indigo-200 text-xs space-y-2 mt-4">
            <div className="font-bold flex items-center gap-2 text-indigo-300">
              <Shield className="w-4 h-4 text-indigo-400" />
              <span>Admin-Self-Test erkannt:</span>
            </div>
            <p>
              Sie befinden sich im Simulator-Modus ("User-Panel testen"). Sie können jederzeit wieder mit 1-Klick auf den Admin-Vollzugriff umschalten:
            </p>
            <button
              type="button"
              onClick={() => toggleImpersonationMode('ADMIN')}
              className="px-3 py-2 bg-indigo-600 hover:bg-indigo-500 text-white font-bold rounded-lg transition-colors flex items-center gap-2 mt-2"
            >
              <Shield className="w-4 h-4" />
              <span>Zurück zum Admin-Vollzugriff schalten</span>
            </button>
          </div>
        )}
      </div>

      <div className="mt-8 pt-6 border-t border-slate-800 flex justify-between items-center">
        <button
          type="button"
          onClick={onBackToOperational}
          className="px-4 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-xs rounded-xl transition-all flex items-center gap-2"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Zurück zur Übersicht (Operative Module)</span>
        </button>

        <span className="text-[11px] font-mono text-slate-500">
          ISO 27001 RBAC Enforced
        </span>
      </div>
    </div>
  );
};
