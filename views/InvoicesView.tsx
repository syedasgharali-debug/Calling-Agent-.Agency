import React, { useState } from 'react';
import { useKlar, Invoice } from '../services/klarStore';
import { 
  FileText, 
  Plus, 
  Search, 
  Filter, 
  Download, 
  CheckCircle2, 
  AlertTriangle, 
  Clock, 
  Eye, 
  X, 
  Building2, 
  Check, 
  XCircle,
  FileCheck,
  ChevronRight,
  ShieldAlert,
  ArrowUpRight
} from 'lucide-react';

export const InvoicesView: React.FC = () => {
  const { state, addInvoice, updateInvoiceStatus, effectiveRole } = useKlar();
  const { invoices } = state;

  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'APPROVED' | 'FLAGGED' | 'IN_REVIEW' | 'PAID'>('ALL');
  const [selectedInvoice, setSelectedInvoice] = useState<Invoice | null>(null);
  const [showAddModal, setShowAddModal] = useState(false);

  // New Invoice Form State
  const [formInvoiceNumber, setFormInvoiceNumber] = useState('');
  const [formSupplierName, setFormSupplierName] = useState('Alpiq Energy Solutions AG');
  const [formSupplierUid, setFormSupplierUid] = useState('CHE-105.823.119 MWST');
  const [formPoNumber, setFormPoNumber] = useState('');
  const [formPoAmount, setFormPoAmount] = useState<number>(10000);
  const [formBilledAmount, setFormBilledAmount] = useState<number>(12500);
  const [formNotes, setFormNotes] = useState('');

  // Filter invoices based on search & status filter
  const filteredInvoices = invoices.filter(inv => {
    const matchesSearch = 
      inv.invoiceNumber.toLowerCase().includes(searchTerm.toLowerCase()) ||
      inv.supplierName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      inv.poNumber.toLowerCase().includes(searchTerm.toLowerCase()) ||
      inv.category.toLowerCase().includes(searchTerm.toLowerCase());

    const matchesStatus = 
      statusFilter === 'ALL' ? true : inv.status === statusFilter;

    return matchesSearch && matchesStatus;
  });

  // Export CSV Handler
  const handleExportCSV = () => {
    const headers = ['Rechnungsnummer', 'Lieferant', 'UID', 'Bestellnummer', 'PO Betrag CHF', 'Billed Betrag CHF', 'Abweichung CHF', 'Kategorie', 'Status', 'Datum', 'Mandant'];
    const rows = filteredInvoices.map(inv => [
      inv.invoiceNumber,
      `"${inv.supplierName}"`,
      inv.supplierUid,
      inv.poNumber,
      inv.poAmount.toFixed(2),
      inv.billedAmount.toFixed(2),
      inv.discrepancyAmount.toFixed(2),
      `"${inv.category}"`,
      inv.status,
      inv.invoiceDate,
      inv.tenant
    ]);

    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(';'), ...rows.map(e => e.join(';'))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `KlarSolution_Rechnungen_Export_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleCreateInvoiceSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formInvoiceNumber || !formSupplierName) return;

    addInvoice({
      invoiceNumber: formInvoiceNumber,
      supplierName: formSupplierName,
      supplierUid: formSupplierUid,
      poNumber: formPoNumber || `PO-2026-${Math.floor(1000 + Math.random() * 9000)}`,
      poAmount: formPoAmount,
      billedAmount: formBilledAmount,
      discrepancyAmount: Math.max(0, formBilledAmount - formPoAmount),
      notes: formNotes || 'Manuell erfasste Eingangsrechnung'
    });

    setShowAddModal(false);
    // Reset form
    setFormInvoiceNumber('');
    setFormPoNumber('');
    setFormNotes('');
  };

  return (
    <div className="space-y-6">
      {/* Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-slate-900/80 p-6 rounded-2xl border border-slate-800 shadow-xl">
        <div>
          <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded bg-indigo-950 border border-indigo-800 text-indigo-300 text-xs font-mono font-bold mb-2">
            <Building2 className="w-3.5 h-3.5 text-indigo-400" />
            <span>Rechnungs-Center • {state.currentUser.tenant}</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-black text-white tracking-tight">
            Digitales Rechnungs-Center & 3-Way Matching
          </h1>
          <p className="text-xs sm:text-sm text-slate-400 mt-1">
            Zentrale Übersicht aller B2B Eingangsrechnungen, Abweichungsprüfungen & Freigabeprozesse
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={handleExportCSV}
            className="px-3.5 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-xs rounded-xl border border-slate-700 transition-all flex items-center gap-2"
          >
            <Download className="w-4 h-4" />
            <span>Exportieren .csv</span>
          </button>

          <button
            type="button"
            onClick={() => setShowAddModal(true)}
            className="px-4 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs rounded-xl shadow-lg shadow-indigo-600/30 transition-all flex items-center gap-2 active:scale-95"
          >
            <Plus className="w-4 h-4" />
            <span>+ Neue Eingangsrechnung erfassen</span>
          </button>
        </div>
      </div>

      {/* Filter & Search Toolbar */}
      <div className="bg-slate-900/90 p-4 rounded-2xl border border-slate-800 flex flex-col md:flex-row items-center justify-between gap-4 shadow-md">
        {/* Search Input */}
        <div className="relative w-full md:w-80">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchTerm}
            onChange={e => setSearchTerm(e.target.value)}
            placeholder="Suche nach Rechnungsnr, Lieferant, PO..."
            className="w-full pl-9 pr-3 py-2 bg-slate-950 border border-slate-800 rounded-xl text-xs text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500 font-mono"
          />
        </div>

        {/* Status Filter Buttons */}
        <div className="flex items-center gap-1.5 overflow-x-auto w-full md:w-auto p-1 bg-slate-950 rounded-xl border border-slate-800">
          <button
            type="button"
            onClick={() => setStatusFilter('ALL')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
              statusFilter === 'ALL'
                ? 'bg-indigo-600 text-white shadow-sm'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            Alle ({invoices.length})
          </button>

          <button
            type="button"
            onClick={() => setStatusFilter('FLAGGED')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
              statusFilter === 'FLAGGED'
                ? 'bg-amber-600 text-white shadow-sm'
                : 'text-slate-400 hover:text-amber-300'
            }`}
          >
            Abweichung ({invoices.filter(i => i.status === 'FLAGGED').length})
          </button>

          <button
            type="button"
            onClick={() => setStatusFilter('APPROVED')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
              statusFilter === 'APPROVED'
                ? 'bg-emerald-600 text-white shadow-sm'
                : 'text-slate-400 hover:text-emerald-300'
            }`}
          >
            Geprüft OK ({invoices.filter(i => i.status === 'APPROVED').length})
          </button>

          <button
            type="button"
            onClick={() => setStatusFilter('IN_REVIEW')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
              statusFilter === 'IN_REVIEW'
                ? 'bg-purple-600 text-white shadow-sm'
                : 'text-slate-400 hover:text-purple-300'
            }`}
          >
            In Klärung ({invoices.filter(i => i.status === 'IN_REVIEW').length})
          </button>
        </div>
      </div>

      {/* Main Table */}
      <div className="bg-slate-900/90 border border-slate-800 rounded-2xl overflow-hidden shadow-xl">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs font-medium text-slate-300">
            <thead className="bg-slate-950 text-slate-400 uppercase font-mono text-[11px] border-b border-slate-800">
              <tr>
                <th className="p-3.5">Rechnungs-Nr. & Datum</th>
                <th className="p-3.5">Lieferant & UID</th>
                <th className="p-3.5">Bestell-Ref (PO)</th>
                <th className="p-3.5 text-right">PO CHF</th>
                <th className="p-3.5 text-right">Billed CHF</th>
                <th className="p-3.5 text-right">Abweichung</th>
                <th className="p-3.5">Kategorie</th>
                <th className="p-3.5 text-center">Status</th>
                <th className="p-3.5 text-right">Aktionen</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/80">
              {filteredInvoices.map(inv => (
                <tr key={inv.id} className="hover:bg-slate-800/50 transition-colors">
                  <td className="p-3.5 font-mono">
                    <div className="font-bold text-white flex items-center gap-1.5">
                      <FileText className="w-3.5 h-3.5 text-indigo-400" />
                      <span>{inv.invoiceNumber}</span>
                    </div>
                    <div className="text-[11px] text-slate-500 mt-0.5">{inv.invoiceDate}</div>
                  </td>

                  <td className="p-3.5">
                    <div className="font-bold text-slate-200">{inv.supplierName}</div>
                    <div className="text-[11px] font-mono text-slate-500">{inv.supplierUid}</div>
                  </td>

                  <td className="p-3.5 font-mono text-slate-300">
                    <div>{inv.poNumber}</div>
                    <div className="text-[11px] text-slate-500">{inv.grnNumber || 'GRN N/A'}</div>
                  </td>

                  <td className="p-3.5 text-right font-mono text-slate-300">
                    CHF {inv.poAmount.toLocaleString('de-CH', { minimumFractionDigits: 2 })}
                  </td>

                  <td className="p-3.5 text-right font-mono font-bold text-white">
                    CHF {inv.billedAmount.toLocaleString('de-CH', { minimumFractionDigits: 2 })}
                  </td>

                  <td className={`p-3.5 text-right font-mono font-bold ${
                    inv.discrepancyAmount > 0 ? 'text-amber-400' : 'text-emerald-400'
                  }`}>
                    {inv.discrepancyAmount > 0 ? `+CHF ${inv.discrepancyAmount.toLocaleString('de-CH', { minimumFractionDigits: 2 })}` : 'CHF 0.00'}
                  </td>

                  <td className="p-3.5">
                    <span className="px-2.5 py-1 rounded bg-slate-950 border border-slate-800 text-[11px] font-mono text-indigo-300">
                      {inv.category}
                    </span>
                  </td>

                  <td className="p-3.5 text-center font-mono">
                    {inv.status === 'FLAGGED' && (
                      <span className="px-2.5 py-1 rounded-full bg-amber-950 text-amber-300 border border-amber-800 text-[10px] font-bold inline-flex items-center gap-1">
                        <AlertTriangle className="w-3 h-3" />
                        FLAGGED
                      </span>
                    )}
                    {inv.status === 'APPROVED' && (
                      <span className="px-2.5 py-1 rounded-full bg-emerald-950 text-emerald-300 border border-emerald-800 text-[10px] font-bold inline-flex items-center gap-1">
                        <CheckCircle2 className="w-3 h-3" />
                        GEPRÜFT OK
                      </span>
                    )}
                    {inv.status === 'IN_REVIEW' && (
                      <span className="px-2.5 py-1 rounded-full bg-purple-950 text-purple-300 border border-purple-800 text-[10px] font-bold inline-flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        IN KLÄRUNG
                      </span>
                    )}
                    {inv.status === 'PAID' && (
                      <span className="px-2.5 py-1 rounded-full bg-slate-800 text-slate-300 border border-slate-700 text-[10px] font-bold inline-flex items-center gap-1">
                        BEZAHLT
                      </span>
                    )}
                  </td>

                  <td className="p-3.5 text-right space-x-1">
                    <button
                      type="button"
                      onClick={() => setSelectedInvoice(inv)}
                      className="p-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-lg transition-colors"
                      title="Details & Positionen anzeigen"
                    >
                      <Eye className="w-3.5 h-3.5" />
                    </button>

                    {inv.status === 'FLAGGED' && (
                      <button
                        type="button"
                        onClick={() => updateInvoiceStatus(inv.id, 'APPROVED', 'Manuell freigegeben nach Prüfung')}
                        className="px-2 py-1 bg-emerald-900/60 hover:bg-emerald-800 text-emerald-200 border border-emerald-700/80 rounded-lg text-[10px] font-bold font-mono transition-colors"
                        title="Rechnung freigeben"
                      >
                        Freigeben
                      </button>
                    )}

                    {inv.status === 'APPROVED' && (
                      <button
                        type="button"
                        onClick={() => updateInvoiceStatus(inv.id, 'FLAGGED', 'Manuell als fehlerhaft beanstandet')}
                        className="px-2 py-1 bg-amber-900/60 hover:bg-amber-800 text-amber-200 border border-amber-700/80 rounded-lg text-[10px] font-bold font-mono transition-colors"
                        title="Rechnung sperren / beanstanden"
                      >
                        Sperren
                      </button>
                    )}
                  </td>
                </tr>
              ))}

              {filteredInvoices.length === 0 && (
                <tr>
                  <td colSpan={9} className="p-12 text-center text-slate-500 font-mono">
                    Keine passenden Rechnungen für den aktuellen Filter gefunden.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* MODAL 1: Neue Eingangsrechnung erfassen */}
      {showAddModal && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-md z-50 flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-lg p-6 shadow-2xl relative text-slate-100">
            <div className="flex items-center justify-between pb-4 border-b border-slate-800 mb-4">
              <div className="flex items-center gap-2 font-bold text-base text-white">
                <Plus className="w-5 h-5 text-indigo-400" />
                <span>Neue Eingangsrechnung erfassen</span>
              </div>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="text-slate-400 hover:text-white p-1 rounded-lg hover:bg-slate-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateInvoiceSubmit} className="space-y-4 text-xs">
              <div>
                <label className="block font-semibold text-slate-300 mb-1">
                  Rechnungsnummer *
                </label>
                <input
                  type="text"
                  required
                  value={formInvoiceNumber}
                  onChange={e => setFormInvoiceNumber(e.target.value)}
                  placeholder="z.B. RE-2026-9901"
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-xl text-white font-mono focus:outline-none focus:border-indigo-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-300 mb-1">
                    Lieferant Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={formSupplierName}
                    onChange={e => setFormSupplierName(e.target.value)}
                    placeholder="Alpiq Energy Solutions AG"
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-xl text-white focus:outline-none focus:border-indigo-500"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-300 mb-1">
                    Lieferant UID (MWST)
                  </label>
                  <input
                    type="text"
                    value={formSupplierUid}
                    onChange={e => setFormSupplierUid(e.target.value)}
                    placeholder="CHE-105.823.119 MWST"
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-xl text-white font-mono focus:outline-none focus:border-indigo-500"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-300 mb-1">
                  Bestellnummer (PO Ref)
                </label>
                <input
                  type="text"
                  value={formPoNumber}
                  onChange={e => setFormPoNumber(e.target.value)}
                  placeholder="PO-2026-8891"
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-xl text-white font-mono focus:outline-none focus:border-indigo-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-300 mb-1">
                    Vereinbarter Bestellwert PO (CHF) *
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    required
                    value={formPoAmount}
                    onChange={e => setFormPoAmount(Number(e.target.value))}
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-xl text-white font-mono focus:outline-none focus:border-indigo-500"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-300 mb-1">
                    In Rechnung gestellter Betrag Billed (CHF) *
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    required
                    value={formBilledAmount}
                    onChange={e => setFormBilledAmount(Number(e.target.value))}
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-xl text-white font-mono focus:outline-none focus:border-indigo-500"
                  />
                </div>
              </div>

              {formBilledAmount > formPoAmount && (
                <div className="p-3 rounded-xl bg-amber-950/80 border border-amber-800 text-amber-300 text-[11px] font-mono">
                  ⚠️ <strong>3-Way Matching Warnung:</strong> Billed Betrag ist um <strong>CHF {(formBilledAmount - formPoAmount).toFixed(2)}</strong> höher als PO. Die Rechnung wird automatisch als <strong>FLAGGED</strong> markiert, eine Reklamation wird erstellt und die KPIs werden aktualisiert.
                </div>
              )}

              <div>
                <label className="block font-semibold text-slate-300 mb-1">
                  Bemerkungen / Prüfhinweis
                </label>
                <textarea
                  rows={2}
                  value={formNotes}
                  onChange={e => setFormNotes(e.target.value)}
                  placeholder="Zusätzliche Notizen zur Rechnungsprüfung..."
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-xl text-white focus:outline-none focus:border-indigo-500"
                />
              </div>

              <div className="pt-3 border-t border-slate-800 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="px-4 py-2 bg-slate-800 text-slate-300 rounded-xl font-bold hover:bg-slate-700"
                >
                  Abbrechen
                </button>

                <button
                  type="submit"
                  className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl font-bold shadow-lg shadow-indigo-600/30"
                >
                  Rechnung Erfassen & Evaluieren
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 2: Rechnungs-Inspector & Details */}
      {selectedInvoice && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-md z-50 flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-2xl p-6 shadow-2xl relative text-slate-100 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-4 border-b border-slate-800 mb-4">
              <div>
                <div className="text-xs font-mono text-indigo-400 font-bold">RECHNUNGS-INSPECTOR 3.0</div>
                <h3 className="text-xl font-black text-white">{selectedInvoice.invoiceNumber} – {selectedInvoice.supplierName}</h3>
              </div>

              <button
                type="button"
                onClick={() => setSelectedInvoice(null)}
                className="text-slate-400 hover:text-white p-1 rounded-lg hover:bg-slate-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-4 text-xs font-mono">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-3 rounded-xl bg-slate-950 border border-slate-800">
                <div>
                  <span className="text-slate-500 block text-[10px]">PO Bestell-Ref:</span>
                  <span className="font-bold text-slate-200">{selectedInvoice.poNumber}</span>
                </div>
                <div>
                  <span className="text-slate-500 block text-[10px]">Vereinbart (PO):</span>
                  <span className="font-bold text-slate-200">CHF {selectedInvoice.poAmount.toLocaleString('de-CH', { minimumFractionDigits: 2 })}</span>
                </div>
                <div>
                  <span className="text-slate-500 block text-[10px]">In Rechnung (Billed):</span>
                  <span className="font-bold text-white">CHF {selectedInvoice.billedAmount.toLocaleString('de-CH', { minimumFractionDigits: 2 })}</span>
                </div>
                <div>
                  <span className="text-slate-500 block text-[10px]">Abweichung:</span>
                  <span className={`font-bold ${selectedInvoice.discrepancyAmount > 0 ? 'text-amber-400' : 'text-emerald-400'}`}>
                    CHF {selectedInvoice.discrepancyAmount.toLocaleString('de-CH', { minimumFractionDigits: 2 })}
                  </span>
                </div>
              </div>

              {/* Line Items Breakdown */}
              {selectedInvoice.lineItems && selectedInvoice.lineItems.length > 0 && (
                <div>
                  <h4 className="font-bold text-slate-200 uppercase tracking-wider text-[11px] mb-2">
                    3-Way Line Item Match (Positionen)
                  </h4>
                  <table className="w-full text-left text-[11px] border border-slate-800 rounded-lg overflow-hidden">
                    <thead className="bg-slate-950 text-slate-400">
                      <tr>
                        <th className="p-2">Pos</th>
                        <th className="p-2">Beschreibung</th>
                        <th className="p-2 text-right">PO Einzel</th>
                        <th className="p-2 text-right">Billed Einzel</th>
                        <th className="p-2 text-right">Diff CHF</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800">
                      {selectedInvoice.lineItems.map((item, idx) => (
                        <tr key={idx} className="hover:bg-slate-800/40">
                          <td className="p-2">{item.itemNo}</td>
                          <td className="p-2">{item.description}</td>
                          <td className="p-2 text-right">CHF {item.unitPricePO.toFixed(2)}</td>
                          <td className="p-2 text-right">CHF {item.unitPriceInvoice.toFixed(2)}</td>
                          <td className={`p-2 text-right font-bold ${item.diff > 0 ? 'text-amber-400' : 'text-slate-300'}`}>
                            {item.diff > 0 ? `+CHF ${item.diff.toFixed(2)}` : '0.00'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 text-slate-300">
                <span className="text-slate-500 text-[10px] block mb-1">Prüfnotizen & Compliance Log:</span>
                <p className="font-sans text-xs">{selectedInvoice.notes}</p>
              </div>

              <div className="pt-3 border-t border-slate-800 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedInvoice(null)}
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
