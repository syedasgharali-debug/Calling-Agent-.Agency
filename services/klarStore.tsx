import React, { createContext, useContext, useState, useEffect } from 'react';

export type UserRole = 'ADMIN' | 'USER';
export type Tenant = 'Smart Grid AG' | 'The DigiXy' | 'AlpenBau Holding AG';
export type SsoProvider = 'Google Workspace' | 'Microsoft Entra ID' | 'SwissID 2FA' | 'Enterprise SAML 2.0' | 'Direct Password';

export interface KlarUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  title: string;
  department: string;
  tenant: Tenant;
  ssoProvider: SsoProvider;
  status: 'Aktiv' | 'Inaktiv';
  lastLogin: string;
  avatar?: string;
}

export interface InvoiceLineItem {
  itemNo: string;
  description: string;
  qtyPO: number;
  qtyInvoice: number;
  unitPricePO: number;
  unitPriceInvoice: number;
  totalPO: number;
  totalInvoice: number;
  diff: number;
}

export interface Invoice {
  id: string;
  invoiceNumber: string;
  supplierName: string;
  supplierUid: string;
  supplierIban: string;
  poNumber: string;
  grnNumber: string;
  invoiceDate: string;
  dueDate: string;
  poAmount: number;
  grnAmount: number;
  billedAmount: number;
  taxAmount: number; // 8.1% MWST
  discrepancyAmount: number;
  category: 'Preisabweichung' | 'Mengen-/Lieferscheinfehler' | 'MWST 8.1% Fehler' | 'Duplikate/IBAN' | 'Keine Abweichung';
  status: 'APPROVED' | 'FLAGGED' | 'IN_REVIEW' | 'PAID';
  tenant: Tenant;
  scannedBy: string;
  scannedAt: string;
  notes: string;
  lineItems: InvoiceLineItem[];
}

export interface DisputeClaim {
  id: string;
  invoiceId: string;
  invoiceNumber: string;
  supplierName: string;
  supplierUid: string;
  poNumber: string;
  amountDiscrepancy: number;
  status: 'OFFEN' | 'IN_KLÄRUNG' | 'GUTSCHRIFT_ERHALTEN' | 'ABGELEHNT';
  createdAt: string;
  assignedTo: string;
  tenant: Tenant;
  disputeLetter: string;
  history: Array<{ timestamp: string; user: string; action: string; note: string }>;
}

export interface SupplierRisk {
  id: string;
  name: string;
  uid: string;
  iban: string;
  totalInvoices: number;
  totalBilled: number;
  overbillingTotal: number;
  riskLevel: 'Gering' | 'Mittel' | 'Hoch' | 'Kritisch';
  errorRatePercent: number;
  preferredPayTerms: string;
  complianceStatus: 'ISO 27001 zertifiziert' | 'Audit Ausstehend' | 'Gesperrt';
  isBlocked: boolean;
}

export interface AuditLogEntry {
  id: string;
  timestamp: string;
  userEmail: string;
  userRole: UserRole;
  tenant: Tenant;
  module: string;
  action: string;
  details: string;
  ipAddress: string;
}

export interface MonthlyLoss {
  month: string;
  amount: number;
  isCurrentMonth?: boolean;
}

export interface KlarState {
  currentUser: KlarUser;
  isImpersonating: boolean;
  impersonatedRole: UserRole | null;
  invoices: Invoice[];
  claims: DisputeClaim[];
  suppliers: SupplierRisk[];
  monthlyLosses: MonthlyLoss[];
  auditLogs: AuditLogEntry[];
  systemUsers: KlarUser[];
  ssoSettings: {
    googleEnabled: boolean;
    microsoftEnabled: boolean;
    swissIdEnabled: boolean;
    samlEnabled: boolean;
    googleClientId: string;
    microsoftTenantId: string;
    samlEntityId: string;
    geminiApiKey: string;
    sapConnectorActive: boolean;
    abacusConnectorActive: boolean;
  };
}

const LOCAL_STORAGE_KEY = 'klarsolution_prod_state';

