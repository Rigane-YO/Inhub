import React, { useState, useEffect, useMemo } from 'react';
import {
  collection,
  onSnapshot,
  query,
  where,
  addDoc,
  deleteDoc,
  doc,
  limit,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import { useAuth } from './App';
import {
  AcademicRecord,
  AdminRequest,
  AdminRequestType,
  FeeType,
  PaymentMethod,
  PaymentRecord,
} from './types';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Award,
  FileCheck2,
  Wallet,
  Plus,
  Printer,
  CheckCircle2,
  Clock,
  XCircle,
  AlertCircle,
  X,
  Trash2,
  Smartphone,
  Building2,
} from 'lucide-react';
import { cn, formatAriary, generateReference, safeFormatDate } from './utils';

type TabId = 'grades' | 'requests' | 'payments';

const REQUEST_TYPE_LABELS: Record<AdminRequestType, string> = {
  inscription: 'Inscription / Réinscription',
  accuse_reception: 'Accusé de réception',
  convocation: "Convocation d'examen",
  releve_notes: 'Relevé de notes officiel',
  attestation: 'Attestation de scolarité',
};

const REQUEST_STATUS_STYLES: Record<
  AdminRequest['status'],
  { label: string; className: string; icon: React.ComponentType<{ size?: number }> }
> = {
  en_attente: {
    label: 'En attente',
    className: 'bg-amber-50 text-amber-700 border-amber-200',
    icon: Clock,
  },
  en_cours: {
    label: 'En cours',
    className: 'bg-blue-50 text-blue-700 border-blue-200',
    icon: Clock,
  },
  valide: {
    label: 'Validé',
    className: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    icon: CheckCircle2,
  },
  rejete: {
    label: 'Rejeté',
    className: 'bg-rose-50 text-rose-700 border-rose-200',
    icon: XCircle,
  },
};

const FEE_TYPE_LABELS: Record<FeeType, string> = {
  ec: "Frais d'EC (Élément Constitutif)",
  droit_examen: "Droit d'examen",
  reinscription: 'Droit de réinscription',
  bibliotheque: 'Carte bibliothèque',
};

const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  mvola: 'MVola (Telma)',
  orange_money: 'Orange Money',
  airtel_money: 'Airtel Money',
  virement: 'Virement bancaire',
};

const PAYMENT_STATUS_STYLES: Record<
  PaymentRecord['status'],
  { label: string; className: string }
