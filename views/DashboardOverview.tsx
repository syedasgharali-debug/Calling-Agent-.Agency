import React from 'react';
import { useKlar } from '../services/klarStore';
import { 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer, 
  Cell,
  LabelList
} from 'recharts';
import { 
  TrendingUp, 
  TrendingDown, 
  ShieldCheck, 
  AlertTriangle, 
  FileText, 
  DollarSign, 
  CheckCircle2, 
  ArrowUpRight, 
  ArrowDownRight, 
  PieChart, 
  Filter, 
  ChevronRight,
  Zap,
  Building2
} from 'lucide-react';

interface DashboardOverviewProps {
  onNavigateModule: (module: string) => void;
}

export const DashboardOverview: React.FC<DashboardOverviewProps> = ({ onNavigateModule }) => {
  const { state } = useKlar();
  const { invoices, monthlyLosses, claims } = state;

  // Calculate dynamic KPIs from state
  const totalInvoicesCount = invoices.length;
  const totalBilledSum = invoices.reduce((acc, inv) => acc + inv.billedAmount, 0);

  const flaggedInvoices = invoices.filter(inv => inv.status === 'FLAGGED' || inv.status === 'IN_REVIEW');
  const flaggedCount = flaggedInvoices.length;
  const totalDiscrepancySum = flaggedInvoices.reduce((acc, inv) => acc + Math.max(0, inv.discrepancyAmount), 0);

  const verifiedInvoices = invoices.filter(inv => inv.status === 'APPROVED' || inv.status === 'PAID');
  const verifiedCount = verifiedInvoices.length;
  const totalVerifiedSum = verifiedInvoices.reduce((acc, inv) => acc + inv.billedAmount, 0);

  // Category breakdown stats calculated dynamically from state
  const categories = [
    { name: 'Preisabweichung', label: 'Preisabweichungen', color: '#6366f1' },
    { name: 'Mengen-/Lieferscheinfehler', label: 'Mengen-/Lieferscheinfehler', color: '#ec4899' },
    { name: 'MWST 8.1% Fehler', label: 'MWST 8.1% Fehler', color: '#f59e0b' },
    { name: 'Duplikate/IBAN', label: 'Duplikate/IBAN Mismatch', color: '#ef4444' }
  ];

  const categoryBreakdown = categories.map(cat => {
    const matching = invoices.filter(inv => inv.category === cat.name || (cat.name === 'Preisabweichung' && inv.category === 'Preisabweichung'));
    const sumDiscrepancy = matching.reduce((acc, inv) => acc + Math.max(0, inv.discrepancyAmount), 0);
    const count = matching.length;
    const percentage = totalDiscrepancySum > 0 ? ((sumDiscrepancy / totalDiscrepancySum) * 100).toFixed(1) : '0';

    return {
      ...cat,
      sumDiscrepancy,
      count,
      percentage: Number(percentage)
    };
  });

  // Calculate total 6-month identified loss
  const total6MonthLoss = monthlyLosses.reduce((acc, m) => acc + m.amount, 0);

  // Custom Bar Label renderer to display CHF values cleanly above bars
  const renderCustomBarLabel = (props: any) => {
    const { x, y, width, value } = props;
    if (value === undefined || value === null) return null;
    return (
      <text
        x={x + width / 2}
        y={y - 8}
        fill="#f8fafc"
        textAnchor="middle"
        className="font-mono font-bold text-[11px]"
      >
        CHF {Number(value).toLocaleString('de-CH', { maximumFractionDigits: 0 })}
      </text>
    );
  };

  return (
    <div className="space-y-6">
      {/* Header Title Section */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-slate-900/80 p-6 rounded-2xl border border-slate-800 shadow-xl">
        <div>
          <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded bg-indigo-950/80 border border-indigo-700/80 text-indigo-300 text-xs font-mono font-bold mb-2">
            <Building2 className="w-3.5 h-3.5 text-indigo-400" />
            <span>Mandant: {state.currentUser.tenant}</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-black text-white tracking-tight">
            Übersicht – Executive Audit Dashboard
          </h1>
          <p className="text-xs sm:text-sm text-slate-400 mt-1">
            Automatisierte 3-Way Rechnungsprüfung, Kostenkontrolle & Lieferanten-Risk-Intelligence
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => onNavigateModule('scanner')}
            className="px-4 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs rounded-xl shadow-lg shadow-indigo-600/30 transition-all flex items-center gap-2 active:scale-95"
          >
            <Zap className="w-4 h-4" />
            <span>Beleg scannen (3.0)</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigateModule('invoices')}
            className="px-4 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-xs rounded-xl border border-slate-700 transition-all flex items-center gap-2"
          >
            <FileText className="w-4 h-4" />
            <span>Rechnungs-Center</span>
          </button>
        </div>
      </div>

      {/* 4 EXECUTIVE KPI CARDS */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* KPI 1: Geprüfte Rechnungen */}
        <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-5 shadow-xl relative overflow-hidden group hover:border-slate-700 transition-all">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-bold text-slate-400 uppercase tracking-wider font-mono">
              Geprüfte Rechnungen
            </span>
            <div className="w-9 h-9 rounded-xl bg-indigo-950 border border-indigo-800/80 flex items-center justify-center text-indigo-400">
              <FileText className="w-5 h-5" />
            </div>
          </div>
          <div className="text-2xl sm:text-3xl font-black text-white font-mono tracking-tight">
            {totalInvoicesCount} <span className="text-xs font-sans text-slate-400">Belege</span>
          </div>
          <div className="mt-2 text-xs text-slate-400 flex items-center justify-between font-mono pt-2 border-t border-slate-800/80">
            <span>Gesamtsumme Billed:</span>
            <span className="text-slate-200 font-bold">
              CHF {totalBilledSum.toLocaleString('de-CH', { minimumFractionDigits: 2 })}
            </span>
          </div>
        </div>

        {/* KPI 2: Erkannte Abweichungen CHF */}
        <div className="bg-slate-900/90 border border-amber-900/50 rounded-2xl p-5 shadow-xl relative overflow-hidden group hover:border-amber-700/60 transition-all">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-bold text-amber-400 uppercase tracking-wider font-mono">
              Erkannte Abweichungen CHF
            </span>
            <div className="w-9 h-9 rounded-xl bg-amber-950 border border-amber-800/80 flex items-center justify-center text-amber-400">
              <AlertTriangle className="w-5 h-5" />
            </div>
          </div>
          <div className="text-2xl sm:text-3xl font-black text-amber-300 font-mono tracking-tight">
            CHF {totalDiscrepancySum.toLocaleString('de-CH', { minimumFractionDigits: 2 })}
          </div>
          <div className="mt-2 text-xs text-slate-400 flex items-center justify-between font-mono pt-2 border-t border-slate-800/80">
            <span>Beanspruchte Belege:</span>
            <span className="text-amber-400 font-bold">{flaggedCount} Flagged</span>
          </div>
        </div>

        {/* KPI 3: Verifizierte Zahlungen CHF */}
        <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-5 shadow-xl relative overflow-hidden group hover:border-emerald-800/60 transition-all">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-bold text-emerald-400 uppercase tracking-wider font-mono">
              Verifizierte Zahlungen CHF
            </span>
            <div className="w-9 h-9 rounded-xl bg-emerald-950 border border-emerald-800/80 flex items-center justify-center text-emerald-400">
              <CheckCircle2 className="w-5 h-5" />
            </div>
          </div>
          <div className="text-2xl sm:text-3xl font-black text-emerald-300 font-mono tracking-tight">
            CHF {totalVerifiedSum.toLocaleString('de-CH', { minimumFractionDigits: 2 })}
          </div>
          <div className="mt-2 text-xs text-slate-400 flex items-center justify-between font-mono pt-2 border-t border-slate-800/80">
            <span>Freigegebene Belege:</span>
            <span className="text-emerald-400 font-bold">{verifiedCount} Konform (OK)</span>
          </div>
        </div>

        {/* KPI 4: Revisionsstatus */}
        <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-5 shadow-xl relative overflow-hidden group hover:border-indigo-800/60 transition-all">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-bold text-indigo-400 uppercase tracking-wider font-mono">
              Revisionsstatus & Compliance
            </span>
            <div className="w-9 h-9 rounded-xl bg-indigo-950 border border-indigo-800/80 flex items-center justify-center text-indigo-400">
              <ShieldCheck className="w-5 h-5" />
            </div>
          </div>
          <div className="text-xl font-bold text-white tracking-tight">
            100% Konform
          </div>
          <div className="mt-2 text-xs text-emerald-400 font-mono font-medium flex items-center gap-1.5 pt-2 border-t border-slate-800/80">
            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
            <span>ISO 27001 / DSGVO audit-ready</span>
          </div>
        </div>
      </div>

      {/* MAIN DYNAMIC CHART SECTION */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* CHART: Monatlich Identifizierte Kostenverluste (CHF) - 6 Monate */}
        <div className="lg:col-span-2 bg-slate-900/90 border border-slate-800 rounded-2xl p-6 shadow-xl flex flex-col justify-between">
          <div>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
              <div>
                <h3 className="text-base font-black text-white tracking-tight flex items-center gap-2">
                  <TrendingUp className="w-5 h-5 text-indigo-400" />
                  Monatlich Identifizierte Kostenverluste (CHF) – Verlauf der letzten 6 Monate (Mai – Okt 2026)
                </h3>
                <p className="text-xs text-slate-400 mt-1">
                  Identifizierte Fehlabrechnungen & Preisabweichungen im 3-Way Matching (Echtzeit-Updates)
                </p>
              </div>

              <div className="text-right">
                <span className="text-[11px] font-mono text-slate-400 block uppercase">6-Monats-Gesamteinsparung</span>
                <span className="text-lg font-black font-mono text-emerald-400">
                  CHF {total6MonthLoss.toLocaleString('de-CH', { minimumFractionDigits: 2 })}
                </span>
              </div>
            </div>

            {/* Recharts Bar Chart Component */}
            <div className="h-72 w-full pt-4">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={monthlyLosses} margin={{ top: 25, right: 20, left: 10, bottom: 10 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#334155" opacity={0.5} vertical={false} />
                  <XAxis
                    dataKey="month"
                    stroke="#94a3b8"
                    tick={{ fill: '#94a3b8', fontSize: 12, fontWeight: 700 }}
                    axisLine={{ stroke: '#475569' }}
                  />
                  <YAxis
                    stroke="#94a3b8"
                    tick={{ fill: '#94a3b8', fontSize: 11 }}
                    tickFormatter={(val) => `CHF ${(val / 1000).toFixed(0)}k`}
                    axisLine={{ stroke: '#475569' }}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#0f172a',
                      borderColor: '#334155',
                      borderRadius: '12px',
                      color: '#f8fafc',
                      fontSize: '12px',
                      fontWeight: 'bold'
                    }}
                    formatter={(val: any) => [`CHF ${Number(val).toLocaleString('de-CH', { minimumFractionDigits: 2 })}`, 'Erkannte Abweichung']}
                  />
                  <Bar dataKey="amount" radius={[8, 8, 0, 0]}>
                    <LabelList dataKey="amount" content={renderCustomBarLabel} />
                    {monthlyLosses.map((entry, index) => (
                      <Cell
                        key={`cell-${index}`}
                        fill={entry.isCurrentMonth ? '#818cf8' : '#6366f1'}
                        className="transition-all hover:opacity-80 cursor-pointer"
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="mt-4 pt-3 border-t border-slate-800/80 flex items-center justify-between text-xs text-slate-400 font-mono">
            <span>* Der Balken "Okt" aktualisiert sich automatisch bei jeder neuen Rechnungsprüfung.</span>
            <span className="text-indigo-400 font-bold">KlarSolution Audit Engine</span>
          </div>
        </div>

        {/* CATEGORY BREAKDOWN: Abweichungs-Analyse nach Kategorie */}
        <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-6 shadow-xl flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-black text-white tracking-tight flex items-center gap-2">
                <PieChart className="w-5 h-5 text-indigo-400" />
                Abweichungs-Analyse nach Kategorie
              </h3>
              <span className="text-[11px] font-mono text-slate-400 bg-slate-800 px-2 py-0.5 rounded">
                Live Store
              </span>
            </div>

            <p className="text-xs text-slate-400 mb-4">
              Aufschlüsselung aller erkannten Fehlabrechnungen nach rechtlichen & kaufmännischen Abweichungstypen:
            </p>

            <div className="space-y-4">
              {categoryBreakdown.map((cat, idx) => (
                <div key={idx} className="p-3 rounded-xl bg-slate-950 border border-slate-800/80 space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-slate-200 flex items-center gap-2">
                      <div className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: cat.color }} />
                      {cat.label}
                    </span>
                    <span className="font-mono font-bold text-amber-300">
                      CHF {cat.sumDiscrepancy.toLocaleString('de-CH', { minimumFractionDigits: 2 })}
                    </span>
                  </div>

                  {/* Progress Bar */}
                  <div className="w-full h-2 bg-slate-800 rounded-full overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-500"
                      style={{
                        width: `${Math.max(5, cat.percentage)}%`,
                        backgroundColor: cat.color
                      }}
                    />
                  </div>

                  <div className="flex justify-between text-[11px] font-mono text-slate-500">
                    <span>{cat.count} Betroffene Belege</span>
                    <span>{cat.percentage}% der Gesamt-Abweichung</span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <button
            type="button"
            onClick={() => onNavigateModule('claims')}
            className="mt-6 w-full py-2.5 bg-slate-800 hover:bg-slate-700 text-indigo-300 hover:text-white font-bold text-xs rounded-xl border border-slate-700 transition-all flex items-center justify-center gap-2"
          >
            <span>Reklamationen im Hub verwalten</span>
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* RECENT DISCREPANCY ALERTS */}
      <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-6 shadow-xl">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="text-base font-black text-white tracking-tight flex items-center gap-2">
              <AlertTriangle className="w-5 h-5 text-amber-400" />
              Aktuelle Beanstandungen & 3-Way Mismatch Alerts
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Letzte automatisch erfasste Fehlabrechnungen mit sofortiger Auszahlungssperre
            </p>
          </div>

          <button
            type="button"
            onClick={() => onNavigateModule('invoices')}
            className="text-xs font-bold text-indigo-400 hover:text-indigo-300 flex items-center gap-1"
          >
            <span>Alle Rechnungen anzeigen</span>
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs font-medium text-slate-300">
            <thead className="bg-slate-950 text-slate-400 uppercase font-mono text-[11px] border-b border-slate-800">
              <tr>
                <th className="p-3">Rechnung / PO</th>
                <th className="p-3">Lieferant</th>
                <th className="p-3">Kategorie</th>
                <th className="p-3 text-right">Vereinbart (PO)</th>
                <th className="p-3 text-right">Berechnet (Billed)</th>
                <th className="p-3 text-right">Abweichung (CHF)</th>
                <th className="p-3 text-center">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/80">
              {flaggedInvoices.slice(0, 4).map(inv => (
                <tr key={inv.id} className="hover:bg-slate-800/50 transition-colors">
                  <td className="p-3 font-mono">
                    <div className="font-bold text-white">{inv.invoiceNumber}</div>
                    <div className="text-[11px] text-slate-500">{inv.poNumber}</div>
                  </td>
                  <td className="p-3">
                    <div className="font-bold text-slate-200">{inv.supplierName}</div>
                    <div className="text-[11px] font-mono text-slate-500">{inv.supplierUid}</div>
                  </td>
                  <td className="p-3">
                    <span className="px-2 py-0.5 rounded bg-slate-950 border border-slate-800 font-mono text-[11px] text-indigo-300">
                      {inv.category}
                    </span>
                  </td>
                  <td className="p-3 text-right font-mono">
                    CHF {inv.poAmount.toLocaleString('de-CH', { minimumFractionDigits: 2 })}
                  </td>
                  <td className="p-3 text-right font-mono text-slate-200 font-bold">
                    CHF {inv.billedAmount.toLocaleString('de-CH', { minimumFractionDigits: 2 })}
                  </td>
                  <td className="p-3 text-right font-mono text-amber-400 font-bold">
                    +CHF {inv.discrepancyAmount.toLocaleString('de-CH', { minimumFractionDigits: 2 })}
                  </td>
                  <td className="p-3 text-center font-mono">
                    <span className="px-2.5 py-1 rounded-full bg-amber-950 text-amber-300 border border-amber-800/80 text-[10px] font-bold">
                      FLAGGED
                    </span>
                  </td>
                </tr>
              ))}

              {flaggedInvoices.length === 0 && (
                <tr>
                  <td colSpan={7} className="p-8 text-center text-slate-500 font-mono">
                    Keine beanstandeten Rechnungen vorhanden. Alle Prüfungen abgeschlossen!
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