// Generate default Swiss dispute letter text based on Swiss OR Art. 82 and MWSTG Art. 26
export function generateSwissDisputeLetter(invoice: {
  invoiceNumber: string;
  supplierName: string;
  poNumber: string;
  billedAmount: number;
  poAmount: number;
  discrepancyAmount: number;
  category: string;
  tenant: string;
}) {
  const dateStr = new Date().toLocaleDateString('de-CH');
  return `FORMELLES REKLAMATIONSSCHREIBEN / MANIFESTATION DER ABWEICHUNG
Gemäss Schweizerischem Obligationenrecht (OR Art. 82) & MWSTG Art. 26

Datum: ${dateStr}
Absender: ${invoice.tenant} – Kreditorenbuchhaltung
Empfänger: ${invoice.supplierName} – Rechnungsabteilung

Betreff: Formelle Beanstandung zur Eingangsrechnung Nr. ${invoice.invoiceNumber} (Bestell-Ref: ${invoice.poNumber})

Sehr geehrte Damen und Herren,

Bei der automatisierten 3-Way-Matching Rechnungsprüfung der KlarSolution Audit Engine für die Firma ${invoice.tenant} wurde eine unzulässige Abweichung festgestellt.

DETAILS DER PRÜFUNG:
• Rechnungs-Nr.: ${invoice.invoiceNumber}
• Bestellrelevante Bestell-Nr.: ${invoice.poNumber}
• Vereinbarter Bestellwert (PO): CHF ${invoice.poAmount.toLocaleString('de-CH', { minimumFractionDigits: 2 })}
• In Rechnung gestellter Betrag: CHF ${invoice.billedAmount.toLocaleString('de-CH', { minimumFractionDigits: 2 })}
• Ungerechtfertigte Mehrforderung: CHF ${invoice.discrepancyAmount.toLocaleString('de-CH', { minimumFractionDigits: 2 })}
• Kategorie der Abweichung: ${invoice.category}

RECHTLICHE UND BETRIEBLICHE REKLAMATION:
Gemäss den Bestimmungen des Schweizerischen Obligationenrechts (OR) verweigern wir die Auszahlung des Mehrbetrags von CHF ${invoice.discrepancyAmount.toLocaleString('de-CH', { minimumFractionDigits: 2 })}. 

FORDRUNG UND NÄCHSTE SCHRITTE:
1. Wir bitten Sie um umgehende Ausstellung einer korrigierten Gutschrift (Gutschriftsanzeige) über CHF ${invoice.discrepancyAmount.toLocaleString('de-CH', { minimumFractionDigits: 2 })} oder die Neuausstellung einer OR-/MWST-konformen Korrekturrechnung.
2. Der unbestrittene Sockelbetrag von CHF ${invoice.poAmount.toLocaleString('de-CH', { minimumFractionDigits: 2 })} verbleibt bis zur Klärung auf Prüfungssperre.

Wir bitten um schriftliche Bestätigung innerhalb von 5 Arbeitstagen.

Freundliche Grüsse
${invoice.tenant}
Digitale Kreditorenbuchhaltung & Revisions-Compliance`;
}