> = {
  en_attente: { label: 'Vérification', className: 'bg-amber-50 text-amber-700 border-amber-200' },
  confirme: { label: 'Confirmé', className: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  rejete: { label: 'Rejeté', className: 'bg-rose-50 text-rose-700 border-rose-200' },
};

export const ServicesPage = () => {
  const { profile } = useAuth();
  const [activeTab, setActiveTab] = useState<TabId>('grades');
  const [records, setRecords] = useState<AcademicRecord[]>([]);
  const [requests, setRequests] = useState<AdminRequest[]>([]);
  const [payments, setPayments] = useState<PaymentRecord[]>([]);
  const [isRequestModalOpen, setIsRequestModalOpen] = useState(false);
  const [isPaymentModalOpen, setIsPaymentModalOpen] = useState(false);

  useEffect(() => {
    if (!profile) return;

    const unsubRecords = onSnapshot(
      query(
        collection(db, 'academic_records'),
        where('studentId', '==', profile.uid),
        limit(100)
      ),
      (snap) => {
        const list = snap.docs.map(
          (d) => ({ id: d.id, ...d.data() } as AcademicRecord)
        );
        list.sort(
          (a, b) =>
            new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
        );
        setRecords(list);
      },
      (error) => handleFirestoreError(error, OperationType.LIST, 'academic_records')
    );

    const unsubRequests = onSnapshot(
      query(
        collection(db, 'admin_requests'),
        where('userId', '==', profile.uid),
        limit(50)
      ),
      (snap) => {
        const list = snap.docs.map(
          (d) => ({ id: d.id, ...d.data() } as AdminRequest)
        );
        list.sort(
          (a, b) =>
            new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
        );
        setRequests(list);
      },
      (error) => handleFirestoreError(error, OperationType.LIST, 'admin_requests')
    );

    const unsubPayments = onSnapshot(
      query(
        collection(db, 'payments'),
        where('userId', '==', profile.uid),
        limit(50)
      ),
      (snap) => {
        const list = snap.docs.map(
          (d) => ({ id: d.id, ...d.data() } as PaymentRecord)
        );
        list.sort(
          (a, b) =>
            new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
        );
        setPayments(list);
      },
      (error) => handleFirestoreError(error, OperationType.LIST, 'payments')
    );

    return () => {
      unsubRecords();
      unsubRequests();
      unsubPayments();
    };
  }, [profile]);

  const stats = useMemo(() => {
    const totalCredits = records.reduce(
      (sum, r) => (r.status === 'valide' ? sum + (r.credits || 0) : sum),
      0
    );
    const weightedSum = records.reduce(
      (sum, r) => sum + (r.grade || 0) * Math.max(1, r.credits || 1),
      0
    );
    const weightTotal = records.reduce(
      (sum, r) => sum + Math.max(1, r.credits || 1),
      0
    );
    const gpa = weightTotal > 0 ? weightedSum / weightTotal : null;
    const confirmedTotal = payments
      .filter((p) => p.status === 'confirme')
      .reduce((sum, p) => sum + (p.amountAriary || 0), 0);

    return { totalCredits, gpa, confirmedTotal };
  }, [records, payments]);

  const handleCancelRequest = async (reqId: string) => {
    try {
      await deleteDoc(doc(db, 'admin_requests', reqId));
    } catch (err) {
      console.error(err);
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 no-print">
        <div>
          <h2 className="text-3xl font-bold text-slate-900">Scolarité & Paiements</h2>
          <p className="text-slate-500 mt-1">
            Consultez vos résultats, effectuez vos démarches et payez vos droits sans file d'attente.
          </p>
        </div>
        <div className="flex gap-2.5 flex-wrap">
          {activeTab === 'grades' && records.length > 0 && (
            <button
              onClick={() => window.print()}
              className="flex items-center gap-2 bg-white border border-slate-200 text-slate-700 px-4 py-2.5 rounded-2xl font-bold hover:bg-slate-50 text-sm"
            >
              <Printer size={17} />
              Imprimer relevé
            </button>
          )}
          {activeTab === 'requests' && (
            <button
              onClick={() => setIsRequestModalOpen(true)}
              className="flex items-center gap-2 bg-emerald-600 text-white px-5 py-2.5 rounded-2xl font-bold hover:bg-emerald-700 shadow-lg shadow-emerald-200/70 text-sm"
            >
              <Plus size={18} />
              Nouvelle démarche
            </button>
          )}
          {activeTab === 'payments' && (
            <button
              onClick={() => setIsPaymentModalOpen(true)}
              className="flex items-center gap-2 bg-emerald-600 text-white px-5 py-2.5 rounded-2xl font-bold hover:bg-emerald-700 shadow-lg shadow-emerald-200/70 text-sm"
            >
              <Plus size={18} />
              Déclarer un paiement
            </button>
          )}
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 no-print">
        <div className="bg-white rounded-3xl border border-slate-200 p-5 flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center flex-shrink-0">
            <Award size={24} />
          </div>
          <div>
            <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
              Moyenne générale
            </p>
            <p className="text-2xl font-bold text-slate-900">
              {stats.gpa !== null ? `${stats.gpa.toFixed(2)} / 20` : '—'}
            </p>
          </div>
        </div>
        <div className="bg-white rounded-3xl border border-slate-200 p-5 flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center flex-shrink-0">
            <FileCheck2 size={24} />
          </div>
          <div>
            <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
              Crédits validés
            </p>
            <p className="text-2xl font-bold text-slate-900">{stats.totalCredits} ECTS</p>
          </div>
        </div>
        <div className="bg-white rounded-3xl border border-slate-200 p-5 flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center flex-shrink-0">
            <Wallet size={24} />
          </div>
          <div>
            <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
              Droits confirmés
            </p>
            <p className="text-2xl font-bold text-slate-900">
              {formatAriary(stats.confirmedTotal)}
            </p>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3 no-print">
        {([
          { id: 'grades', label: 'Mes notes & résultats', icon: Award },
          { id: 'requests', label: `Démarches en ligne (${requests.length})`, icon: FileCheck2 },
          { id: 'payments', label: `Paiements MGA (${payments.length})`, icon: Wallet },
        ] as const).map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={cn(
              'flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold transition-all',
              activeTab === tab.id
                ? 'bg-emerald-600 text-white shadow-sm'
                : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
            )}
          >
            <tab.icon size={16} />
            {tab.label}
          </button>
        ))}
      </div>

      {/* Tab Content */}
      {activeTab === 'grades' && (
        <div className="bg-white rounded-3xl border border-slate-200 overflow-hidden">
          <div className="p-6 border-b border-slate-100 flex flex-wrap items-center justify-between gap-4">
            <div>
              <h3 className="text-lg font-bold text-slate-900">
                Relevé académique — {profile?.displayName}
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                {profile?.major || 'Filière non renseignée'} • {profile?.level || 'Niveau —'}
                {profile?.studentId ? ` • Matricule : ${profile.studentId}` : ''}
              </p>
            </div>
            {stats.gpa !== null && (
              <span className="px-4 py-1.5 rounded-xl bg-emerald-50 text-emerald-700 text-sm font-bold border border-emerald-100">
                Moyenne : {stats.gpa.toFixed(2)} / 20
              </span>
            )}
          </div>

          {records.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 text-slate-500 text-xs uppercase tracking-wider">
                  <tr>
                    <th className="px-6 py-3.5 text-left font-bold">Code</th>
                    <th className="px-6 py-3.5 text-left font-bold">Matière / EC</th>
                    <th className="px-6 py-3.5 text-left font-bold">Semestre</th>
                    <th className="px-6 py-3.5 text-right font-bold">Note</th>
                    <th className="px-6 py-3.5 text-right font-bold">Crédits</th>
                    <th className="px-6 py-3.5 text-left font-bold">Statut</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {records.map((rec) => (
                    <tr key={rec.id} className="hover:bg-slate-50/70">
                      <td className="px-6 py-4 font-mono text-xs font-bold text-slate-600">
                        {rec.courseCode}
                      </td>
                      <td className="px-6 py-4 font-semibold text-slate-900">
                        {rec.courseTitle}
                        {rec.academicYear && (
                          <span className="block text-[11px] font-normal text-slate-400">
                            {rec.academicYear}
                          </span>
                        )}
                      </td>
                      <td className="px-6 py-4 text-slate-600">
                        {rec.semester}
                        {rec.level ? ` (${rec.level})` : ''}
                      </td>
                      <td className="px-6 py-4 text-right font-bold text-slate-900">
                        {Number(rec.grade).toFixed(2)} / 20
                      </td>
                      <td className="px-6 py-4 text-right text-slate-600">{rec.credits}</td>
                      <td className="px-6 py-4">
                        <span
                          className={cn(
                            'px-2.5 py-1 rounded-lg text-[11px] font-bold uppercase tracking-wider border',
                            rec.status === 'valide'
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              : rec.status === 'ajourne'
                              ? 'bg-rose-50 text-rose-700 border-rose-200'
                              : 'bg-blue-50 text-blue-700 border-blue-200'
                          )}
                        >
                          {rec.status === 'valide'
                            ? 'Validé'
                            : rec.status === 'ajourne'
                            ? 'Ajourné'
                            : 'En cours'}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="py-16 text-center px-6">
              <Award size={40} className="text-slate-300 mx-auto mb-3" />
              <p className="text-slate-600 font-semibold">Aucun résultat publié pour le moment.</p>
              <p className="text-xs text-slate-400 mt-1">
                Vos notes d'examens s'afficheront ici dès leur publication par les enseignants ou la scolarité.
              </p>
            </div>
          )}
        </div>
      )}

      {activeTab === 'requests' && (
        <div className="space-y-4">
          {requests.length > 0 ? (
            requests.map((req) => {
              const statusMeta = REQUEST_STATUS_STYLES[req.status];
              const StatusIcon = statusMeta.icon;
              return (
                <div
                  key={req.id}
                  className="bg-white rounded-3xl border border-slate-200 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="space-y-1.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-bold text-slate-500 bg-slate-100 px-2.5 py-1 rounded-lg">
                        {req.referenceNumber}
                      </span>
                      <span
                        className={cn(
                          'inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold uppercase tracking-wider border',
                          statusMeta.className
                        )}
                      >
                        <StatusIcon size={12} />
                        {statusMeta.label}
                      </span>
                    </div>
                    <h4 className="text-lg font-bold text-slate-900">
                      {REQUEST_TYPE_LABELS[req.type]}
                    </h4>
                    <p className="text-xs text-slate-500">
                      {req.major || 'Filière non précisée'} • {req.level || 'Niveau —'} •{' '}
                      Demandé le {safeFormatDate(req.createdAt, 'dd MMM yyyy à HH:mm')}
                    </p>
                    {req.notes && (
                      <p className="text-sm text-slate-600 pt-1">{req.notes}</p>
                    )}
                    {req.responseNote && (
                      <div className="mt-2 p-3 bg-emerald-50/80 border border-emerald-100 rounded-xl text-xs text-emerald-900">
                        <span className="font-bold">Réponse scolarité : </span>
                        {req.responseNote}
                      </div>
                    )}
                  </div>
                  {req.status === 'en_attente' && (
                    <button
                      onClick={() => handleCancelRequest(req.id)}
                      className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-rose-600 hover:bg-rose-50 rounded-xl transition-colors self-start sm:self-center"
                    >
                      <Trash2 size={14} />
                      Annuler
                    </button>
                  )}
                </div>
              );
            })
          ) : (
            <div className="bg-white rounded-3xl border border-dashed border-slate-300 py-16 text-center px-6">
              <FileCheck2 size={40} className="text-slate-300 mx-auto mb-3" />
              <p className="text-slate-600 font-semibold">Aucune démarche en cours.</p>
              <p className="text-xs text-slate-400 mt-1 mb-5">
                Demandez votre inscription, convocation, accusé de réception ou relevé de notes en ligne.
              </p>
              <button
                onClick={() => setIsRequestModalOpen(true)}
                className="inline-flex items-center gap-2 bg-emerald-600 text-white px-5 py-2.5 rounded-xl font-bold text-sm hover:bg-emerald-700"
              >
                <Plus size={16} />
                Faire une demande
              </button>
            </div>
          )}
        </div>
      )}

      {activeTab === 'payments' && (
        <div className="space-y-4">
          {payments.length > 0 ? (
            payments.map((pay) => {
              const statusMeta = PAYMENT_STATUS_STYLES[pay.status];
              return (
                <div
                  key={pay.id}
                  className="bg-white rounded-3xl border border-slate-200 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-bold text-slate-500 bg-slate-100 px-2.5 py-1 rounded-lg">
                        {pay.receiptNumber}
                      </span>
                      <span
                        className={cn(
                          'px-2.5 py-1 rounded-lg text-[11px] font-bold uppercase tracking-wider border',
                          statusMeta.className
                        )}
                      >
                        {statusMeta.label}
                      </span>
                    </div>
                    <h4 className="text-lg font-bold text-slate-900">{pay.label}</h4>
                    <p className="text-xs text-slate-500 flex flex-wrap items-center gap-2">
                      <span>{FEE_TYPE_LABELS[pay.feeType]}</span>
                      <span>•</span>
                      <span className="inline-flex items-center gap-1">
                        {pay.method === 'virement' ? (
                          <Building2 size={12} />
                        ) : (
                          <Smartphone size={12} />
                        )}
                        {PAYMENT_METHOD_LABELS[pay.method]} ({pay.phoneOrRef})
                      </span>
                      <span>•</span>
                      <span>{safeFormatDate(pay.createdAt, 'dd MMM yyyy')}</span>
                    </p>
                  </div>
                  <div className="text-left sm:text-right flex-shrink-0">
                    <p className="text-xl font-bold text-slate-900">
                      {formatAriary(pay.amountAriary)}
                    </p>
                  </div>
                </div>
              );
            })
          ) : (
            <div className="bg-white rounded-3xl border border-dashed border-slate-300 py-16 text-center px-6">
              <Wallet size={40} className="text-slate-300 mx-auto mb-3" />
              <p className="text-slate-600 font-semibold">Aucun paiement enregistré.</p>
              <p className="text-xs text-slate-400 mt-1 mb-5">
                Déclarez un paiement par MVola, Orange Money, Airtel Money ou virement bancaire.
              </p>
              <button
                onClick={() => setIsPaymentModalOpen(true)}
                className="inline-flex items-center gap-2 bg-emerald-600 text-white px-5 py-2.5 rounded-xl font-bold text-sm hover:bg-emerald-700"
              >
                <Plus size={16} />
                Déclarer un paiement
              </button>
            </div>
          )}
        </div>
      )}

      {/* New Request Modal */}
      <AnimatePresence>
        {isRequestModalOpen && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsRequestModalOpen(false)}
              className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 16 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 16 }}
              className="relative w-full max-w-lg bg-white rounded-3xl shadow-2xl overflow-hidden"
            >
              <div className="p-6 border-b border-slate-100 flex items-center justify-between">
                <h3 className="text-xl font-bold text-slate-900">Nouvelle démarche</h3>
                <button
                  onClick={() => setIsRequestModalOpen(false)}
                  className="p-2 hover:bg-slate-100 rounded-xl"
                >
                  <X size={20} />
                </button>
              </div>
              <NewRequestForm onClose={() => setIsRequestModalOpen(false)} />
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* New Payment Modal */}
      <AnimatePresence>
        {isPaymentModalOpen && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsPaymentModalOpen(false)}
              className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 16 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 16 }}
              className="relative w-full max-w-lg bg-white rounded-3xl shadow-2xl overflow-hidden"
            >
              <div className="p-6 border-b border-slate-100 flex items-center justify-between">
                <h3 className="text-xl font-bold text-slate-900">Déclarer un paiement</h3>
                <button
                  onClick={() => setIsPaymentModalOpen(false)}
                  className="p-2 hover:bg-slate-100 rounded-xl"
                >
                  <X size={20} />
                </button>
              </div>
              <NewPaymentForm onClose={() => setIsPaymentModalOpen(false)} />
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};

