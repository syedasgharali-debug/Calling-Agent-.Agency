import React, { useState } from 'react';
import { useKlar, DisputeClaim } from '../services/klarStore';
import { 
  AlertTriangle, 
  FileText, 
  Copy, 
  Check, 
  Clock, 
  CheckCircle2, 
  XCircle, 
  Building2, 
  Mail, 
  Printer, 
  Send, 
  ChevronRight,
  Eye,
  X,
  History
} from 'lucide-react';

export const ClaimsView: React.FC = () => {
  const { state, updateClaimStatus } = useKlar();
  const { claims } = state;

  const [selectedClaim, setSelectedClaim] = useState<DisputeClaim | null>(null);
  const [copiedLetterId, setCopiedLetterId] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'OFFEN' | 'IN_KLÄRUNG' | 'GUTSCHRIFT_ERHALTEN'>('ALL');

  const filteredClaims = claims.filter(claim => {
    if (statusFilter === 'ALL') return true;
    return claim.status === statusFilter;
  });

  const handleCopyLetter = (letterText: string, claimId: string) => {
    navigator.clipboard.writeText(letterText);
    setCopiedLetterId(claimId);
    setTimeout(() => setCopiedLetterId(null), 2000);
  };

  return (
    <div className="space-y-6">
      {/* Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-slate-900/80 p-6 rounded-2xl border border-slate-800 shadow-xl">
        <div>
          <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded bg-amber-950 border border-amber-800 text-amber-300 text-xs font-mono font-bold mb-2">
            <AlertTriangle className="w-3.5 h-3.5 text-amber-400" />
            <span>Reklamations-Hub • Swiss OR & MWSTG Dispute Generator</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-black text-white tracking-tight">
            Lieferanten-Reklamationen & Beanstandungs-Hub
          </h1>
          <p className="text-xs sm:text-sm text-slate-400 mt-1">
            Zentrales Management aller B2B Rechnungsreklamationen, Gutschriftsanforderungen & Rechtsmittel
          </p>
        </div>

        <div className="flex items-center gap-2 bg-slate-950 px-4 py-2 rounded-xl border border-slate-800 font-mono text-xs">
          <span className="text-slate-400">Offenes Abweichungsvolumen:</span>
          <span className="text-amber-400 font-black text-sm">
            CHF {claims.filter(c => c.status === 'OFFEN' || c.status === 'IN_KLÄRUNG').reduce((acc, c) => acc + c.amountDiscrepancy, 0).toLocaleString('de-CH', { minimumFractionDigits: 2 })}
          </span>
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="flex items-center gap-1.5 p-1 bg-slate-950 rounded-xl border border-slate-800 w-fit">
        <button
          type="button"
          onClick={() => setStatusFilter('ALL')}
          className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
            statusFilter === 'ALL' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-white'
          }`}
        >
          Alle Reklamationen ({claims.length})
        </button>
        <button
          type="button"
          onClick={() => setStatusFilter('OFFEN')}
          className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
            statusFilter === 'OFFEN' ? 'bg-amber-600 text-white' : 'text-slate-400 hover:text-amber-300'
          }`}
        >
          Offen ({claims.filter(c => c.status === 'OFFEN').length})
        </button>
        <button
          type="button"
          onClick={() => setStatusFilter('IN_KLÄRUNG')}
          className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
            statusFilter === 'IN_KLÄRUNG' ? 'bg-purple-600 text-white' : 'text-slate-400 hover:text-purple-300'
          }`}
        >
          In Klärung ({claims.filter(c => c.status === 'IN_KLÄRUNG').length})
        </button>
        <button
          type="button"
          onClick={() => setStatusFilter('GUTSCHRIFT_ERHALTEN')}
          className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
            statusFilter === 'GUTSCHRIFT_ERHALTEN' ? 'bg-emerald-600 text-white' : 'text-slate-400 hover:text-emerald-300'
          }`}
        >
          Gutschrift Erhalten ({claims.filter(c => c.status === 'GUTSCHRIFT_ERHALTEN').length})
        </button>
      </div>

      {/* Claims List Table */}
      <div className="bg-slate-900/90 border border-slate-800 rounded-2xl overflow-hidden shadow-xl">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs font-medium text-slate-300">
            <thead className="bg-slate-950 text-slate-400 uppercase font-mono text-[11px] border-b border-slate-800">
              <tr>
                <th className="p-3.5">Claim-ID & Datum</th>
                <th className="p-3.5">Lieferant & UID</th>
                <th className="p-3.5">Rechnung / PO Ref</th>
                <th className="p-3.5 text-right">Mehrforderung (CHF)</th>
                <th className="p-3.5 text-center">Status</th>
                <th className="p-3.5 text-right">Schreiben & Aktion</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/80">
              {filteredClaims.map(claim => (
                <tr key={claim.id} className="hover:bg-slate-800/50 transition-colors">
                  <td className="p-3.5 font-mono">
                    <div className="font-bold text-amber-400">{claim.id}</div>
                    <div className="text-[11px] text-slate-500">{claim.createdAt}</div>
                  </td>

                  <td className="p-3.5">
                    <div className="font-bold text-white">{claim.supplierName}</div>
                    <div className="text-[11px] font-mono text-slate-500">{claim.supplierUid}</div>
                  </td>

                  <td className="p-3.5 font-mono">
                    <div className="text-slate-200">{claim.invoiceNumber}</div>
                    <div className="text-[11px] text-slate-500">{claim.poNumber}</div>
                  </td>

                  <td className="p-3.5 text-right font-mono font-bold text-amber-400 text-sm">
                    CHF {claim.amountDiscrepancy.toLocaleString('de-CH', { minimumFractionDigits: 2 })}
                  </td>

                  <td className="p-3.5 text-center font-mono">
                    {claim.status === 'OFFEN' && (
                      <span className="px-2.5 py-1 rounded-full bg-amber-950 text-amber-300 border border-amber-800 text-[10px] font-bold">
                        OFFEN
                      </span>
                    )}
                    {claim.status === 'IN_KLÄRUNG' && (
                      <span className="px-2.5 py-1 rounded-full bg-purple-950 text-purple-300 border border-purple-800 text-[10px] font-bold">
                        IN KLÄRUNG
                      </span>
                    )}
                    {claim.status === 'GUTSCHRIFT_ERHALTEN' && (
                      <span className="px-2.5 py-1 rounded-full bg-emerald-950 text-emerald-300 border border-emerald-800 text-[10px] font-bold">
                        GUTSCHRIFT ERHALTEN
                      </span>
                    )}
                  </td>

                  <td className="p-3.5 text-right space-x-2">
                    <button
                      type="button"
                      onClick={() => setSelectedClaim(claim)}
                      className="px-3 py-1.5 bg-indigo-900/60 hover:bg-indigo-800 text-indigo-200 border border-indigo-700/80 rounded-lg text-xs font-bold transition-all inline-flex items-center gap-1.5"
                    >
                      <FileText className="w-3.5 h-3.5" />
                      <span>OR-Schreiben Anzeigen</span>
                    </button>
                  </td>
                </tr>
              ))}

              {filteredClaims.length === 0 && (
                <tr>
                  <td colSpan={6} className="p-12 text-center text-slate-500 font-mono">
                    Keine passenden Reklamationen für diesen Filter vorhanden.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* MODAL: Dispute Letter Viewer & Workflow */}
      {selectedClaim && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-md z-50 flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-3xl p-6 shadow-2xl relative text-slate-100 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-4 border-b border-slate-800 mb-4">
              <div>
                <div className="text-xs font-mono text-amber-400 font-bold">
                  SCHWEIZER REKLAMATIONSSCHREIBEN (OR Art. 82 / MWSTG Art. 26)
                </div>
                <h3 className="text-xl font-black text-white">
                  Reklamation {selectedClaim.id} – {selectedClaim.supplierName}
                </h3>
              </div>

              <button
                type="button"
                onClick={() => setSelectedClaim(null)}
                className="text-slate-400 hover:text-white p-1 rounded-lg hover:bg-slate-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-4 text-xs font-mono">
              {/* Actions Bar */}
              <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl bg-slate-950 border border-slate-800">
                <div className="flex items-center gap-2">
                  <span className="text-slate-400">Status der Reklamation:</span>
                  <select
                    value={selectedClaim.status}
                    onChange={e => {
                      const val = e.target.value as DisputeClaim['status'];
                      updateClaimStatus(selectedClaim.id, val, 'Status im Reklamations-Hub angepasst.');
                      setSelectedClaim({ ...selectedClaim, status: val });
                    }}
                    className="px-2.5 py-1 bg-slate-900 border border-slate-700 rounded-lg text-xs text-amber-300 font-bold focus:outline-none"
                  >
                    <option value="OFFEN">OFFEN</option>
                    <option value="IN_KLÄRUNG">IN_KLÄRUNG (Schreiben versendet)</option>
                    <option value="GUTSCHRIFT_ERHALTEN">GUTSCHRIFT_ERHALTEN (Geklärt)</option>
                    <option value="ABGELEHNT">ABGELEHNT</option>
                  </select>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleCopyLetter(selectedClaim.disputeLetter, selectedClaim.id)}
                    className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white font-bold rounded-lg transition-colors flex items-center gap-1.5"
                  >
                    {copiedLetterId === selectedClaim.id ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedLetterId === selectedClaim.id ? 'Kopiert!' : 'Text Kopieren'}</span>
                  </button>
                </div>
              </div>

              {/* Dispute Letter Content Box */}
              <div className="p-5 rounded-xl bg-slate-950 border border-slate-800 whitespace-pre-wrap font-mono text-slate-300 text-xs leading-relaxed max-h-80 overflow-y-auto">
                {selectedClaim.disputeLetter}
              </div>

              {/* Claim History Trail */}
              <div>
                <h4 className="font-bold text-slate-300 uppercase text-[11px] mb-2 flex items-center gap-1.5">
                  <History className="w-3.5 h-3.5 text-indigo-400" />
                  <span>Audit & History Trail für Claim {selectedClaim.id}</span>
                </h4>
                <div className="space-y-2">
                  {selectedClaim.history.map((h, i) => (
                    <div key={i} className="p-2.5 rounded-lg bg-slate-950 border border-slate-800 text-[11px] flex justify-between">
                      <div>
                        <span className="text-indigo-300 font-bold block">{h.action}</span>
                        <span className="text-slate-400">{h.note}</span>
                      </div>
                      <div className="text-right text-slate-500">
                        <div>{h.user}</div>
                        <div>{h.timestamp}</div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="pt-3 border-t border-slate-800 flex justify-end">
                <button
                  type="button"
                  onClick={() => setSelectedClaim(null)}
                  className="px-4 py-2 bg-slate-800 text-slate-200 rounded-xl font-bold font-sans"
                >
                  Schliessen
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