// Initial Data
export const initialDefaultState: KlarState = {
  currentUser: {
    id: 'usr-admin-01',
    name: 'Ali Kazmi',
    email: 'ali.kazmi@smartgrid.ch',
    role: 'ADMIN',
    title: 'Chief Risk & Compliance Officer',
    department: 'Finance & Governance',
    tenant: 'Smart Grid AG',
    ssoProvider: 'Google Workspace',
    status: 'Aktiv',
    lastLogin: 'Heute, 14:15 Uhr'
  },
  isImpersonating: false,
  impersonatedRole: null,
  invoices: [
    {
      id: 'INV-2026-001',
      invoiceNumber: 'RE-88491-SG',
      supplierName: 'Alpiq Energy Solutions AG',
      supplierUid: 'CHE-105.823.119 MWST',
      supplierIban: 'CH93 0076 2011 6238 5291 1',
      poNumber: 'PO-2026-8891',
      grnNumber: 'LS-4491-BG',
      invoiceDate: '2026-10-22',
      dueDate: '2026-11-21',
      poAmount: 12400.00,
      grnAmount: 12400.00,
      billedAmount: 15850.80,
      taxAmount: 1184.28, // 8.1% MWST
      discrepancyAmount: 3450.80,
      category: 'Preisabweichung',
      status: 'FLAGGED',
      tenant: 'Smart Grid AG',
      scannedBy: 'buchhaltung@smartgrid.ch',
      scannedAt: '24.10.2026 09:15',
      notes: 'Preisabweichung auf Position 1 & 2. Billed price exceeds PO threshold by 27.8%.',
      lineItems: [
        {
          itemNo: 'POS-01',
          description: 'Transformator KVA-400 Industrial',
          qtyPO: 2,
          qtyInvoice: 2,
          unitPricePO: 4200.00,
          unitPriceInvoice: 5450.00,
          totalPO: 8400.00,
          totalInvoice: 10900.00,
          diff: 2500.00
        },
        {
          itemNo: 'POS-02',
          description: 'Kabelgarnitur HV-20kV Hochspannung',
          qtyPO: 10,
          qtyInvoice: 10,
          unitPricePO: 400.00,
          unitPriceInvoice: 495.08,
          totalPO: 4000.00,
          totalInvoice: 4950.80,
          diff: 950.80
        }
      ]
    },
    {
      id: 'INV-2026-002',
      invoiceNumber: 'RE-99042-SW',
      supplierName: 'Swisscom B2B AG',
      supplierUid: 'CHE-116.281.829 MWST',
      supplierIban: 'CH21 0900 0000 1520 8912 3',
      poNumber: 'PO-2026-9012',
      grnNumber: 'LS-8812-SC',
      invoiceDate: '2026-10-21',
      dueDate: '2026-11-20',
      poAmount: 4320.00,
      grnAmount: 4320.00,
      billedAmount: 5120.00,
      taxAmount: 800.00,
      discrepancyAmount: 800.00,
      category: 'MWST 8.1% Fehler',
      status: 'FLAGGED',
      tenant: 'Smart Grid AG',
      scannedBy: 'buchhaltung@smartgrid.ch',
      scannedAt: '23.10.2026 16:40',
      notes: 'Fehlerhafte doppelte Erfassung der Mehrwertsteuer (8.1% MWST doppelt aufgeschlagen).',
      lineItems: [
        {
          itemNo: 'POS-01',
          description: 'Enterprise Fiber 10Gbps Sync Sub-Oct 2026',
          qtyPO: 1,
          qtyInvoice: 1,
          unitPricePO: 4320.00,
          unitPriceInvoice: 5120.00,
          totalPO: 4320.00,
          totalInvoice: 5120.00,
          diff: 800.00
        }
      ]
    },
    {
      id: 'INV-2026-003',
      invoiceNumber: 'RE-77120-ABB',
      supplierName: 'ABB Power Grids Switzerland AG',
      supplierUid: 'CHE-101.522.401 MWST',
      supplierIban: 'CH44 0024 0240 1289 9001 0',
      poNumber: 'PO-2026-7734',
      grnNumber: 'LS-3390-AB',
      invoiceDate: '2026-10-20',
      dueDate: '2026-11-19',
      poAmount: 28500.00,
      grnAmount: 28500.00,
      billedAmount: 28500.00,
      taxAmount: 2133.20,
      discrepancyAmount: 0,
      category: 'Keine Abweichung',
      status: 'APPROVED',
      tenant: 'Smart Grid AG',
      scannedBy: 'buchhaltung@smartgrid.ch',
      scannedAt: '22.10.2026 11:05',
      notes: 'Perfekter 3-Way Match. PO, Lieferschein und Rechnung stimmig.',
      lineItems: [
        {
          itemNo: 'POS-01',
          description: 'Schaltanlagen-Steuerung Substation Pro',
          qtyPO: 1,
          qtyInvoice: 1,
          unitPricePO: 28500.00,
          unitPriceInvoice: 28500.00,
          totalPO: 28500.00,
          totalInvoice: 28500.00,
          diff: 0
        }
      ]
    },
    {
      id: 'INV-2026-004',
      invoiceNumber: 'RE-55819-HC',
      supplierName: 'Holcim Schweiz AG',
      supplierUid: 'CHE-105.938.102 MWST',
      supplierIban: 'CH12 0023 5235 9910 2200 4',
      poNumber: 'PO-2026-6102',
      grnNumber: 'LS-1029-HC',
      invoiceDate: '2026-10-18',
      dueDate: '2026-11-17',
      poAmount: 18200.00,
      grnAmount: 14000.00,
      billedAmount: 18200.00,
      taxAmount: 1363.00,
      discrepancyAmount: 4200.00,
      category: 'Mengen-/Lieferscheinfehler',
      status: 'FLAGGED',
      tenant: 'Smart Grid AG',
      scannedBy: 'buchhaltung@smartgrid.ch',
      scannedAt: '20.10.2026 14:10',
      notes: 'Lieferschein zeigt nur 70m3 Geliefert, aber 91m3 abgerechnet. Differenz: 21m3.',
      lineItems: [
        {
          itemNo: 'POS-01',
          description: 'Spezialbeton C30/37 für Netzinfrastruktur',
          qtyPO: 91,
          qtyInvoice: 91,
          unitPricePO: 200.00,
          unitPriceInvoice: 200.00,
          totalPO: 18200.00,
          totalInvoice: 18200.00,
          diff: 4200.00
        }
      ]
    },
    {
      id: 'INV-2026-005',
      invoiceNumber: 'RE-33019-DUP',
      supplierName: 'Alpiq Energy Solutions AG',
      supplierUid: 'CHE-105.823.119 MWST',
      supplierIban: 'CH88 0000 0000 UNBEKANNT',
      poNumber: 'PO-2026-8891',
      grnNumber: 'LS-4491-BG',
      invoiceDate: '2026-10-15',
      dueDate: '2026-11-14',
      poAmount: 12400.00,
      grnAmount: 12400.00,
      billedAmount: 15850.80,
      taxAmount: 1184.28,
      discrepancyAmount: 15850.80,
      category: 'Duplikate/IBAN',
      status: 'FLAGGED',
      tenant: 'Smart Grid AG',
      scannedBy: 'ali.kazmi@smartgrid.ch',
      scannedAt: '18.10.2026 10:00',
      notes: 'Gefährdetes Duplikat. Rechnungsnummer bereits erfasst und abweichende Stamm-IBAN.',
      lineItems: []
    }
  ],
  claims: [
    {
      id: 'REKL-2026-001',
      invoiceId: 'INV-2026-001',
      invoiceNumber: 'RE-88491-SG',
      supplierName: 'Alpiq Energy Solutions AG',
      supplierUid: 'CHE-105.823.119 MWST',
      poNumber: 'PO-2026-8891',
      amountDiscrepancy: 3450.80,
      status: 'OFFEN',
      createdAt: '24.10.2026 09:16',
      assignedTo: 'Kreditorenbuchhaltung',
      tenant: 'Smart Grid AG',
      disputeLetter: generateSwissDisputeLetter({
        invoiceNumber: 'RE-88491-SG',
        supplierName: 'Alpiq Energy Solutions AG',
        poNumber: 'PO-2026-8891',
        billedAmount: 15850.80,
        poAmount: 12400.00,
        discrepancyAmount: 3450.80,
        category: 'Preisabweichung',
        tenant: 'Smart Grid AG'
      }),
      history: [
        {
          timestamp: '24.10.2026 09:16',
          user: 'System Automatisierung',
          action: 'Reklamation Automatisch Erstellt',
          note: 'Anlass: 3-Way-Matching Preisabweichung CHF +3,450.80 erkannt'
        }
      ]
    },
    {
      id: 'REKL-2026-002',
      invoiceId: 'INV-2026-002',
      invoiceNumber: 'RE-99042-SW',
      supplierName: 'Swisscom B2B AG',
      supplierUid: 'CHE-116.281.829 MWST',
      poNumber: 'PO-2026-9012',
      amountDiscrepancy: 800.00,
      status: 'IN_KLÄRUNG',
      createdAt: '23.10.2026 16:42',
      assignedTo: 'buchhaltung@smartgrid.ch',
      tenant: 'Smart Grid AG',
      disputeLetter: generateSwissDisputeLetter({
        invoiceNumber: 'RE-99042-SW',
        supplierName: 'Swisscom B2B AG',
        poNumber: 'PO-2026-9012',
        billedAmount: 5120.00,
        poAmount: 4320.00,
        discrepancyAmount: 800.00,
        category: 'MWST 8.1% Fehler',
        tenant: 'Smart Grid AG'
      }),
      history: [
        {
          timestamp: '23.10.2026 16:42',
          user: 'System Automatisierung',
          action: 'Reklamation Automatisch Erstellt',
          note: 'Anlass: MWST-Berechnungsfehler CHF +800.00'
        },
        {
          timestamp: '24.10.2026 10:20',
          user: 'buchhaltung@smartgrid.ch',
          action: 'Formelles Reklamationsschreiben per E-Mail Versendet',
          note: 'Status auf IN_KLÄRUNG gesetzt'
        }
      ]
    },
    {
      id: 'REKL-2026-003',
      invoiceId: 'INV-2026-004',
      invoiceNumber: 'RE-55819-HC',
      supplierName: 'Holcim Schweiz AG',
      supplierUid: 'CHE-105.938.102 MWST',
      poNumber: 'PO-2026-6102',
      amountDiscrepancy: 4200.00,
      status: 'OFFEN',
      createdAt: '20.10.2026 14:12',
      assignedTo: 'Kreditorenbuchhaltung',
      tenant: 'Smart Grid AG',
      disputeLetter: generateSwissDisputeLetter({
        invoiceNumber: 'RE-55819-HC',
        supplierName: 'Holcim Schweiz AG',
        poNumber: 'PO-2026-6102',
        billedAmount: 18200.00,
        poAmount: 14000.00,
        discrepancyAmount: 4200.00,
        category: 'Mengen-/Lieferscheinfehler',
        tenant: 'Smart Grid AG'
      }),
      history: [
        {
          timestamp: '20.10.2026 14:12',
          user: 'System Automatisierung',
          action: 'Mengenabweichung Lieferschein vs. Rechnung',
          note: 'Reklamation erstellt für Differenz 21m3 Spezialbeton'
        }
      ]
    }
  ],
  suppliers: [
    {
      id: 'sup-01',
      name: 'Alpiq Energy Solutions AG',
      uid: 'CHE-105.823.119 MWST',
      iban: 'CH93 0076 2011 6238 5291 1',
      totalInvoices: 14,
      totalBilled: 184500.00,
      overbillingTotal: 19301.60,
      riskLevel: 'Kritisch',
      errorRatePercent: 21.4,
      preferredPayTerms: '30 Tage netto',
      complianceStatus: 'Audit Ausstehend',
      isBlocked: false
    },
    {
      id: 'sup-02',
      name: 'Swisscom B2B AG',
      uid: 'CHE-116.281.829 MWST',
      iban: 'CH21 0900 0000 1520 8912 3',
      totalInvoices: 38,
      totalBilled: 142000.00,
      overbillingTotal: 2400.00,
      riskLevel: 'Mittel',
      errorRatePercent: 5.2,
      preferredPayTerms: '14 Tage 2% Skonto',
      complianceStatus: 'ISO 27001 zertifiziert',
      isBlocked: false
    },
    {
      id: 'sup-03',
      name: 'ABB Power Grids Switzerland AG',
      uid: 'CHE-101.522.401 MWST',
      iban: 'CH44 0024 0240 1289 9001 0',
      totalInvoices: 29,
      totalBilled: 412000.00,
      overbillingTotal: 0,
      riskLevel: 'Gering',
      errorRatePercent: 0,
      preferredPayTerms: '30 Tage netto',
      complianceStatus: 'ISO 27001 zertifiziert',
      isBlocked: false
    },
    {
      id: 'sup-04',
      name: 'Holcim Schweiz AG',
      uid: 'CHE-105.938.102 MWST',
      iban: 'CH12 0023 5235 9910 2200 4',
      totalInvoices: 18,
      totalBilled: 198000.00,
      overbillingTotal: 8400.00,
      riskLevel: 'Hoch',
      errorRatePercent: 12.8,
      preferredPayTerms: '30 Tage netto',
      complianceStatus: 'ISO 27001 zertifiziert',
      isBlocked: false
    }
  ],
  monthlyLosses: [
    { month: 'Mai', amount: 14200 },
    { month: 'Jun', amount: 18500 },
    { month: 'Jul', amount: 12100 },
    { month: 'Aug', amount: 22800 },
    { month: 'Sep', amount: 19400 },
    { month: 'Okt', amount: 24301.60, isCurrentMonth: true }
  ],
  auditLogs: [
    {
      id: 'log-101',
      timestamp: '24.10.2026 14:15:22',
      userEmail: 'ali.kazmi@smartgrid.ch',
      userRole: 'ADMIN',
      tenant: 'Smart Grid AG',
      module: 'SSO & Authentication',
      action: 'Erfolgreiche Anmeldung via Google Workspace OAuth 2.0',
      details: 'Sitzung initialisiert. Rolle: Administrator (Vollzugriff)',
      ipAddress: '193.134.254.12 (Zürich, CH)'
    },
    {
      id: 'log-102',
      timestamp: '24.10.2026 09:16:04',
      userEmail: 'buchhaltung@smartgrid.ch',
      userRole: 'USER',
      tenant: 'Smart Grid AG',
      module: 'KI-Belegscanner 3.0',
      action: '3-Way-Matching Ausgeführt & Beleg Übernommen',
      details: 'Rechnung RE-88491-SG (Alpiq) gescannt. Preisabweichung CHF +3,450.80 erkannt. Reklamation REKL-2026-001 automatisch angelegt.',
      ipAddress: '193.134.254.18 (Zürich, CH)'
    },
    {
      id: 'log-103',
      timestamp: '23.10.2026 16:42:10',
      userEmail: 'buchhaltung@smartgrid.ch',
      userRole: 'USER',
      tenant: 'Smart Grid AG',
      module: 'Rechnungs-Center',
      action: 'Rechnung als FLAGGED Markiert',
      details: 'Rechnung RE-99042-SW (Swisscom) wegen doppeltem MWST-Ansatz beansprucht.',
      ipAddress: '193.134.254.18 (Zürich, CH)'
    }
  ],
  systemUsers: [
    {
      id: 'usr-01',
      name: 'Ali Kazmi',
      email: 'ali.kazmi@smartgrid.ch',
      role: 'ADMIN',
      title: 'Chief Risk & Compliance Officer',
      department: 'Finance & Compliance',
      tenant: 'Smart Grid AG',
      ssoProvider: 'Google Workspace',
      status: 'Aktiv',
      lastLogin: '24.10.2026 14:15'
    },
    {
      id: 'usr-02',
      name: 'Sabine Meier',
      email: 'buchhaltung@smartgrid.ch',
      role: 'USER',
      title: 'Leitung Kreditorenbuchhaltung',
      department: 'Finance & Accounting',
      tenant: 'Smart Grid AG',
      ssoProvider: 'Microsoft Entra ID',
      status: 'Aktiv',
      lastLogin: '24.10.2026 09:10'
    },
    {
      id: 'usr-03',
      name: 'Markus Vogel',
      email: 'controller@digixy.ch',
      role: 'USER',
      title: 'Senior Financial Controller',
      department: 'Controlling',
      tenant: 'The DigiXy',
      ssoProvider: 'SwissID 2FA',
      status: 'Aktiv',
      lastLogin: '22.10.2026 11:30'
    },
    {
      id: 'usr-04',
      name: 'Beat Oberholzer',
      email: 'admin@alpenbau.ch',
      role: 'ADMIN',
      title: 'IT Director & Security Admin',
      department: 'IT Infrastructure',
      tenant: 'AlpenBau Holding AG',
      ssoProvider: 'Enterprise SAML 2.0',
      status: 'Aktiv',
      lastLogin: '20.10.2026 15:45'
    }
  ],
  ssoSettings: {
    googleEnabled: true,
    microsoftEnabled: true,
    swissIdEnabled: true,
    samlEnabled: true,
    googleClientId: 'klarsolution-workspace-auth.apps.googleusercontent.com',
    microsoftTenantId: '7f918231-smartgrid-entra-id-sec',
    samlEntityId: 'https://idp.smartgrid.ch/saml2/metadata',
    geminiApiKey: process.env.GEMINI_API_KEY || 'AIzaSy_KLARSOLUTION_LIVE_OCR_KEY',
    sapConnectorActive: true,
    abacusConnectorActive: true
  }
};