const NewRequestForm = ({ onClose }: { onClose: () => void }) => {
  const { profile } = useAuth();
  const [type, setType] = useState<AdminRequestType>('releve_notes');
  const [level, setLevel] = useState(profile?.level || 'L1');
  const [major, setMajor] = useState(profile?.major || '');
  const [notes, setNotes] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile) return;
    if (!major.trim()) {
      setError('Veuillez préciser votre filière.');
      return;
    }
    setLoading(true);
    setError(null);
    const now = new Date().toISOString();
    try {
      await addDoc(collection(db, 'admin_requests'), {
        userId: profile.uid,
        userName: (profile.displayName || profile.email).slice(0, 120),
        userEmail: profile.email,
        type,
        level: level.slice(0, 20),
        major: major.trim().slice(0, 120),
        notes: notes.trim().slice(0, 1000),
        status: 'en_attente',
        referenceNumber: generateReference('REQ'),
        createdAt: now,
        updatedAt: now,
      });
      onClose();
    } catch (err) {
      console.error(err);
      setError("Impossible d'envoyer la demande.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="p-6 space-y-4">
      {error && (
        <div className="p-3 bg-rose-50 text-rose-600 rounded-xl text-sm flex items-center gap-2">
          <AlertCircle size={16} />
          {error}
        </div>
      )}
      <div className="space-y-1">
        <label className="text-sm font-bold text-slate-700">Type de démarche</label>
        <select
          value={type}
          onChange={(e) => setType(e.target.value as AdminRequestType)}
          className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:ring-2 focus:ring-emerald-500 outline-none bg-white text-sm"
        >
          {Object.entries(REQUEST_TYPE_LABELS).map(([key, label]) => (
            <option key={key} value={key}>
              {label}
            </option>
          ))}
        </select>
      </div>
      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-1">
          <label className="text-sm font-bold text-slate-700">Filière</label>
          <input
            type="text"
            value={major}
            onChange={(e) => setMajor(e.target.value)}
            placeholder="Ex: Informatique"
            className="w-full px-4 py-2.5 rounded-xl border border-slate-200 focus:ring-2 focus:ring-emerald-500 outline-none text-sm"
          />
        </div>
        <div className="space-y-1">
          <label className="text-sm font-bold text-slate-700">Niveau</label>
          <select
            value={level}
            onChange={(e) => setLevel(e.target.value)}
            className="w-full px-4 py-2.5 rounded-xl border border-slate-200 focus:ring-2 focus:ring-emerald-500 outline-none bg-white text-sm"
          >
            <option value="L1">L1</option>
            <option value="L2">L2</option>
            <option value="L3">L3</option>
            <option value="M1">M1</option>
            <option value="M2">M2</option>
            <option value="Doctorat">Doctorat</option>
          </select>
        </div>
      </div>
      <div className="space-y-1">
        <label className="text-sm font-bold text-slate-700">Précisions (optionnel)</label>
        <textarea
          rows={3}
          maxLength={1000}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Ex: Relevé des semestres S1 et S2, année 2024-2025..."
          className="w-full px-4 py-2.5 rounded-xl border border-slate-200 focus:ring-2 focus:ring-emerald-500 outline-none resize-none text-sm"
        />
      </div>
      <div className="flex gap-3 pt-2">
        <button
          type="button"
          onClick={onClose}
          className="flex-1 px-5 py-3 rounded-2xl font-bold text-slate-600 hover:bg-slate-50"
        >
          Annuler
        </button>
        <button
          type="submit"
          disabled={loading}
          className="flex-1 bg-emerald-600 text-white px-5 py-3 rounded-2xl font-bold hover:bg-emerald-700 disabled:opacity-50"
        >
          {loading ? 'Envoi...' : 'Soumettre'}
        </button>
      </div>
    </form>
  );
};

