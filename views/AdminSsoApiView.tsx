import React, { useState } from 'react';
import { useKlar } from '../services/klarStore';
import { Key, Shield, CheckCircle2, Lock, Cpu, Globe, Save, Check } from 'lucide-react';

export const AdminSsoApiView: React.FC = () => {
  const { state, updateSsoSettings } = useKlar();
  const { ssoSettings } = state;

  const [geminiKey, setGeminiKey] = useState(ssoSettings.geminiApiKey || '');
  const [googleClientId, setGoogleClientId] = useState(ssoSettings.googleClientId || '');
  const [msTenantId, setMsTenantId] = useState(ssoSettings.microsoftTenantId || '');
  const [samlEntityId, setSamlEntityId] = useState(ssoSettings.samlEntityId || '');
  const [isSaved, setIsSaved] = useState(false);

  const handleSaveSettings = (e: React.FormEvent) => {
    e.preventDefault();
    updateSsoSettings({
      geminiApiKey: geminiKey,
      googleClientId,
      microsoftTenantId: msTenantId,
      samlEntityId
    });

    setIsSaved(true);
    setTimeout(() => setIsSaved(false), 2500);
  };

  return (
    <div className="space-y-6">
      {/* Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-slate-900/80 p-6 rounded-2xl border border-slate-800 shadow-xl">
        <div>
          <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded bg-indigo-950 border border-indigo-800 text-indigo-300 text-xs font-mono font-bold mb-2">
            <Key className="w-3.5 h-3.5 text-indigo-400" />
            <span>Admin-Modul • SSO & API-Konfiguration</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-black text-white tracking-tight">
            SSO & API-Schlüssel Konfiguration
          </h1>
          <p className="text-xs sm:text-sm text-slate-400 mt-1">
            Verwaltung von Enterprise Single Sign-On Identity Providern & AI/OCR API-Keys
          </p>
        </div>

        {isSaved && (
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-emerald-950 border border-emerald-800 text-emerald-300 font-mono text-xs font-bold animate-pulse">
            <Check className="w-4 h-4 text-emerald-400" />
            <span>Einstellungen Erfolgreich Gespeichert!</span>
          </div>
        )}
      </div>

      <form onSubmit={handleSaveSettings} className="space-y-6">
        {/* SECTION 1: Gemini AI Key Configuration */}
        <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-6 shadow-xl space-y-4">
          <div className="flex items-center gap-2 font-bold text-white text-base">
            <Cpu className="w-5 h-5 text-indigo-400" />
            <span>Gemini 2.5 Flash OCR & 3-Way Matching Key</span>
          </div>

          <p className="text-xs text-slate-400">
            Der API-Schlüssel wird für die automatisierte Belegextraktion, das 3-Way-Matching und die Prüfung von Schweizer MWST / QR-IBAN Daten verwendet.
          </p>

          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1 font-mono">
              Server-Side Gemini API Key (Configured via Environment)
            </label>
            <input
              type="password"
              value={geminiKey}
              onChange={e => setGeminiKey(e.target.value)}
              placeholder="Managed securely via server environment variables"
              className="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-800 rounded-xl text-xs text-indigo-300 font-mono focus:outline-none focus:border-indigo-500"
            />
          </div>
        </div>

        {/* SECTION 2: SSO Identity Provider Settings */}
        <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-6 shadow-xl space-y-4">
          <div className="flex items-center gap-2 font-bold text-white text-base">
            <Shield className="w-5 h-5 text-indigo-400" />
            <span>Enterprise Single Sign-On (SSO) Provider</span>
          </div>

          <p className="text-xs text-slate-400">
            Aktivierte SSO-Methoden für mandantenübergreifende Authentifizierung (OIDC / OAuth 2.0 / SAML 2.0 / SwissID):
          </p>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs font-mono">
            {/* Provider 1: Google Workspace */}
            <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-bold text-white">Google Workspace OAuth 2.0</span>
                <span className="px-2 py-0.5 rounded bg-emerald-950 text-emerald-400 border border-emerald-800 text-[10px] font-bold">Aktiv</span>
              </div>
              <div>
                <label className="text-slate-500 text-[10px] block">Client-ID:</label>
                <input
                  type="text"
                  value={googleClientId}
                  onChange={e => setGoogleClientId(e.target.value)}
                  className="w-full px-2.5 py-1.5 bg-slate-900 border border-slate-800 rounded text-slate-300 text-[11px]"
                />
              </div>
            </div>

            {/* Provider 2: Microsoft Entra ID */}
            <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-bold text-white">Microsoft Entra ID (Azure AD)</span>
                <span className="px-2 py-0.5 rounded bg-emerald-950 text-emerald-400 border border-emerald-800 text-[10px] font-bold">Aktiv</span>
              </div>
              <div>
                <label className="text-slate-500 text-[10px] block">Tenant-ID:</label>
                <input
                  type="text"
                  value={msTenantId}
                  onChange={e => setMsTenantId(e.target.value)}
                  className="w-full px-2.5 py-1.5 bg-slate-900 border border-slate-800 rounded text-slate-300 text-[11px]"
                />
              </div>
            </div>

            {/* Provider 3: SwissID 2FA */}
            <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-bold text-white">SwissID 2FA (Schweiz OIDC)</span>
                <span className="px-2 py-0.5 rounded bg-emerald-950 text-emerald-400 border border-emerald-800 text-[10px] font-bold">Aktiv</span>
              </div>
              <div className="text-[11px] text-slate-400">
                OIDC Provider URL: <code className="text-red-300">https://idp.swissid.ch/oauth2/v1</code>
              </div>
            </div>

            {/* Provider 4: SAML 2.0 IdP */}
            <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-bold text-white">Enterprise SAML 2.0 (Federated)</span>
                <span className="px-2 py-0.5 rounded bg-emerald-950 text-emerald-400 border border-emerald-800 text-[10px] font-bold">Aktiv</span>
              </div>
              <div>
                <label className="text-slate-500 text-[10px] block">Entity ID / Metadata URL:</label>
                <input
                  type="text"
                  value={samlEntityId}
                  onChange={e => setSamlEntityId(e.target.value)}
                  className="w-full px-2.5 py-1.5 bg-slate-900 border border-slate-800 rounded text-slate-300 text-[11px]"
                />
              </div>
            </div>
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            className="px-6 py-3 bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs rounded-xl shadow-lg shadow-indigo-600/30 transition-all flex items-center gap-2 active:scale-95"
          >
            <Save className="w-4 h-4" />
            <span>Konfiguration Speichern</span>
          </button>
        </div>
      </form>
    </div>
  );
};
