import React, { useState } from 'react';
import { useKlar } from '../services/klarStore';
import { Layers, ShieldCheck, Download, Search, CheckCircle2, Clock, Cpu, Filter } from 'lucide-react';

export const AdminAuditLogView: React.FC = () => {
  const { state } = useKlar();
  const { auditLogs } = state;

  const [searchTerm, setSearchTerm] = useState('');

  const filteredLogs = auditLogs.filter(log =>
    log.action.toLowerCase().includes(searchTerm.toLowerCase()) ||
    log.userEmail.toLowerCase().includes(searchTerm.toLowerCase()) ||
    log.module.toLowerCase().includes(searchTerm.toLowerCase()) ||
    log.details.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const handleExportLogsCSV = () => {
    const headers = ['ID', 'Zeitstempel', 'Benutzer Email', 'Rolle', 'Mandant', 'Modul', 'Aktion', 'Details', 'IP Adresse'];
    const rows = filteredLogs.map(l => [
      l.id,
      `"${l.timestamp}"`,
      l.userEmail,
      l.userRole,
      l.tenant,
      `"${l.module}"`,
      `"${l.action}"`,
      `"${l.details}"`,
      l.ipAddress
    ]);

    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(';'), ...rows.map(e => e.join(';'))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `KlarSolution_AuditLog_Export_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="space-y-6">
      {/* Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-slate-900/80 p-6 rounded-2xl border border-slate-800 shadow-xl">
        <div>
          <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded bg-indigo-950 border border-indigo-800 text-indigo-300 text-xs font-mono font-bold mb-2">
            <Layers className="w-3.5 h-3.5 text-indigo-400" />
            <span>Admin-Modul • ERP Connector & Revisions-Audit-Log</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-black text-white tracking-tight">
            ERP-Integrationen, Mandanten & Chronologisches Audit-Log
          </h1>
          <p className="text-xs sm:text-sm text-slate-400 mt-1">
            Lückenlose ISO 27001 / DSGVO Nachvollziehbarkeit aller Rechnungsprüfungen & Benutzeraktivitäten
          </p>
        </div>

        <button
          type="button"
          onClick={handleExportLogsCSV}
          className="px-4 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-xs rounded-xl border border-slate-700 transition-all flex items-center gap-2"
        >
          <Download className="w-4 h-4" />
          <span>Audit-Log Exportieren (.csv)</span>
        </button>
      </div>

      {/* SECTION 1: ERP Connectors Status */}
      <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-6 shadow-xl space-y-3">
        <h3 className="text-sm font-bold text-white uppercase tracking-wider font-mono flex items-center gap-2">
          <Cpu className="w-4 h-4 text-indigo-400" />
          <span>Schnittstellen & ERP-Konnektoren Status</span>
        </h3>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs font-mono">
          <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 flex items-center justify-between">
            <div>
              <span className="font-bold text-white block">SAP S/4HANA Cloud</span>
              <span className="text-[10px] text-slate-500">REST API • OAuth 2.0</span>
            </div>
            <span className="px-2 py-0.5 rounded bg-emerald-950 text-emerald-400 border border-emerald-800 text-[10px] font-bold">Verbunden</span>
          </div>

          <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 flex items-center justify-between">
            <div>
              <span className="font-bold text-white block">Abacus G/L Connector</span>
              <span className="text-[10px] text-slate-500">AbaConnect XML API</span>
            </div>
            <span className="px-2 py-0.5 rounded bg-emerald-950 text-emerald-400 border border-emerald-800 text-[10px] font-bold">Verbunden</span>
          </div>

          <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 flex items-center justify-between">
            <div>
              <span className="font-bold text-white block">Oracle ERP Cloud</span>
              <span className="text-[10px] text-slate-500">FinTech Sync Engine</span>
            </div>
            <span className="px-2 py-0.5 rounded bg-slate-800 text-slate-400 border border-slate-700 text-[10px] font-bold">Bereit</span>
          </div>

          <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 flex items-center justify-between">
            <div>
              <span className="font-bold text-white block">MS Dynamics 365</span>
              <span className="text-[10px] text-slate-500">Dataverse Integration</span>
            </div>
            <span className="px-2 py-0.5 rounded bg-slate-800 text-slate-400 border border-slate-700 text-[10px] font-bold">Bereit</span>
          </div>
        </div>
      </div>

      {/* SECTION 2: Chronological Audit Log Table */}
      <div className="bg-slate-900/90 border border-slate-800 rounded-2xl overflow-hidden shadow-xl space-y-4 p-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-2">
          <div className="flex items-center gap-2">
            <Clock className="w-4 h-4 text-indigo-400" />
            <span className="font-bold text-white text-sm">Revisionssicheres Chronologisches Audit-Log</span>
          </div>

          <div className="relative w-full sm:w-72">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchTerm}
              onChange={e => setSearchTerm(e.target.value)}
              placeholder="Filter nach E-Mail, Modul, Aktion..."
              className="w-full pl-8 pr-3 py-1.5 bg-slate-950 border border-slate-800 rounded-lg text-xs text-white focus:outline-none focus:border-indigo-500 font-mono"
            />
          </div>
        </div>

        <div className="overflow-x-auto rounded-xl border border-slate-800">
          <table className="w-full text-left text-xs font-medium text-slate-300">
            <thead className="bg-slate-950 text-slate-400 uppercase font-mono text-[11px] border-b border-slate-800">
              <tr>
                <th className="p-3">Zeitstempel</th>
                <th className="p-3">Benutzer (E-Mail & Rolle)</th>
                <th className="p-3">Mandant</th>
                <th className="p-3">Modul</th>
                <th className="p-3">Aktion</th>
                <th className="p-3">Details & Audit-Note</th>
                <th className="p-3 font-mono text-right">IP-Adresse</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/80 font-mono">
              {filteredLogs.map(log => (
                <tr key={log.id} className="hover:bg-slate-800/50 transition-colors">
                  <td className="p-3 text-slate-400 font-bold whitespace-nowrap">
                    {log.timestamp}
                  </td>

                  <td className="p-3">
                    <div className="font-bold text-white">{log.userEmail}</div>
                    <div className="text-[10px] text-indigo-400">Rolle: {log.userRole}</div>
                  </td>

                  <td className="p-3 text-slate-300 whitespace-nowrap">
                    {log.tenant}
                  </td>

                  <td className="p-3">
                    <span className="px-2 py-0.5 rounded bg-slate-950 border border-slate-800 text-[11px] text-indigo-300 font-bold">
                      {log.module}
                    </span>
                  </td>

                  <td className="p-3 font-bold text-slate-100">
                    {log.action}
                  </td>

                  <td className="p-3 text-slate-400 max-w-xs font-sans text-xs">
                    {log.details}
                  </td>

                  <td className="p-3 text-right text-slate-500 text-[11px]">
                    {log.ipAddress}
                  </td>
                </tr>
              ))}

              {filteredLogs.length === 0 && (
                <tr>
                  <td colSpan={7} className="p-8 text-center text-slate-500 font-mono">
                    Keine Audit-Einträge für diesen Filter gefunden.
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
