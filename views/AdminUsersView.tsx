import React, { useState } from 'react';
import { useKlar, KlarUser, UserRole, Tenant, SsoProvider } from '../services/klarStore';
import { 
  Users, 
  UserPlus, 
  Shield, 
  Eye, 
  Lock, 
  CheckCircle2, 
  Building2, 
  Mail, 
  Key, 
  X, 
  Plus, 
  UserCheck
} from 'lucide-react';

export const AdminUsersView: React.FC = () => {
  const { state, impersonateUser, addSystemUser } = useKlar();
  const { systemUsers } = state;

  const [showAddUserModal, setShowAddUserModal] = useState(false);
  const [newUserName, setNewUserName] = useState('');
  const [newUserEmail, setNewUserEmail] = useState('');
  const [newUserRole, setNewUserRole] = useState<UserRole>('USER');
  const [newUserTitle, setNewUserTitle] = useState('Senior Financial Controller');
  const [newUserTenant, setNewUserTenant] = useState<Tenant>('Smart Grid AG');
  const [newUserSso, setNewUserSso] = useState<SsoProvider>('Microsoft Entra ID');

  const handleAddUserSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newUserName || !newUserEmail) return;

    addSystemUser({
      name: newUserName,
      email: newUserEmail,
      role: newUserRole,
      title: newUserTitle,
      department: 'Finanzen & Controlling',
      tenant: newUserTenant,
      ssoProvider: newUserSso
    });

    setShowAddUserModal(false);
    setNewUserName('');
    setNewUserEmail('');
  };

  return (
    <div className="space-y-6">
      {/* Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-slate-900/80 p-6 rounded-2xl border border-slate-800 shadow-xl">
        <div>
          <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded bg-indigo-950 border border-indigo-800 text-indigo-300 text-xs font-mono font-bold mb-2">
            <Shield className="w-3.5 h-3.5 text-indigo-400" />
            <span>Admin-Modul • Benutzer & RBAC Konfiguration</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-black text-white tracking-tight">
            Benutzerverwaltung & Role-Based Access Control (RBAC)
          </h1>
          <p className="text-xs sm:text-sm text-slate-400 mt-1">
            Rollenrechte, SSO-Zuordnungen & Administrator-Impersonation Selbsttest
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowAddUserModal(true)}
          className="px-4 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs rounded-xl shadow-lg shadow-indigo-600/30 transition-all flex items-center gap-2 active:scale-95"
        >
          <UserPlus className="w-4 h-4" />
          <span>+ Neuen Benutzer Anlegen</span>
        </button>
      </div>

      {/* Users Table */}
      <div className="bg-slate-900/90 border border-slate-800 rounded-2xl overflow-hidden shadow-xl">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs font-medium text-slate-300">
            <thead className="bg-slate-950 text-slate-400 uppercase font-mono text-[11px] border-b border-slate-800">
              <tr>
                <th className="p-3.5">Benutzer Name & E-Mail</th>
                <th className="p-3.5">Titel & Abteilung</th>
                <th className="p-3.5">Mandant</th>
                <th className="p-3.5">SSO Provider</th>
                <th className="p-3.5 text-center">RBAC Rolle</th>
                <th className="p-3.5 text-center">Status</th>
                <th className="p-3.5 text-right">RBAC Selbsttest</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/80">
              {systemUsers.map(u => (
                <tr key={u.id} className="hover:bg-slate-800/50 transition-colors">
                  <td className="p-3.5 font-mono">
                    <div className="font-bold text-white text-sm">{u.name}</div>
                    <div className="text-[11px] text-slate-400">{u.email}</div>
                  </td>

                  <td className="p-3.5">
                    <div className="font-bold text-slate-200">{u.title}</div>
                    <div className="text-[11px] text-slate-500">{u.department}</div>
                  </td>

                  <td className="p-3.5 font-mono text-slate-300">
                    {u.tenant}
                  </td>

                  <td className="p-3.5 font-mono">
                    <span className="px-2.5 py-1 rounded bg-slate-950 border border-slate-800 text-[11px] text-indigo-300 font-bold">
                      {u.ssoProvider}
                    </span>
                  </td>

                  <td className="p-3.5 text-center font-mono">
                    {u.role === 'ADMIN' ? (
                      <span className="px-2.5 py-1 rounded-full bg-indigo-950 text-indigo-300 border border-indigo-800 text-[10px] font-bold inline-flex items-center gap-1">
                        <Shield className="w-3 h-3 text-indigo-400" />
                        ADMIN (Vollzugriff)
                      </span>
                    ) : (
                      <span className="px-2.5 py-1 rounded-full bg-amber-950 text-amber-300 border border-amber-800 text-[10px] font-bold inline-flex items-center gap-1">
                        <UserCheck className="w-3 h-3 text-amber-400" />
                        USER (Controller)
                      </span>
                    )}
                  </td>

                  <td className="p-3.5 text-center font-mono">
                    <span className="px-2 py-0.5 rounded bg-emerald-950 text-emerald-400 border border-emerald-800 text-[10px] font-bold">
                      {u.status}
                    </span>
                  </td>

                  {/* IMPERSONATE / SELF-TEST BUTTON ON EVERY ROW */}
                  <td className="p-3.5 text-right font-mono">
                    <button
                      type="button"
                      onClick={() => impersonateUser(u)}
                      className="px-3 py-1.5 bg-amber-900/60 hover:bg-amber-800 text-amber-200 border border-amber-700/80 rounded-lg text-xs font-bold transition-all inline-flex items-center gap-1.5 active:scale-95"
                      title="Testen Sie die Ansicht dieses Benutzers im User-Panel"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>Als User testen (Impersonate)</span>
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add User Modal */}
      {showAddUserModal && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-md z-50 flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-lg p-6 shadow-2xl relative text-slate-100">
            <div className="flex items-center justify-between pb-4 border-b border-slate-800 mb-4">
              <div className="flex items-center gap-2 font-bold text-base text-white">
                <UserPlus className="w-5 h-5 text-indigo-400" />
                <span>Neuen Systembenutzer anlegen</span>
              </div>
              <button
                type="button"
                onClick={() => setShowAddUserModal(false)}
                className="text-slate-400 hover:text-white p-1 rounded-lg hover:bg-slate-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleAddUserSubmit} className="space-y-4 text-xs">
              <div>
                <label className="block font-semibold text-slate-300 mb-1">Name des Benutzers *</label>
                <input
                  type="text"
                  required
                  value={newUserName}
                  onChange={e => setNewUserName(e.target.value)}
                  placeholder="z.B. Dr. Thomas Huber"
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-xl text-white focus:outline-none focus:border-indigo-500"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-300 mb-1">E-Mail-Adresse *</label>
                <input
                  type="email"
                  required
                  value={newUserEmail}
                  onChange={e => setNewUserEmail(e.target.value)}
                  placeholder="thomas.huber@smartgrid.ch"
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-xl text-white font-mono focus:outline-none focus:border-indigo-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-300 mb-1">Systemrolle (RBAC)</label>
                  <select
                    value={newUserRole}
                    onChange={e => setNewUserRole(e.target.value as UserRole)}
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-xl text-white focus:outline-none focus:border-indigo-500"
                  >
                    <option value="USER">USER (Controller / Kreditorenbuchhaltung)</option>
                    <option value="ADMIN">ADMIN (Administrator Vollzugriff)</option>
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-slate-300 mb-1">Mandant</label>
                  <select
                    value={newUserTenant}
                    onChange={e => setNewUserTenant(e.target.value as Tenant)}
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-xl text-white focus:outline-none focus:border-indigo-500"
                  >
                    <option value="Smart Grid AG">Smart Grid AG</option>
                    <option value="The DigiXy">The DigiXy</option>
                    <option value="AlpenBau Holding AG">AlpenBau Holding AG</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-300 mb-1">Stellentitel</label>
                  <input
                    type="text"
                    value={newUserTitle}
                    onChange={e => setNewUserTitle(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-xl text-white focus:outline-none focus:border-indigo-500"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-300 mb-1">SSO Provider</label>
                  <select
                    value={newUserSso}
                    onChange={e => setNewUserSso(e.target.value as SsoProvider)}
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-xl text-white focus:outline-none focus:border-indigo-500"
                  >
                    <option value="Microsoft Entra ID">Microsoft Entra ID</option>
                    <option value="Google Workspace">Google Workspace</option>
                    <option value="SwissID 2FA">SwissID 2FA</option>
                    <option value="Enterprise SAML 2.0">Enterprise SAML 2.0</option>
                  </select>
                </div>
              </div>

              <div className="pt-3 border-t border-slate-800 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowAddUserModal(false)}
                  className="px-4 py-2 bg-slate-800 text-slate-300 rounded-xl font-bold hover:bg-slate-700"
                >
                  Abbrechen
                </button>

                <button
                  type="submit"
                  className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl font-bold shadow-lg shadow-indigo-600/30"
                >
                  Benutzer Anlegen
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
