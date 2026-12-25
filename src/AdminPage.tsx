import React, { useState, useEffect, useMemo } from 'react';
import {
  collection,
  onSnapshot,
  query,
  addDoc,
  updateDoc,
  deleteDoc,
  doc,
  limit,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import { useAuth } from './App';
import {
  AcademicRecord,
  AdminRequest,
  Major,
  PaymentRecord,
  UserProfile,
  UserRole,
} from './types';
import {
  ShieldCheck,
  Users,
  FileCheck2,
  Wallet,
  Award,
  Layers,
  CheckCircle2,
  XCircle,
  Clock,
  Plus,
  Trash2,
  AlertCircle,
} from 'lucide-react';
import { cn, formatAriary, safeFormatDate } from './utils';

type AdminTab = 'requests' | 'payments' | 'grades' | 'majors' | 'users';

const REQUEST_LABELS: Record<AdminRequest['type'], string> = {
  inscription: 'Inscription / Réinscription',
  accuse_reception: 'Accusé de réception',
  convocation: "Convocation d'examen",
  releve_notes: 'Relevé de notes',
  attestation: 'Attestation de scolarité',
};

export const AdminPage = () => {
  const { profile } = useAuth();
  const isAdmin = profile?.role === 'admin';
  const isTeacher = profile?.role === 'teacher';

  const [activeTab, setActiveTab] = useState<AdminTab>(isAdmin ? 'requests' : 'grades');
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [requests, setRequests] = useState<AdminRequest[]>([]);
  const [payments, setPayments] = useState<PaymentRecord[]>([]);
  const [records, setRecords] = useState<AcademicRecord[]>([]);
  const [majors, setMajors] = useState<Major[]>([]);
  const [responseDrafts, setResponseDrafts] = useState<Record<string, string>>({});

  // Grade creation state
  const [gradeForm, setGradeForm] = useState({
    studentId: '',
    courseCode: '',
    courseTitle: '',
    semester: 'S1',
    level: 'L1',
    grade: '12',
    credits: '4',
    academicYear: '2025-2026',
  });
  const [gradeError, setGradeError] = useState<string | null>(null);
  const [gradeSuccess, setGradeSuccess] = useState(false);

  // Major creation state
  const [majorName, setMajorName] = useState('');
  const [majorDesc, setMajorDesc] = useState('');

  useEffect(() => {
    if (!profile || (!isAdmin && !isTeacher)) return;

    const unsubs: (() => void)[] = [];

    unsubs.push(
      onSnapshot(
        query(collection(db, 'users'), limit(100)),
        (snap) => setUsers(snap.docs.map((d) => d.data() as UserProfile)),
        (err) => handleFirestoreError(err, OperationType.LIST, 'users')
      )
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, 'academic_records'), limit(100)),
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
        (err) => handleFirestoreError(err, OperationType.LIST, 'academic_records')
      )
    );

    if (isAdmin) {
      unsubs.push(
        onSnapshot(
          query(collection(db, 'admin_requests'), limit(100)),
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
          (err) => handleFirestoreError(err, OperationType.LIST, 'admin_requests')
        )
      );

      unsubs.push(
        onSnapshot(
          query(collection(db, 'payments'), limit(100)),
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
          (err) => handleFirestoreError(err, OperationType.LIST, 'payments')
        )
      );

      unsubs.push(
        onSnapshot(
          query(collection(db, 'majors'), limit(50)),
          (snap) => setMajors(snap.docs.map((d) => ({ id: d.id, ...d.data() } as Major))),
          (err) => handleFirestoreError(err, OperationType.LIST, 'majors')
        )
      );
    }

    return () => unsubs.forEach((u) => u());
  }, [profile, isAdmin, isTeacher]);

  const students = useMemo(() => users.filter((u) => u.role === 'student'), [users]);
  const pendingRequests = requests.filter((r) => r.status === 'en_attente').length;
  const pendingPayments = payments.filter((p) => p.status === 'en_attente').length;
  const totalConfirmed = payments
    .filter((p) => p.status === 'confirme')
    .reduce((sum, p) => sum + (p.amountAriary || 0), 0);

  if (!isAdmin && !isTeacher) {
    return (
      <div className="bg-white rounded-3xl border border-slate-200 p-12 text-center max-w-lg mx-auto my-12">
        <div className="w-16 h-16 bg-rose-50 text-rose-600 rounded-2xl flex items-center justify-center mx-auto mb-4">
          <ShieldCheck size={32} />
        </div>
        <h2 className="text-xl font-bold text-slate-900 mb-2">Accès réservé</h2>
        <p className="text-sm text-slate-500">
          Cet espace est réservé aux enseignants et aux administrateurs de l'université.
        </p>
      </div>
    );
  }

  const updateRequestStatus = async (
    req: AdminRequest,
    status: AdminRequest['status']
  ) => {
    const note = responseDrafts[req.id] ?? req.responseNote ?? '';
    await updateDoc(doc(db, 'admin_requests', req.id), {
      status,
      responseNote: note.slice(0, 1000),
      updatedAt: new Date().toISOString(),
    });
  };

  const updatePaymentStatus = async (
    payment: PaymentRecord,
    status: PaymentRecord['status']
  ) => {
    await updateDoc(doc(db, 'payments', payment.id), {
      status,
      updatedAt: new Date().toISOString(),
    });
  };

  const handlePublishGrade = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile) return;
    setGradeError(null);
    setGradeSuccess(false);

    const student = users.find((u) => u.uid === gradeForm.studentId);
    const numGrade = Number(gradeForm.grade);
    const numCredits = Number(gradeForm.credits);

    if (
      !student ||
      !gradeForm.courseCode.trim() ||
      !gradeForm.courseTitle.trim() ||
      !Number.isFinite(numGrade) ||
      numGrade < 0 ||
      numGrade > 20 ||
      !Number.isFinite(numCredits) ||
      numCredits <= 0
    ) {
      setGradeError('Veuillez sélectionner un étudiant et saisir des valeurs valides (note 0 à 20).');
      return;
    }

    try {
      await addDoc(collection(db, 'academic_records'), {
        studentId: student.uid,
        studentName: (student.displayName || student.email).slice(0, 120),
        courseCode: gradeForm.courseCode.trim().toUpperCase().slice(0, 30),
        courseTitle: gradeForm.courseTitle.trim().slice(0, 200),
        semester: gradeForm.semester,
        level: gradeForm.level,
        grade: numGrade,
        credits: numCredits,
        status: numGrade >= 10 ? 'valide' : 'ajourne',
        academicYear: gradeForm.academicYear,
        authorId: profile.uid,
        createdAt: new Date().toISOString(),
      });
      setGradeForm({ ...gradeForm, courseCode: '', courseTitle: '', grade: '12' });
      setGradeSuccess(true);
      setTimeout(() => setGradeSuccess(false), 3000);
    } catch (err) {
      console.error(err);
      setGradeError("Impossible d'enregistrer cette note.");
    }
  };

  const handleAddMajor = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!majorName.trim()) return;
    await addDoc(collection(db, 'majors'), {
      name: majorName.trim().slice(0, 120),
      description: majorDesc.trim().slice(0, 1000),
    });
    setMajorName('');
    setMajorDesc('');
  };

  const handleChangeRole = async (userId: string, role: UserRole) => {
    await updateDoc(doc(db, 'users', userId), { role });
  };

  return (
    <div className="space-y-8">
      <header>
        <h2 className="text-3xl font-bold text-slate-900">Back-Office & Scolarité</h2>
        <p className="text-slate-500 mt-1">
          {isAdmin
            ? 'Pilotez les demandes, paiements, notes, filières et rôles utilisateurs.'
            : 'Publiez et gérez les résultats académiques des étudiants.'}
        </p>
      </header>

      {isAdmin && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white rounded-3xl border border-slate-200 p-5">
            <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">Membres</p>
            <p className="text-2xl font-bold text-slate-900 mt-1">{users.length}</p>
          </div>
          <div className="bg-white rounded-3xl border border-slate-200 p-5">
            <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">
              Démarches en attente
            </p>
            <p className="text-2xl font-bold text-amber-600 mt-1">{pendingRequests}</p>
          </div>
          <div className="bg-white rounded-3xl border border-slate-200 p-5">
            <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">
              Paiements à vérifier
            </p>
            <p className="text-2xl font-bold text-blue-600 mt-1">{pendingPayments}</p>
          </div>
          <div className="bg-white rounded-3xl border border-slate-200 p-5">
            <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">
              Recettes confirmées
            </p>
            <p className="text-2xl font-bold text-emerald-600 mt-1">
              {formatAriary(totalConfirmed)}
            </p>
          </div>
        </div>
      )}

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
        {isAdmin && (
          <>
            <button
              onClick={() => setActiveTab('requests')}
              className={cn(
                'flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold transition-all',
                activeTab === 'requests'
                  ? 'bg-emerald-600 text-white'
                  : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
              )}
            >
              <FileCheck2 size={16} />
              Démarches ({requests.length})
            </button>
            <button
              onClick={() => setActiveTab('payments')}
              className={cn(
                'flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold transition-all',
                activeTab === 'payments'
                  ? 'bg-emerald-600 text-white'
                  : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
              )}
            >
              <Wallet size={16} />
              Paiements ({payments.length})
            </button>
          </>
        )}
        <button
          onClick={() => setActiveTab('grades')}
          className={cn(
            'flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold transition-all',
            activeTab === 'grades'
              ? 'bg-emerald-600 text-white'
              : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
          )}
        >
          <Award size={16} />
          Notes ({records.length})
        </button>
        {isAdmin && (
          <>
            <button
              onClick={() => setActiveTab('majors')}
              className={cn(
                'flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold transition-all',
                activeTab === 'majors'
                  ? 'bg-emerald-600 text-white'
                  : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
              )}
            >
              <Layers size={16} />
              Filières ({majors.length})
            </button>
            <button
              onClick={() => setActiveTab('users')}
              className={cn(
                'flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold transition-all',
                activeTab === 'users'
                  ? 'bg-emerald-600 text-white'
                  : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
              )}
            >
              <Users size={16} />
              Utilisateurs ({users.length})
            </button>
          </>
        )}
      </div>

      {/* Requests Management */}
      {isAdmin && activeTab === 'requests' && (
        <div className="space-y-4">
          {requests.length > 0 ? (
            requests.map((req) => (
              <div
                key={req.id}
                className="bg-white rounded-3xl border border-slate-200 p-6 space-y-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <div className="flex items-center gap-2 mb-1">
                      <span className="font-mono text-xs font-bold bg-slate-100 text-slate-600 px-2.5 py-0.5 rounded-lg">
                        {req.referenceNumber}
                      </span>
                      <span className="text-xs font-bold uppercase text-emerald-700 bg-emerald-50 px-2.5 py-0.5 rounded-lg">
                        {req.status.replace('_', ' ')}
                      </span>
                    </div>
                    <h4 className="font-bold text-slate-900">
                      {REQUEST_LABELS[req.type]} — {req.userName}
                    </h4>
                    <p className="text-xs text-slate-500">
                      {req.userEmail} • {req.major} ({req.level}) •{' '}
                      {safeFormatDate(req.createdAt, 'dd MMM yyyy à HH:mm')}
                    </p>
                    {req.notes && (
                      <p className="text-sm text-slate-600 mt-2">{req.notes}</p>
                    )}
                  </div>
                </div>
                <div className="flex flex-col sm:flex-row gap-3 pt-2 border-t border-slate-100">
                  <input
                    type="text"
                    placeholder="Note de réponse (ex: Document prêt au guichet 2 ou lien...)"
                    value={responseDrafts[req.id] ?? req.responseNote ?? ''}
                    onChange={(e) =>
                      setResponseDrafts({ ...responseDrafts, [req.id]: e.target.value })
                    }
                    className="flex-1 px-4 py-2 rounded-xl border border-slate-200 text-sm focus:ring-2 focus:ring-emerald-500 outline-none"
                  />
                  <div className="flex gap-2">
                    <button
                      onClick={() => updateRequestStatus(req, 'en_cours')}
                      className="px-3.5 py-2 bg-blue-50 text-blue-700 rounded-xl text-xs font-bold hover:bg-blue-100 flex items-center gap-1"
                    >
                      <Clock size={14} /> En cours
                    </button>
                    <button
                      onClick={() => updateRequestStatus(req, 'valide')}
                      className="px-3.5 py-2 bg-emerald-600 text-white rounded-xl text-xs font-bold hover:bg-emerald-700 flex items-center gap-1"
                    >
                      <CheckCircle2 size={14} /> Valider
                    </button>
                    <button
                      onClick={() => updateRequestStatus(req, 'rejete')}
                      className="px-3.5 py-2 bg-rose-50 text-rose-700 rounded-xl text-xs font-bold hover:bg-rose-100 flex items-center gap-1"
                    >
                      <XCircle size={14} /> Rejeter
                    </button>
                  </div>
                </div>
              </div>
            ))
          ) : (
            <p className="text-center text-slate-500 py-12 bg-white rounded-3xl border border-dashed border-slate-300">
              Aucune démarche administrative soumise.
            </p>
          )}
        </div>
      )}

      {/* Payments Management */}
      {isAdmin && activeTab === 'payments' && (
        <div className="space-y-4">
          {payments.length > 0 ? (
            payments.map((pay) => (
              <div
                key={pay.id}
                className="bg-white rounded-3xl border border-slate-200 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <span className="font-mono text-xs font-bold bg-slate-100 text-slate-600 px-2.5 py-0.5 rounded-lg">
                      {pay.receiptNumber}
                    </span>
                    <span className="text-xs font-bold uppercase text-slate-700 bg-slate-100 px-2.5 py-0.5 rounded-lg">
                      {pay.status}
                    </span>
                  </div>
                  <h4 className="font-bold text-slate-900">
                    {pay.label} — {pay.userName}
                  </h4>
                  <p className="text-xs text-slate-500">
                    {pay.method.replace('_', ' ')} • Réf : {pay.phoneOrRef} •{' '}
                    {safeFormatDate(pay.createdAt, 'dd MMM yyyy')}
                  </p>
                </div>
                <div className="flex items-center gap-3 flex-wrap">
                  <span className="text-lg font-bold text-slate-900 mr-2">
                    {formatAriary(pay.amountAriary)}
                  </span>
                  <button
                    onClick={() => updatePaymentStatus(pay, 'confirme')}
                    className="px-3.5 py-2 bg-emerald-600 text-white rounded-xl text-xs font-bold hover:bg-emerald-700"
                  >
                    Confirmer
                  </button>
                  <button
                    onClick={() => updatePaymentStatus(pay, 'rejete')}
                    className="px-3.5 py-2 bg-rose-50 text-rose-700 rounded-xl text-xs font-bold hover:bg-rose-100"
                  >
                    Rejeter
                  </button>
                </div>
              </div>
            ))
          ) : (
            <p className="text-center text-slate-500 py-12 bg-white rounded-3xl border border-dashed border-slate-300">
              Aucun paiement enregistré.
            </p>
          )}
        </div>
      )}

      {/* Grades Management */}
      {activeTab === 'grades' && (
        <div className="space-y-6">
          <form
            onSubmit={handlePublishGrade}
            className="bg-white rounded-3xl border border-slate-200 p-6 space-y-4"
          >
            <h3 className="text-lg font-bold text-slate-900">Publier une note</h3>
            {gradeError && (
              <div className="p-3 bg-rose-50 text-rose-600 rounded-xl text-sm flex items-center gap-2">
                <AlertCircle size={16} />
                {gradeError}
              </div>
            )}
            {gradeSuccess && (
              <div className="p-3 bg-emerald-50 text-emerald-700 rounded-xl text-sm flex items-center gap-2">
                <CheckCircle2 size={16} />
                Résultat publié avec succès !
              </div>
            )}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-600">Étudiant·e</label>
                <select
                  value={gradeForm.studentId}
                  onChange={(e) => setGradeForm({ ...gradeForm, studentId: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-sm outline-none focus:ring-2 focus:ring-emerald-500"
                >
                  <option value="">Sélectionner...</option>
                  {students.length > 0
                    ? students.map((s) => (
                        <option key={s.uid} value={s.uid}>
                          {s.displayName || s.email} ({s.major || '—'})
                        </option>
                      ))
                    : users.map((u) => (
                        <option key={u.uid} value={u.uid}>
                          {u.displayName || u.email}
                        </option>
                      ))}
                </select>
              </div>
              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-600">Code EC</label>
                <input
                  type="text"
                  placeholder="Ex: INF-101"
                  value={gradeForm.courseCode}
                  onChange={(e) => setGradeForm({ ...gradeForm, courseCode: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-600">Intitulé du cours</label>
                <input
                  type="text"
                  placeholder="Ex: Algorithmique & Structures"
                  value={gradeForm.courseTitle}
                  onChange={(e) => setGradeForm({ ...gradeForm, courseTitle: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-600">Note / 20</label>
                <input
                  type="number"
                  step="0.25"
                  min="0"
                  max="20"
                  value={gradeForm.grade}
                  onChange={(e) => setGradeForm({ ...gradeForm, grade: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-600">Crédits ECTS</label>
                <input
                  type="number"
                  min="1"
                  max="30"
                  value={gradeForm.credits}
                  onChange={(e) => setGradeForm({ ...gradeForm, credits: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-600">Semestre</label>
                  <select
                    value={gradeForm.semester}
                    onChange={(e) => setGradeForm({ ...gradeForm, semester: e.target.value })}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-white text-sm"
                  >
                    {['S1', 'S2', 'S3', 'S4', 'S5', 'S6', 'S7', 'S8', 'S9', 'S10'].map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-600">Niveau</label>
                  <select
                    value={gradeForm.level}
                    onChange={(e) => setGradeForm({ ...gradeForm, level: e.target.value })}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-white text-sm"
                  >
                    {['L1', 'L2', 'L3', 'M1', 'M2'].map((l) => (
                      <option key={l} value={l}>
                        {l}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>
            <button
              type="submit"
              className="inline-flex items-center gap-2 bg-emerald-600 text-white px-5 py-2.5 rounded-xl font-bold text-sm hover:bg-emerald-700"
            >
              <Plus size={16} />
              Publier le résultat
            </button>
          </form>

          <div className="bg-white rounded-3xl border border-slate-200 overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-5 py-3 text-left font-bold">Étudiant</th>
                  <th className="px-5 py-3 text-left font-bold">Cours</th>
                  <th className="px-5 py-3 text-left font-bold">Semestre</th>
                  <th className="px-5 py-3 text-right font-bold">Note</th>
                  <th className="px-5 py-3 text-right font-bold">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {records.map((r) => (
                  <tr key={r.id}>
                    <td className="px-5 py-3 font-medium text-slate-900">
                      {r.studentName || r.studentId}
                    </td>
                    <td className="px-5 py-3 text-slate-700">
                      <span className="font-mono text-xs font-bold mr-2">{r.courseCode}</span>
                      {r.courseTitle}
                    </td>
                    <td className="px-5 py-3 text-slate-500">
                      {r.semester} ({r.level})
                    </td>
                    <td className="px-5 py-3 text-right font-bold text-slate-900">
                      {Number(r.grade).toFixed(2)} / 20
                    </td>
                    <td className="px-5 py-3 text-right">
                      <button
                        onClick={() => deleteDoc(doc(db, 'academic_records', r.id))}
                        className="p-1.5 text-slate-400 hover:text-rose-600 rounded-lg"
                      >
                        <Trash2 size={15} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {records.length === 0 && (
              <p className="text-center text-slate-400 text-sm py-8">
                Aucune note publiée.
              </p>
            )}
          </div>
        </div>
      )}

      {/* Majors Management */}
      {isAdmin && activeTab === 'majors' && (
        <div className="space-y-6">
          <form
            onSubmit={handleAddMajor}
            className="bg-white rounded-3xl border border-slate-200 p-6 grid grid-cols-1 md:grid-cols-3 gap-4 items-end"
          >
            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-600">Nom de la filière</label>
              <input
                type="text"
                value={majorName}
                onChange={(e) => setMajorName(e.target.value)}
                placeholder="Ex: Sciences Économiques"
                className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-600">Description</label>
              <input
                type="text"
                value={majorDesc}
                onChange={(e) => setMajorDesc(e.target.value)}
                placeholder="Optionnel"
                className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm"
              />
            </div>
            <button
              type="submit"
              className="bg-emerald-600 text-white px-5 py-2.5 rounded-xl font-bold text-sm hover:bg-emerald-700"
            >
              Ajouter la filière
            </button>
          </form>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {majors.map((m) => (
              <div
                key={m.id}
                className="bg-white rounded-2xl border border-slate-200 p-5 flex items-center justify-between gap-4"
              >
                <div>
                  <h4 className="font-bold text-slate-900">{m.name}</h4>
                  {m.description && (
                    <p className="text-xs text-slate-500 mt-0.5">{m.description}</p>
                  )}
                </div>
                <button
                  onClick={() => deleteDoc(doc(db, 'majors', m.id))}
                  className="p-2 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-xl"
                >
                  <Trash2 size={16} />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Users Management */}
      {isAdmin && activeTab === 'users' && (
        <div className="bg-white rounded-3xl border border-slate-200 overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-6 py-3.5 text-left font-bold">Utilisateur</th>
                <th className="px-6 py-3.5 text-left font-bold">Filière / Niveau</th>
                <th className="px-6 py-3.5 text-left font-bold">Rôle</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {users.map((u) => (
                <tr key={u.uid}>
                  <td className="px-6 py-3.5">
                    <div className="flex items-center gap-3">
                      <img
                        src={
                          u.photoURL ||
                          `https://api.dicebear.com/7.x/avataaars/svg?seed=${u.uid}`
                        }
                        alt=""
                        className="w-9 h-9 rounded-full border border-slate-200 object-cover bg-white"
                      />
                      <div>
                        <p className="font-bold text-slate-900">
                          {u.displayName || 'Sans nom'}
                        </p>
                        <p className="text-xs text-slate-500">{u.email}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-6 py-3.5 text-slate-600">
                    {u.major || '—'} {u.level ? `(${u.level})` : ''}
                  </td>
                  <td className="px-6 py-3.5">
                    <select
                      value={u.role}
                      disabled={u.uid === profile?.uid}
                      onChange={(e) => handleChangeRole(u.uid, e.target.value as UserRole)}
                      className="px-3 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-bold disabled:opacity-60"
                    >
                      <option value="student">Étudiant·e</option>
                      <option value="teacher">Enseignant·e</option>
                      <option value="admin">Admin</option>
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
