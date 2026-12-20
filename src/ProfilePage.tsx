import React, { useState } from 'react';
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
  AlertCircle
} from 'lucide-react';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export const ProfilePage = () => {
  const { profile } = useAuth();
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [formData, setFormData] = useState({
    displayName: profile?.displayName || '',
    major: profile?.major || '',
    bio: profile?.bio || '',
    skills: profile?.skills?.join(', ') || ''
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile) return;

    setLoading(true);
    setSuccess(false);
    setError(null);

    try {
      const userRef = doc(db, 'users', profile.uid);
      await updateDoc(userRef, {
        displayName: formData.displayName,
        major: formData.major,
        bio: formData.bio,
        skills: formData.skills.split(',').map(s => s.trim()).filter(s => s)
      });
      setSuccess(true);
      setTimeout(() => setSuccess(false), 3000);
    } catch (err) {
      setError("Une erreur est survenue lors de la mise à jour.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-8">
      <header>
        <h2 className="text-3xl font-bold text-slate-900">Mon Profil</h2>
        <p className="text-slate-500 mt-1">Gérez vos informations personnelles et académiques.</p>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Profile Card */}
        <div className="lg:col-span-1">
          <div className="bg-white rounded-3xl border border-slate-200 p-8 text-center sticky top-24">
            <div className="relative inline-block mb-6">
              <img 
                src={profile?.photoURL || `https://api.dicebear.com/7.x/avataaars/svg?seed=${profile?.uid}`} 
                alt="Profile" 
                className="w-32 h-32 rounded-3xl border-4 border-emerald-50 shadow-xl"
              />
              <div className="absolute -bottom-2 -right-2 w-10 h-10 bg-emerald-600 rounded-2xl flex items-center justify-center text-white border-4 border-white">
                <UserIcon size={20} />
              </div>
            </div>
            <h3 className="text-xl font-bold text-slate-900">{profile?.displayName || 'Utilisateur'}</h3>
            <p className="text-emerald-600 font-medium text-sm capitalize mb-4">{profile?.role}</p>
            <div className="flex items-center justify-center gap-2 text-slate-500 text-sm">
              <Mail size={16} />
              {profile?.email}
            </div>
            
            <div className="mt-8 pt-8 border-t border-slate-100 space-y-4">
              <div className="flex items-center justify-between text-sm">
                <span className="text-slate-400">Filière</span>
                <span className="font-bold text-slate-900">{profile?.major || 'Non définie'}</span>
              </div>
              <div className="flex items-center justify-between text-sm">
                <span className="text-slate-400">Membre depuis</span>
                <span className="font-bold text-slate-900">{profile?.createdAt ? new Date(profile.createdAt).getFullYear() : '2024'}</span>
              </div>
            </div>
          </div>
        </div>

        {/* Edit Form */}
        <div className="lg:col-span-2">
          <form onSubmit={handleSubmit} className="bg-white rounded-3xl border border-slate-200 p-8 space-y-6">
            {success && (
              <motion.div 
                initial={{ opacity: 0, y: -10 }} 
                animate={{ opacity: 1, y: 0 }} 
                className="p-4 bg-emerald-50 text-emerald-700 rounded-2xl text-sm flex items-center gap-2"
              >
                <CheckCircle2 size={18} />
                Profil mis à jour avec succès !
              </motion.div>
            )}

            {error && (
              <div className="p-4 bg-rose-50 text-rose-600 rounded-2xl text-sm flex items-center gap-2">
                <AlertCircle size={18} />
                {error}
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-2">
                <label className="text-sm font-bold text-slate-700 flex items-center gap-2">
                  <UserIcon size={16} className="text-slate-400" />
                  Nom complet
                </label>
                <input 
                  type="text" 
                  value={formData.displayName}
                  onChange={(e) => setFormData({ ...formData, displayName: e.target.value })}
                  className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:ring-2 focus:ring-emerald-500 outline-none transition-all"
                />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-bold text-slate-700 flex items-center gap-2">
                  <GraduationCap size={16} className="text-slate-400" />
                  Filière
                </label>
                <input 
                  type="text" 
                  value={formData.major}
                  onChange={(e) => setFormData({ ...formData, major: e.target.value })}
                  placeholder="Ex: Informatique"
                  className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:ring-2 focus:ring-emerald-500 outline-none transition-all"
                />
              </div>
            </div>

            <div className="space-y-2">
              <label className="text-sm font-bold text-slate-700 flex items-center gap-2">
                <Book size={16} className="text-slate-400" />
                Bio
              </label>
              <textarea 
                rows={4}
                value={formData.bio}
                onChange={(e) => setFormData({ ...formData, bio: e.target.value })}
                placeholder="Parlez-nous de vous..."
                className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:ring-2 focus:ring-emerald-500 outline-none transition-all resize-none"
              ></textarea>
            </div>

            <div className="space-y-2">
              <label className="text-sm font-bold text-slate-700 flex items-center gap-2">
                <Code size={16} className="text-slate-400" />
                Compétences (séparées par des virgules)
              </label>
              <input 
                type="text" 
                value={formData.skills}
                onChange={(e) => setFormData({ ...formData, skills: e.target.value })}
                placeholder="Ex: React, Python, UI Design"
                className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:ring-2 focus:ring-emerald-500 outline-none transition-all"
              />
            </div>

            <div className="pt-4">
              <button 
                type="submit"
                disabled={loading}
                className="w-full flex items-center justify-center gap-2 bg-emerald-600 text-white px-8 py-4 rounded-2xl font-bold hover:bg-emerald-700 transition-all shadow-lg shadow-emerald-200 disabled:opacity-50"
              >
                {loading ? "Enregistrement..." : (
                  <>
                    <Save size={20} />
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
