import React from 'react';
import { useKlar } from '../services/klarStore';
import { 
  Building2, 
  AlertTriangle, 
  ShieldCheck, 
  Lock, 
  Unlock, 
  TrendingUp, 
  CheckCircle2, 
  Search,
  ExternalLink,
  ShieldAlert
} from 'lucide-react';

export const SuppliersView: React.FC = () => {
  const { state, toggleSupplierBlock } = useKlar();
  const { suppliers } = state;

  return (
    <div className="space-y-6">
      {/* Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-slate-900/80 p-6 rounded-2xl border border-slate-800 shadow-xl">
        <div>
          <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded bg-indigo-950 border border-indigo-800 text-indigo-300 text-xs font-mono font-bold mb-2">
            <Building2 className="w-3.5 h-3.5 text-indigo-400" />
            <span>Lieferanten-Risiko • Overbilling & Fraud Scorecard</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-black text-white tracking-tight">
            Lieferanten-Risiko & Fraud-Scorecard
          </h1>
          <p className="text-xs sm:text-sm text-slate-400 mt-1">
            Automatische Overbilling-Analyse, Fehlerquoten & ISO 27001 Compliance-Überwachung aller Kreditoren
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 text-xs font-mono">
            <span className="text-slate-400 block text-[10px]">Identifiziertes Overbilling gesamt:</span>
            <span className="text-amber-400 font-bold text-sm">
              CHF {suppliers.reduce((acc, s) => acc + s.overbillingTotal, 0).toLocaleString('de-CH', { minimumFractionDigits: 2 })}
            </span>
          </div>
        </div>
      </div>

      {/* Supplier Scorecard Table */}
      <div className="bg-slate-900/90 border border-slate-800 rounded-2xl overflow-hidden shadow-xl">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs font-medium text-slate-300">
            <thead className="bg-slate-950 text-slate-400 uppercase font-mono text-[11px] border-b border-slate-800">
              <tr>
                <th className="p-3.5">Lieferant Name & UID</th>
                <th className="p-3.5">Stamm-IBAN</th>
                <th className="p-3.5 text-right">Anzahl Belege</th>
                <th className="p-3.5 text-right">Abrechnungsvolumen</th>
                <th className="p-3.5 text-right">Overbilling Total</th>
                <th className="p-3.5 text-center">Fehlerquote %</th>
                <th className="p-3.5 text-center">Risiko-Level</th>
                <th className="p-3.5 text-center">Compliance</th>
                <th className="p-3.5 text-right">Aktion</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/80">
              {suppliers.map(sup => (
                <tr key={sup.id} className="hover:bg-slate-800/50 transition-colors">
                  <td className="p-3.5 font-mono">
                    <div className="font-bold text-white text-sm">{sup.name}</div>
                    <div className="text-[11px] text-slate-500">{sup.uid}</div>
                  </td>

                  <td className="p-3.5 font-mono text-slate-300">
                    <div>{sup.iban}</div>
                    <div className="text-[11px] text-slate-500">{sup.preferredPayTerms}</div>
                  </td>

                  <td className="p-3.5 text-right font-mono text-slate-200">
                    {sup.totalInvoices} Belege
                  </td>

                  <td className="p-3.5 text-right font-mono text-white font-bold">
                    CHF {sup.totalBilled.toLocaleString('de-CH', { minimumFractionDigits: 2 })}
                  </td>

                  <td className={`p-3.5 text-right font-mono font-bold ${
                    sup.overbillingTotal > 0 ? 'text-amber-400' : 'text-emerald-400'
                  }`}>
                    CHF {sup.overbillingTotal.toLocaleString('de-CH', { minimumFractionDigits: 2 })}
                  </td>

                  <td className="p-3.5 text-center font-mono font-bold">
                    <span className={`px-2 py-0.5 rounded ${
                      sup.errorRatePercent > 10 ? 'bg-amber-950 text-amber-300 border border-amber-800' : 'text-slate-300'
                    }`}>
                      {sup.errorRatePercent}%
                    </span>
                  </td>

                  <td className="p-3.5 text-center font-mono">
                    {sup.riskLevel === 'Kritisch' && (
                      <span className="px-2.5 py-1 rounded-full bg-red-950 text-red-300 border border-red-800 text-[10px] font-bold">
                        KRITISCH
                      </span>
                    )}
                    {sup.riskLevel === 'Hoch' && (
                      <span className="px-2.5 py-1 rounded-full bg-amber-950 text-amber-300 border border-amber-800 text-[10px] font-bold">
                        HOCH
                      </span>
                    )}
                    {sup.riskLevel === 'Mittel' && (
                      <span className="px-2.5 py-1 rounded-full bg-purple-950 text-purple-300 border border-purple-800 text-[10px] font-bold">
                        MITTEL
                      </span>
                    )}
                    {sup.riskLevel === 'Gering' && (
                      <span className="px-2.5 py-1 rounded-full bg-emerald-950 text-emerald-300 border border-emerald-800 text-[10px] font-bold">
                        GERING
                      </span>
                    )}
                  </td>

                  <td className="p-3.5 text-center font-mono">
                    {sup.isBlocked ? (
                      <span className="px-2.5 py-1 rounded bg-red-950 text-red-300 border border-red-800 text-[10px] font-bold inline-flex items-center gap-1">
                        <Lock className="w-3 h-3" /> GESPERRT
                      </span>
                    ) : (
                      <span className="px-2.5 py-1 rounded bg-slate-950 text-emerald-400 border border-slate-800 text-[10px] font-bold inline-flex items-center gap-1">
                        <CheckCircle2 className="w-3 h-3" /> {sup.complianceStatus}
                      </span>
                    )}
                  </td>

                  <td className="p-3.5 text-right font-mono">
                    <button
                      type="button"
                      onClick={() => toggleSupplierBlock(sup.id)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all inline-flex items-center gap-1.5 ${
                        sup.isBlocked
                          ? 'bg-emerald-900/80 hover:bg-emerald-800 text-emerald-200 border border-emerald-700'
                          : 'bg-red-900/80 hover:bg-red-800 text-red-200 border border-red-700'
                      }`}
                    >
                      {sup.isBlocked ? <Unlock className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5" />}
                      <span>{sup.isBlocked ? 'Entsperren' : 'Kreditor Sperren'}</span>
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