interface KlarContextType {
  state: KlarState;
  effectiveRole: UserRole;
  login: (email: string, role: UserRole, tenant: Tenant, provider: SsoProvider, name?: string) => void;
  logout: () => void;
  toggleImpersonationMode: (targetRole?: UserRole) => void;
  impersonateUser: (user: KlarUser) => void;
  stopImpersonating: () => void;
  addInvoice: (invoiceData: Partial<Invoice>) => void;
  updateInvoiceStatus: (id: string, newStatus: 'APPROVED' | 'FLAGGED' | 'IN_REVIEW' | 'PAID', note?: string) => void;
  updateClaimStatus: (claimId: string, newStatus: DisputeClaim['status'], note?: string) => void;
  toggleSupplierBlock: (supplierId: string) => void;
  addAuditLog: (module: string, action: string, details: string) => void;
  resetDatabase: () => void;
  addSystemUser: (newUser: Partial<KlarUser>) => void;
  updateSsoSettings: (settings: Partial<KlarState['ssoSettings']>) => void;
}

const KlarContext = createContext<KlarContextType | undefined>(undefined);

export const KlarProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, setState] = useState<KlarState>(() => {
    try {
      const saved = localStorage.getItem(LOCAL_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed && parsed.currentUser && parsed.invoices) {
          return parsed;
        }
      }
    } catch (e) {
      console.warn('Failed to load KlarSolution state from localStorage:', e);
    }
    return initialDefaultState;
  });

  // Save to localStorage on state change
  useEffect(() => {
    try {
      localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(state));
    } catch (e) {
      console.warn('Failed to persist KlarSolution state:', e);
    }
  }, [state]);

  // Compute effective role based on impersonation mode
  const effectiveRole: UserRole = state.isImpersonating && state.impersonatedRole
    ? state.impersonatedRole
    : state.currentUser.role;

  // Add audit log helper
  const addAuditLogInternal = (currentState: KlarState, module: string, action: string, details: string): AuditLogEntry[] => {
    const newEntry: AuditLogEntry = {
      id: `log-${Date.now()}`,
      timestamp: new Date().toLocaleString('de-CH'),
      userEmail: currentState.currentUser.email,
      userRole: currentState.currentUser.role,
      tenant: currentState.currentUser.tenant,
      module,
      action,
      details,
      ipAddress: '193.134.254.12 (Zürich, CH)'
    };
    return [newEntry, ...currentState.auditLogs];
  };

  const addAuditLog = (module: string, action: string, details: string) => {
    setState(prev => ({
      ...prev,
      auditLogs: addAuditLogInternal(prev, module, action, details)
    }));
  };

  const login = (email: string, role: UserRole, tenant: Tenant, provider: SsoProvider, name?: string) => {
    setState(prev => {
      const userDisplayName = name || (email.split('@')[0].replace('.', ' ').toUpperCase());
      const updatedUser: KlarUser = {
        id: `usr-${Date.now()}`,
        name: userDisplayName,
        email,
        role,
        title: role === 'ADMIN' ? 'Compliance Administrator' : 'Kreditoren-Controller',
        department: 'Finanzwesen',
        tenant,
        ssoProvider: provider,
        status: 'Aktiv',
        lastLogin: 'Jetzt (Live)'
      };

      const updatedLogs = addAuditLogInternal(
        { ...prev, currentUser: updatedUser },
        'SSO & Login',
        `Authentifizierung via ${provider}`,
        `Benutzer ${email} angemeldet als ${role} für Mandant ${tenant}`
      );

      return {
        ...prev,
        currentUser: updatedUser,
        isImpersonating: false,
        impersonatedRole: null,
        auditLogs: updatedLogs
      };
    });
  };

  const logout = () => {
    setState(prev => {
      const updatedLogs = addAuditLogInternal(
        prev,
        'SSO & Login',
        'Abmeldung',
        `Benutzer ${prev.currentUser.email} hat sich abgemeldet`
      );
      return {
        ...prev,
        isImpersonating: false,
        impersonatedRole: null,
        auditLogs: updatedLogs
      };
    });
  };

  const toggleImpersonationMode = (targetRole?: UserRole) => {
    setState(prev => {
      if (prev.currentUser.role !== 'ADMIN') return prev; // Only admin can switch modes

      const nextImpersonating = targetRole ? true : !prev.isImpersonating;
      const nextRole: UserRole | null = nextImpersonating ? (targetRole || 'USER') : null;

      const actionText = nextImpersonating
        ? `Rolle gewechselt zu Testansicht (${nextRole})`
        : 'Rolle zurückgesetzt auf ADMIN (Vollzugriff)';

      const updatedLogs = addAuditLogInternal(
        prev,
        'RBAC & Self-Test',
        'Impersonation Mode Toggled',
        actionText
      );

      return {
        ...prev,
        isImpersonating: nextImpersonating,
        impersonatedRole: nextRole,
        auditLogs: updatedLogs
      };
    });
  };

  const impersonateUser = (targetUser: KlarUser) => {
    setState(prev => {
      if (prev.currentUser.role !== 'ADMIN') return prev;

      const updatedLogs = addAuditLogInternal(
        prev,
        'RBAC & Impersonation',
        `Benutzer-Impersonation gestartet`,
        `Admin testet Ansicht von ${targetUser.email} (Rolle: ${targetUser.role}, Mandant: ${targetUser.tenant})`
      );

      return {
        ...prev,
        isImpersonating: true,
        impersonatedRole: targetUser.role,
        auditLogs: updatedLogs
      };
    });
  };

  const stopImpersonating = () => {
    setState(prev => ({
      ...prev,
      isImpersonating: false,
      impersonatedRole: null
    }));
  };

  // Recalculate monthly losses dynamically based on invoices
  const recalculateMonthlyLosses = (invoices: Invoice[]): MonthlyLoss[] => {
    const currentMonthLoss = invoices
      .filter(inv => inv.status === 'FLAGGED' || inv.status === 'IN_REVIEW')
      .reduce((sum, inv) => sum + Math.max(0, inv.discrepancyAmount), 0);

    return [
      { month: 'Mai', amount: 14200 },
      { month: 'Jun', amount: 18500 },
      { month: 'Jul', amount: 12100 },
      { month: 'Aug', amount: 22800 },
      { month: 'Sep', amount: 19400 },
      { month: 'Okt', amount: currentMonthLoss > 0 ? currentMonthLoss : 15850.80, isCurrentMonth: true }
    ];
  };

  const addInvoice = (invoiceData: Partial<Invoice>) => {
    setState(prev => {
      const id = `INV-2026-${String(prev.invoices.length + 1).padStart(3, '0')}`;
      const poAmt = invoiceData.poAmount || 0;
      const billedAmt = invoiceData.billedAmount || 0;
      const grnAmt = invoiceData.grnAmount || poAmt;
      const discAmt = Math.max(0, billedAmt - poAmt);
      const isFlagged = discAmt > 0 || invoiceData.status === 'FLAGGED';

      const newInvoice: Invoice = {
        id,
        invoiceNumber: invoiceData.invoiceNumber || `RE-${Math.floor(10000 + Math.random() * 90000)}`,
        supplierName: invoiceData.supplierName || 'Lieferant Schweiz AG',
        supplierUid: invoiceData.supplierUid || 'CHE-100.000.000 MWST',
        supplierIban: invoiceData.supplierIban || 'CH93 0000 0000 0000 0000 0',
        poNumber: invoiceData.poNumber || `PO-2026-${Math.floor(1000 + Math.random() * 9000)}`,
        grnNumber: invoiceData.grnNumber || `LS-${Math.floor(1000 + Math.random() * 9000)}`,
        invoiceDate: invoiceData.invoiceDate || new Date().toISOString().split('T')[0],
        dueDate: invoiceData.dueDate || new Date(Date.now() + 30 * 86400000).toISOString().split('T')[0],
        poAmount: poAmt,
        grnAmount: grnAmt,
        billedAmount: billedAmt,
        taxAmount: Number((billedAmt * 0.081).toFixed(2)),
        discrepancyAmount: discAmt,
        category: invoiceData.category || (discAmt > 0 ? 'Preisabweichung' : 'Keine Abweichung'),
        status: isFlagged ? 'FLAGGED' : (invoiceData.status || 'APPROVED'),
        tenant: prev.currentUser.tenant,
        scannedBy: prev.currentUser.email,
        scannedAt: new Date().toLocaleString('de-CH'),
        notes: invoiceData.notes || 'Erfasst über Belegscanner / Manuelle Eingabe',
        lineItems: invoiceData.lineItems || []
      };

      const updatedInvoices = [newInvoice, ...prev.invoices];

      // Auto-create claim if flagged
      let updatedClaims = [...prev.claims];
      if (isFlagged) {
        const claimId = `REKL-2026-${String(prev.claims.length + 1).padStart(3, '0')}`;
        const newClaim: DisputeClaim = {
          id: claimId,
          invoiceId: newInvoice.id,
          invoiceNumber: newInvoice.invoiceNumber,
          supplierName: newInvoice.supplierName,
          supplierUid: newInvoice.supplierUid,
          poNumber: newInvoice.poNumber,
          amountDiscrepancy: discAmt,
          status: 'OFFEN',
          createdAt: new Date().toLocaleString('de-CH'),
          assignedTo: prev.currentUser.email,
          tenant: prev.currentUser.tenant,
          disputeLetter: generateSwissDisputeLetter({
            invoiceNumber: newInvoice.invoiceNumber,
            supplierName: newInvoice.supplierName,
            poNumber: newInvoice.poNumber,
            billedAmount: newInvoice.billedAmount,
            poAmount: newInvoice.poAmount,
            discrepancyAmount: discAmt,
            category: newInvoice.category,
            tenant: prev.currentUser.tenant
          }),
          history: [
            {
              timestamp: new Date().toLocaleString('de-CH'),
              user: prev.currentUser.email,
              action: 'Reklamation Automatisch Erstellt',
              note: `3-Way Matching Abweichung CHF +${discAmt.toLocaleString('de-CH')} erfasst.`
            }
          ]
        };
        updatedClaims = [newClaim, ...updatedClaims];
      }

      // Update supplier metrics
      const updatedSuppliers = prev.suppliers.map(sup => {
        if (sup.name.toLowerCase() === newInvoice.supplierName.toLowerCase()) {
          const newOverbilling = sup.overbillingTotal + discAmt;
          const newTotalBilled = sup.totalBilled + billedAmt;
          const newInvoicesCount = sup.totalInvoices + 1;
          let newRiskLevel: SupplierRisk['riskLevel'] = sup.riskLevel;
          if (newOverbilling > 15000) newRiskLevel = 'Kritisch';
          else if (newOverbilling > 5000) newRiskLevel = 'Hoch';
          else if (newOverbilling > 1000) newRiskLevel = 'Mittel';

          return {
            ...sup,
            totalInvoices: newInvoicesCount,
            totalBilled: newTotalBilled,
            overbillingTotal: newOverbilling,
            riskLevel: newRiskLevel,
            errorRatePercent: Number(((newOverbilling / (newTotalBilled || 1)) * 100).toFixed(1))
          };
        }
        return sup;
      });

      const updatedLosses = recalculateMonthlyLosses(updatedInvoices);

      const updatedLogs = addAuditLogInternal(
        prev,
        'KI-Belegscanner & Rechnungs-Center',
        'Neue Eingangsrechnung Erfasst',
        `Rechnung ${newInvoice.invoiceNumber} (${newInvoice.supplierName}) verarbeitet. Billed: CHF ${billedAmt}, Diff: CHF ${discAmt}. Status: ${newInvoice.status}`
      );

      return {
        ...prev,
        invoices: updatedInvoices,
        claims: updatedClaims,
        suppliers: updatedSuppliers,
        monthlyLosses: updatedLosses,
        auditLogs: updatedLogs
      };
    });
  };

  const updateInvoiceStatus = (id: string, newStatus: 'APPROVED' | 'FLAGGED' | 'IN_REVIEW' | 'PAID', note?: string) => {
    setState(prev => {
      const updatedInvoices = prev.invoices.map(inv => {
        if (inv.id === id) {
          return {
            ...inv,
            status: newStatus,
            notes: note ? `${inv.notes} | Update: ${note}` : inv.notes
          };
        }
        return inv;
      });

      const updatedLosses = recalculateMonthlyLosses(updatedInvoices);

      const targetInv = prev.invoices.find(i => i.id === id);
      const updatedLogs = addAuditLogInternal(
        prev,
        'Rechnungs-Center',
        `Rechnungsstatus geändert auf ${newStatus}`,
        `Rechnung ID ${id} (${targetInv?.invoiceNumber || ''}) auf ${newStatus} gesetzt. ${note || ''}`
      );

      return {
        ...prev,
        invoices: updatedInvoices,
        monthlyLosses: updatedLosses,
        auditLogs: updatedLogs
      };
    });
  };

  const updateClaimStatus = (claimId: string, newStatus: DisputeClaim['status'], note?: string) => {
    setState(prev => {
      const updatedClaims = prev.claims.map(claim => {
        if (claim.id === claimId) {
          return {
            ...claim,
            status: newStatus,
            history: [
              ...claim.history,
              {
                timestamp: new Date().toLocaleString('de-CH'),
                user: prev.currentUser.email,
                action: `Status geändert auf ${newStatus}`,
                note: note || 'Statusaktualisierung'
              }
            ]
          };
        }
        return claim;
      });

      const updatedLogs = addAuditLogInternal(
        prev,
        'Reklamations-Hub',
        `Reklamation Status: ${newStatus}`,
        `Claim ${claimId} aktualisiert auf ${newStatus}.`
      );

      return {
        ...prev,
        claims: updatedClaims,
        auditLogs: updatedLogs
      };
    });
  };

  const toggleSupplierBlock = (supplierId: string) => {
    setState(prev => {
      const updatedSuppliers = prev.suppliers.map(sup => {
        if (sup.id === supplierId) {
          const nextBlocked = !sup.isBlocked;
          return {
            ...sup,
            isBlocked: nextBlocked,
            complianceStatus: (nextBlocked ? 'Gesperrt' : 'ISO 27001 zertifiziert') as SupplierRisk['complianceStatus']
          };
        }
        return sup;
      });

      const supName = prev.suppliers.find(s => s.id === supplierId)?.name || supplierId;
      const updatedLogs = addAuditLogInternal(
        prev,
        'Lieferanten-Risiko',
        'Lieferanten-Sperre Toggled',
        `Lieferant ${supName} Status geändert.`
      );

      return {
        ...prev,
        suppliers: updatedSuppliers,
        auditLogs: updatedLogs
      };
    });
  };

  const addSystemUser = (newUser: Partial<KlarUser>) => {
    setState(prev => {
      const userObj: KlarUser = {
        id: `usr-${Date.now()}`,
        name: newUser.name || 'Neuer Benutzer',
        email: newUser.email || 'user@smartgrid.ch',
        role: newUser.role || 'USER',
        title: newUser.title || 'Kreditoren-Sachbearbeiter',
        department: newUser.department || 'Finanzen',
        tenant: newUser.tenant || prev.currentUser.tenant,
        ssoProvider: newUser.ssoProvider || 'Microsoft Entra ID',
        status: 'Aktiv',
        lastLogin: 'Nie'
      };

      const updatedUsers = [...prev.systemUsers, userObj];
      const updatedLogs = addAuditLogInternal(
        prev,
        'Benutzer & RBAC',
        'Neuer Benutzer angelegt',
        `${userObj.email} als ${userObj.role} hinzugefügt.`
      );

      return {
        ...prev,
        systemUsers: updatedUsers,
        auditLogs: updatedLogs
      };
    });
  };

  const updateSsoSettings = (settings: Partial<KlarState['ssoSettings']>) => {
    setState(prev => ({
      ...prev,
      ssoSettings: { ...prev.ssoSettings, ...settings }
    }));
  };

  const resetDatabase = () => {
    try {
      localStorage.removeItem(LOCAL_STORAGE_KEY);
    } catch (e) {}
    setState(initialDefaultState);
  };

  return (
    <KlarContext.Provider
      value={{
        state,
        effectiveRole,
        login,
        logout,
        toggleImpersonationMode,
        impersonateUser,
        stopImpersonating,
        addInvoice,
        updateInvoiceStatus,
        updateClaimStatus,
        toggleSupplierBlock,
        addAuditLog,
        resetDatabase,
        addSystemUser,
        updateSsoSettings
      }}
    >
      {children}
    </KlarContext.Provider>
  );
};

export const useKlar = () => {
  const context = useContext(KlarContext);
  if (!context) {
    throw new Error('useKlar must be used within a KlarProvider');
  }
  return context;
};