const NewPaymentForm = ({ onClose }: { onClose: () => void }) => {
  const { profile } = useAuth();
  const [feeType, setFeeType] = useState<FeeType>('droit_examen');
  const [label, setLabel] = useState("Droit d'examen S1");
  const [amountAriary, setAmountAriary] = useState('50000');
  const [method, setMethod] = useState<PaymentMethod>('mvola');
  const [phoneOrRef, setPhoneOrRef] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile) return;
    const amount = Number(amountAriary);
    if (!label.trim() || !phoneOrRef.trim() || !Number.isFinite(amount) || amount <= 0) {
      setError('Veuillez remplir un libellé, un montant valide et une référence.');
      return;
    }
    setLoading(true);
    setError(null);
    const now = new Date().toISOString();
    try {
      await addDoc(collection(db, 'payments'), {
        userId: profile.uid,
        userName: (profile.displayName || profile.email).slice(0, 120),
        feeType,
        label: label.trim().slice(0, 200),
        amountAriary: Math.round(amount),
        method,
        phoneOrRef: phoneOrRef.trim().slice(0, 100),
        status: 'en_attente',
        receiptNumber: generateReference('PAY'),
        createdAt: now,
        updatedAt: now,
      });
      onClose();
    } catch (err) {
      console.error(err);
      setError("Impossible d'enregistrer le paiement.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="p-6 space-y-4">
      {error && (
        <div className="p-3 bg-rose-50 text-rose-600 rounded-xl text-sm flex items-center gap-2">
          <AlertCircle size={16} />
          {error}
        </div>
      )}
      <div className="space-y-1">
        <label className="text-sm font-bold text-slate-700">Type de frais</label>
        <select
          value={feeType}
          onChange={(e) => {
            const val = e.target.value as FeeType;
            setFeeType(val);
            setLabel(FEE_TYPE_LABELS[val]);
          }}
          className="w-full px-4 py-2.5 rounded-xl border border-slate-200 focus:ring-2 focus:ring-emerald-500 outline-none bg-white text-sm"
        >
          {Object.entries(FEE_TYPE_LABELS).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </select>
      </div>
      <div className="space-y-1">
        <label className="text-sm font-bold text-slate-700">Libellé</label>
        <input
          type="text"
          value={label}
          onChange={(e) => setLabel(e.target.value)}
          maxLength={200}
          placeholder="Ex: Droit d'examen S1 - Informatique L2"
          className="w-full px-4 py-2.5 rounded-xl border border-slate-200 focus:ring-2 focus:ring-emerald-500 outline-none text-sm"
        />
      </div>
      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-1">
          <label className="text-sm font-bold text-slate-700">Montant (Ariary)</label>
          <input
            type="number"
            min="100"
            max="50000000"
            value={amountAriary}
            onChange={(e) => setAmountAriary(e.target.value)}
            className="w-full px-4 py-2.5 rounded-xl border border-slate-200 focus:ring-2 focus:ring-emerald-500 outline-none text-sm"
          />
        </div>
        <div className="space-y-1">
          <label className="text-sm font-bold text-slate-700">Moyen de paiement</label>
          <select
            value={method}
            onChange={(e) => setMethod(e.target.value as PaymentMethod)}
            className="w-full px-4 py-2.5 rounded-xl border border-slate-200 focus:ring-2 focus:ring-emerald-500 outline-none bg-white text-sm"
          >
            {Object.entries(PAYMENT_METHOD_LABELS).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
        </div>
      </div>
      <div className="space-y-1">
        <label className="text-sm font-bold text-slate-700">
          N° Mobile Money ou Référence de transaction
        </label>
        <input
          type="text"
          value={phoneOrRef}
          onChange={(e) => setPhoneOrRef(e.target.value)}
          maxLength={100}
          placeholder="Ex: 034 00 000 00 / REF-89321"
          className="w-full px-4 py-2.5 rounded-xl border border-slate-200 focus:ring-2 focus:ring-emerald-500 outline-none text-sm"
        />
      </div>
      <div className="flex gap-3 pt-2">
        <button
          type="button"
          onClick={onClose}
          className="flex-1 px-5 py-3 rounded-2xl font-bold text-slate-600 hover:bg-slate-50"
        >
          Annuler
        </button>
        <button
          type="submit"
          disabled={loading}
          className="flex-1 bg-emerald-600 text-white px-5 py-3 rounded-2xl font-bold hover:bg-emerald-700 disabled:opacity-50"
        >
          {loading ? 'Enregistrement...' : 'Enregistrer'}
        </button>
      </div>
    </form>
  );
};
