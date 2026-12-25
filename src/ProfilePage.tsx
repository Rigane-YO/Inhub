import React, { useState, useEffect } from 'react';
import { doc, updateDoc } from 'firebase/firestore';
import { db } from './firebase';
import { useAuth } from './App';
import { motion } from 'framer-motion';
import {
  User as UserIcon,
  Mail,
  GraduationCap,
  Book,
  Code,
  Save,
  CheckCircle2,
  AlertCircle,
  Hash,
  Layers,
} from 'lucide-react';

const ROLE_LABELS = {
  student: 'Étudiant·e',
  teacher: 'Enseignant·e',
  admin: 'Administrateur',
};

export const ProfilePage = () => {
  const { profile, refreshProfile } = useAuth();
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [formData, setFormData] = useState({
    displayName: profile?.displayName || '',
    major: profile?.major || '',
    level: profile?.level || '',
    studentId: profile?.studentId || '',
    bio: profile?.bio || '',
    skills: profile?.skills?.join(', ') || '',
  });

  useEffect(() => {
    if (!profile) return;
    setFormData({
      displayName: profile.displayName || '',
      major: profile.major || '',
      level: profile.level || '',
      studentId: profile.studentId || '',
      bio: profile.bio || '',
      skills: profile.skills?.join(', ') || '',
    });
  }, [profile]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile) return;

    setLoading(true);
    setSuccess(false);
    setError(null);

    try {
      const userRef = doc(db, 'users', profile.uid);
      await updateDoc(userRef, {
        displayName: formData.displayName.trim().slice(0, 120),
        major: formData.major.trim().slice(0, 120),
        level: formData.level.trim().slice(0, 20),
        studentId: formData.studentId.trim().slice(0, 40),
        bio: formData.bio.trim().slice(0, 1000),
        skills: formData.skills
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean)
          .slice(0, 20),
      });
      await refreshProfile();
      setSuccess(true);
      setTimeout(() => setSuccess(false), 3000);
    } catch (err) {
      console.error(err);
      setError('Une erreur est survenue lors de la mise à jour.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-8">
      <header>
        <h2 className="text-3xl font-bold text-slate-900">Mon Profil</h2>
        <p className="text-slate-500 mt-1">
          Gérez vos informations personnelles et votre parcours universitaire.
        </p>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Profile Card */}
        <div className="lg:col-span-1">
          <div className="bg-white rounded-3xl border border-slate-200 p-7 text-center sticky top-24">
            <div className="relative inline-block mb-5">
              <img
                src={
                  profile?.photoURL ||
                  `https://api.dicebear.com/7.x/avataaars/svg?seed=${profile?.uid}`
                }
                alt="Profile"
                className="w-28 h-28 rounded-3xl border-4 border-emerald-50 shadow-lg object-cover bg-white"
              />
              <div className="absolute -bottom-2 -right-2 w-9 h-9 bg-emerald-600 rounded-xl flex items-center justify-center text-white border-4 border-white">
                <UserIcon size={16} />
              </div>
            </div>
            <h3 className="text-lg font-bold text-slate-900">
              {profile?.displayName || 'Utilisateur'}
            </h3>
            <p className="text-emerald-600 font-semibold text-xs uppercase tracking-wider mt-1 mb-3">
              {profile?.role ? ROLE_LABELS[profile.role] : 'Étudiant·e'}
            </p>
            <div className="flex items-center justify-center gap-1.5 text-slate-500 text-xs break-all">
              <Mail size={14} className="flex-shrink-0" />
              {profile?.email}
            </div>

            <div className="mt-6 pt-6 border-t border-slate-100 space-y-3 text-sm">
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-400">Matricule</span>
                <span className="font-bold text-slate-900">
                  {profile?.studentId || 'Non renseigné'}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-400">Filière</span>
                <span className="font-bold text-slate-900 text-right truncate">
                  {profile?.major || 'Non définie'}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-400">Niveau</span>
                <span className="font-bold text-slate-900">
                  {profile?.level || '—'}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-400">Membre depuis</span>
                <span className="font-bold text-slate-900">
                  {profile?.createdAt
                    ? new Date(profile.createdAt).getFullYear()
                    : new Date().getFullYear()}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Edit Form */}
        <div className="lg:col-span-2">
          <form
            onSubmit={handleSubmit}
            className="bg-white rounded-3xl border border-slate-200 p-7 space-y-5"
          >
            {success && (
              <motion.div
                initial={{ opacity: 0, y: -8 }}
                animate={{ opacity: 1, y: 0 }}
                className="p-4 bg-emerald-50 text-emerald-700 rounded-2xl text-sm flex items-center gap-2 border border-emerald-100"
              >
                <CheckCircle2 size={18} />
                Profil mis à jour avec succès !
              </motion.div>
            )}

            {error && (
              <div className="p-4 bg-rose-50 text-rose-600 rounded-2xl text-sm flex items-center gap-2 border border-rose-100">
                <AlertCircle size={18} />
                {error}
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div className="space-y-1.5">
                <label className="text-sm font-bold text-slate-700 flex items-center gap-2">
                  <UserIcon size={15} className="text-slate-400" />
                  Nom complet
                </label>
                <input
                  type="text"
                  maxLength={120}
                  value={formData.displayName}
                  onChange={(e) =>
                    setFormData({ ...formData, displayName: e.target.value })
                  }
                  className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:ring-2 focus:ring-emerald-500 outline-none transition-all text-sm"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-sm font-bold text-slate-700 flex items-center gap-2">
                  <Hash size={15} className="text-slate-400" />
                  Numéro Matricule
                </label>
                <input
                  type="text"
                  maxLength={40}
                  value={formData.studentId}
                  onChange={(e) =>
                    setFormData({ ...formData, studentId: e.target.value })
                  }
                  placeholder="Ex: 2025-INF-0142"
                  className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:ring-2 focus:ring-emerald-500 outline-none transition-all text-sm"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-sm font-bold text-slate-700 flex items-center gap-2">
                  <GraduationCap size={15} className="text-slate-400" />
                  Filière
                </label>
                <input
                  type="text"
                  maxLength={120}
                  value={formData.major}
                  onChange={(e) => setFormData({ ...formData, major: e.target.value })}
                  placeholder="Ex: Informatique, Droit, Gestion..."
                  className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:ring-2 focus:ring-emerald-500 outline-none transition-all text-sm"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-sm font-bold text-slate-700 flex items-center gap-2">
                  <Layers size={15} className="text-slate-400" />
                  Niveau
                </label>
                <select
                  value={formData.level}
                  onChange={(e) => setFormData({ ...formData, level: e.target.value })}
                  className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:ring-2 focus:ring-emerald-500 outline-none transition-all bg-white text-sm"
                >
                  <option value="">Sélectionner...</option>
                  <option value="L1">Licence 1 (L1)</option>
                  <option value="L2">Licence 2 (L2)</option>
                  <option value="L3">Licence 3 (L3)</option>
                  <option value="M1">Master 1 (M1)</option>
                  <option value="M2">Master 2 (M2)</option>
                  <option value="Doctorat">Doctorat</option>
                </select>
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-sm font-bold text-slate-700 flex items-center gap-2">
                <Book size={15} className="text-slate-400" />
                Bio
              </label>
              <textarea
                rows={4}
                maxLength={1000}
                value={formData.bio}
                onChange={(e) => setFormData({ ...formData, bio: e.target.value })}
                placeholder="Parlez-nous de votre parcours et de vos centres d'intérêt..."
                className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:ring-2 focus:ring-emerald-500 outline-none transition-all resize-none text-sm"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-sm font-bold text-slate-700 flex items-center gap-2">
                <Code size={15} className="text-slate-400" />
                Compétences (séparées par des virgules)
              </label>
              <input
                type="text"
                value={formData.skills}
                onChange={(e) => setFormData({ ...formData, skills: e.target.value })}
                placeholder="Ex: React, Python, Analyse financière, Droit public"
                className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:ring-2 focus:ring-emerald-500 outline-none transition-all text-sm"
              />
            </div>

            <div className="pt-2">
              <button
                type="submit"
                disabled={loading}
                className="w-full flex items-center justify-center gap-2 bg-emerald-600 text-white px-8 py-3.5 rounded-2xl font-bold hover:bg-emerald-700 transition-all shadow-lg shadow-emerald-200/70 disabled:opacity-50"
              >
                {loading ? (
                  'Enregistrement...'
                ) : (
                  <>
                    <Save size={18} />
                    Enregistrer les modifications
                  </>
                )}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};
