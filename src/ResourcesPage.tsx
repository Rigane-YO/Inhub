import React, { useState, useEffect, useMemo } from 'react';
import {
  collection,
  onSnapshot,
  query,
  orderBy,
  addDoc,
  deleteDoc,
  doc,
  limit,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import { useAuth } from './App';
import { Resource, Major } from './types';
import { motion, AnimatePresence } from 'framer-motion';
import {
  BookOpen,
  FileText,
  Video,
  ExternalLink,
  Plus,
  Search,
  Filter,
  X,
  AlertCircle,
  Trash2,
  FolderPlus,
} from 'lucide-react';
import { cn } from './utils';

export const ResourcesPage = () => {
  const [majors, setMajors] = useState<Major[]>([]);
  const [resourcesByMajor, setResourcesByMajor] = useState<Record<string, Resource[]>>({});
  const [selectedMajor, setSelectedMajor] = useState<string | null>(null);
  const [selectedType, setSelectedType] = useState<'all' | Resource['type']>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [isAddResourceOpen, setIsAddResourceOpen] = useState(false);
  const [isAddMajorOpen, setIsAddMajorOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const { profile } = useAuth();

  const canManageResources = profile?.role === 'admin' || profile?.role === 'teacher';
  const isAdmin = profile?.role === 'admin';

  // Listen to majors collection
  useEffect(() => {
    if (!profile) return;
    const unsubMajors = onSnapshot(
      query(collection(db, 'majors'), limit(50)),
      (snapshot) => {
        const list = snapshot.docs.map((d) => ({ id: d.id, ...d.data() } as Major));
        list.sort((a, b) => a.name.localeCompare(b.name, 'fr'));
        setMajors(list);
        if (list.length === 0) setLoading(false);
      },
      (error) => {
        setLoading(false);
        handleFirestoreError(error, OperationType.LIST, 'majors');
      }
    );
    return unsubMajors;
  }, [profile]);

  // Listen to /majors/{majorId}/resources subcollections matching firestore.rules
  useEffect(() => {
    if (!profile || majors.length === 0) {
      setResourcesByMajor({});
      return;
    }

    const activeMajors = selectedMajor
      ? majors.filter((m) => m.id === selectedMajor)
      : majors;

    const unsubs = activeMajors.map((major) => {
      const path = `majors/${major.id}/resources`;
      const q = query(collection(db, path), orderBy('createdAt', 'desc'), limit(50));
      return onSnapshot(
        q,
        (snapshot) => {
          const items = snapshot.docs.map(
            (d) => ({ id: d.id, ...d.data(), majorId: major.id } as Resource)
          );
          setResourcesByMajor((prev) => ({ ...prev, [major.id]: items }));
          setLoading(false);
        },
        (error) => {
          setLoading(false);
          handleFirestoreError(error, OperationType.LIST, path);
        }
      );
    });

    return () => {
      unsubs.forEach((unsub) => unsub());
    };
  }, [profile, majors, selectedMajor]);

  const allResources = useMemo(() => {
    const activeIds = selectedMajor
      ? [selectedMajor]
      : majors.map((m) => m.id);
    const list: Resource[] = [];
    activeIds.forEach((id) => {
      if (resourcesByMajor[id]) {
        list.push(...resourcesByMajor[id]);
      }
    });
    return list.sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  }, [majors, resourcesByMajor, selectedMajor]);

  const filteredResources = useMemo(() => {
    const term = searchQuery.trim().toLowerCase();
    return allResources.filter((r) => {
      const matchesSearch =
        !term ||
        r.title.toLowerCase().includes(term) ||
        (r.category || '').toLowerCase().includes(term);
      const matchesType = selectedType === 'all' || r.type === selectedType;
      return matchesSearch && matchesType;
    });
  }, [allResources, searchQuery, selectedType]);

  const handleDeleteResource = async (resource: Resource, e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    try {
      await deleteDoc(doc(db, 'majors', resource.majorId, 'resources', resource.id));
    } catch (err) {
      console.error(err);
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-3xl font-bold text-slate-900">Ressources Académiques</h2>
          <p className="text-slate-500 mt-1">
            Accédez aux cours PDF, vidéos, TD et tutoriels classés par filière.
          </p>
        </div>
        <div className="flex gap-2.5 flex-wrap">
          {isAdmin && (
            <button
              onClick={() => setIsAddMajorOpen(true)}
              className="flex items-center gap-2 bg-white border border-slate-200 text-slate-700 px-4 py-3 rounded-2xl font-bold hover:bg-slate-50 transition-all text-sm"
            >
              <FolderPlus size={18} />
              Nouvelle filière
            </button>
          )}
          {canManageResources && majors.length > 0 && (
            <button
              onClick={() => setIsAddResourceOpen(true)}
              className="flex items-center gap-2 bg-emerald-600 text-white px-5 py-3 rounded-2xl font-bold hover:bg-emerald-700 transition-all shadow-lg shadow-emerald-200/70 text-sm"
            >
              <Plus size={18} />
              Ajouter une ressource
            </button>
          )}
        </div>
      </div>

      <div className="flex flex-col lg:flex-row gap-8">
        {/* Filters Sidebar */}
        <div className="lg:w-64 space-y-6">
          <div className="bg-white p-5 rounded-3xl border border-slate-200">
            <h3 className="font-bold text-slate-900 mb-3 flex items-center gap-2 text-sm">
              <Filter size={16} className="text-emerald-600" />
              Filières
            </h3>
            <div className="space-y-1">
              <button
                onClick={() => setSelectedMajor(null)}
                className={cn(
                  'w-full text-left px-3.5 py-2.5 rounded-xl text-sm transition-all',
                  !selectedMajor
                    ? 'bg-emerald-50 text-emerald-700 font-bold'
                    : 'text-slate-600 hover:bg-slate-50'
                )}
              >
                Toutes les filières
              </button>
              {majors.map((major) => (
                <button
                  key={major.id}
                  onClick={() => setSelectedMajor(major.id)}
                  className={cn(
                    'w-full text-left px-3.5 py-2.5 rounded-xl text-sm transition-all',
                    selectedMajor === major.id
                      ? 'bg-emerald-50 text-emerald-700 font-bold'
                      : 'text-slate-600 hover:bg-slate-50'
                  )}
                >
                  {major.name}
                </button>
              ))}
              {majors.length === 0 && (
                <p className="text-xs text-slate-400 px-3 py-2">
                  Aucune filière créée pour le moment.
                </p>
              )}
            </div>
          </div>

          <div className="bg-white p-5 rounded-3xl border border-slate-200">
            <h3 className="font-bold text-slate-900 mb-3 text-sm">Format</h3>
            <div className="space-y-1">
              {([
                { id: 'all', label: 'Tous les formats' },
                { id: 'pdf', label: 'Documents PDF' },
                { id: 'video', label: 'Vidéos' },
                { id: 'tutorial', label: 'Tutoriels' },
              ] as const).map((t) => (
                <button
                  key={t.id}
                  onClick={() => setSelectedType(t.id)}
                  className={cn(
                    'w-full text-left px-3.5 py-2 rounded-xl text-sm transition-all',
                    selectedType === t.id
                      ? 'bg-slate-900 text-white font-semibold'
                      : 'text-slate-600 hover:bg-slate-50'
                  )}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Main Content */}
        <div className="flex-1 space-y-5">
          <div className="relative">
            <Search
              size={18}
              className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400"
            />
            <input
              type="text"
              placeholder="Rechercher un cours, un TD, un tutoriel..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-11 pr-4 py-3.5 rounded-2xl border border-slate-200 focus:ring-2 focus:ring-emerald-500 outline-none bg-white text-sm"
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {loading ? (
              Array.from({ length: 4 }).map((_, i) => (
                <div
                  key={i}
                  className="bg-white p-6 rounded-3xl border border-slate-200 animate-pulse h-28"
                />
              ))
            ) : filteredResources.length > 0 ? (
              filteredResources.map((resource) => (
                <motion.a
                  key={`${resource.majorId}-${resource.id}`}
                  href={resource.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="bg-white p-5 rounded-3xl border border-slate-200 hover:border-emerald-400 hover:shadow-lg transition-all flex items-center gap-4 group"
                >
                  <div
                    className={cn(
                      'w-14 h-14 rounded-2xl flex items-center justify-center flex-shrink-0',
                      resource.type === 'pdf'
                        ? 'bg-rose-50 text-rose-600'
                        : resource.type === 'video'
                        ? 'bg-blue-50 text-blue-600'
                        : 'bg-emerald-50 text-emerald-600'
                    )}
                  >
                    {resource.type === 'pdf' ? (
                      <FileText size={26} />
                    ) : resource.type === 'video' ? (
                      <Video size={26} />
                    ) : (
                      <BookOpen size={26} />
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <h4 className="font-bold text-slate-900 group-hover:text-emerald-700 transition-colors truncate">
                      {resource.title}
                    </h4>
                    <p className="text-xs text-slate-500 mt-1 truncate">
                      {majors.find((m) => m.id === resource.majorId)?.name || 'Filière'}
                      {resource.category ? ` • ${resource.category}` : ''}
                    </p>
                  </div>
                  <div className="flex items-center gap-1 flex-shrink-0">
                    {canManageResources && (
                      <button
                        onClick={(e) => handleDeleteResource(resource, e)}
                        className="p-2 text-slate-300 hover:text-rose-600 hover:bg-rose-50 rounded-xl transition-colors"
                        title="Supprimer"
                      >
                        <Trash2 size={16} />
                      </button>
                    )}
                    <ExternalLink
                      size={18}
                      className="text-slate-300 group-hover:text-emerald-600 transition-colors"
                    />
                  </div>
                </motion.a>
              ))
            ) : (
              <div className="col-span-full py-20 text-center bg-white rounded-3xl border border-dashed border-slate-300">
                <BookOpen size={40} className="text-slate-300 mx-auto mb-3" />
                <p className="text-slate-600 font-semibold">Aucune ressource trouvée.</p>
                <p className="text-xs text-slate-400 mt-1">
                  {majors.length === 0
                    ? "Les administrateurs peuvent créer les filières pour commencer."
                    : 'Les enseignants et administrateurs peuvent ajouter des cours PDF, vidéos ou tutoriels.'}
                </p>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Add Major Modal */}
      <AnimatePresence>
        {isAddMajorOpen && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsAddMajorOpen(false)}
              className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 16 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 16 }}
              className="relative w-full max-w-md bg-white rounded-3xl shadow-2xl overflow-hidden"
            >
              <div className="p-6 border-b border-slate-100 flex items-center justify-between">
                <h3 className="text-xl font-bold text-slate-900">Nouvelle filière</h3>
                <button
                  onClick={() => setIsAddMajorOpen(false)}
                  className="p-2 hover:bg-slate-100 rounded-xl"
                >
                  <X size={20} />
                </button>
              </div>
              <AddMajorForm onClose={() => setIsAddMajorOpen(false)} />
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Add Resource Modal */}
      <AnimatePresence>
        {isAddResourceOpen && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsAddResourceOpen(false)}
              className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 16 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 16 }}
              className="relative w-full max-w-lg bg-white rounded-3xl shadow-2xl overflow-hidden"
            >
              <div className="p-6 border-b border-slate-100 flex items-center justify-between">
                <h3 className="text-xl font-bold text-slate-900">Ajouter une ressource</h3>
                <button
                  onClick={() => setIsAddResourceOpen(false)}
                  className="p-2 hover:bg-slate-100 rounded-xl"
                >
                  <X size={20} />
                </button>
              </div>
              <AddResourceForm
                majors={majors}
                defaultMajorId={selectedMajor || majors[0]?.id || ''}
                onClose={() => setIsAddResourceOpen(false)}
              />
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};

const AddMajorForm = ({ onClose }: { onClose: () => void }) => {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Veuillez saisir le nom de la filière.');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      await addDoc(collection(db, 'majors'), {
        name: name.trim().slice(0, 120),
        description: description.trim().slice(0, 1000),
      });
      onClose();
    } catch (err) {
      console.error(err);
      setError("Impossible d'ajouter la filière.");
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
        <label className="text-sm font-bold text-slate-700">Nom de la filière</label>
        <input
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Ex: Informatique & Télécoms"
          maxLength={120}
          className="w-full px-4 py-2.5 rounded-xl border border-slate-200 focus:ring-2 focus:ring-emerald-500 outline-none"
        />
      </div>
      <div className="space-y-1">
        <label className="text-sm font-bold text-slate-700">Description (optionnel)</label>
        <textarea
          rows={3}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          maxLength={1000}
          placeholder="Présentation, syllabus, débouchés..."
          className="w-full px-4 py-2.5 rounded-xl border border-slate-200 focus:ring-2 focus:ring-emerald-500 outline-none resize-none"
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
          {loading ? 'Création...' : 'Créer'}
        </button>
      </div>
    </form>
  );
};

const AddResourceForm = ({
  majors,
  defaultMajorId,
  onClose,
}: {
  majors: Major[];
  defaultMajorId: string;
  onClose: () => void;
}) => {
  const [title, setTitle] = useState('');
  const [majorId, setMajorId] = useState(defaultMajorId);
  const [type, setType] = useState<Resource['type']>('pdf');
  const [category, setCategory] = useState('Cours');
  const [url, setUrl] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !majorId || !url.trim()) {
      setError('Veuillez remplir tous les champs obligatoires.');
      return;
    }
    if (!/^https?:\/\//i.test(url.trim())) {
      setError("L'URL doit commencer par http:// ou https://");
      return;
    }
    setLoading(true);
    setError(null);
    try {
      await addDoc(collection(db, 'majors', majorId, 'resources'), {
        title: title.trim().slice(0, 200),
        type,
        url: url.trim().slice(0, 1000),
        majorId,
        category: category.trim().slice(0, 80),
        createdAt: new Date().toISOString(),
      });
      onClose();
    } catch (err) {
      console.error(err);
      setError("Impossible d'ajouter la ressource.");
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
        <label className="text-sm font-bold text-slate-700">Titre</label>
        <input
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Ex: Polycopié Algorithmique S1"
          maxLength={200}
          className="w-full px-4 py-2.5 rounded-xl border border-slate-200 focus:ring-2 focus:ring-emerald-500 outline-none"
        />
      </div>
      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-1">
          <label className="text-sm font-bold text-slate-700">Filière</label>
          <select
            value={majorId}
            onChange={(e) => setMajorId(e.target.value)}
            className="w-full px-4 py-2.5 rounded-xl border border-slate-200 focus:ring-2 focus:ring-emerald-500 outline-none bg-white"
          >
            {majors.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
          </select>
        </div>
        <div className="space-y-1">
          <label className="text-sm font-bold text-slate-700">Format</label>
          <select
            value={type}
            onChange={(e) => setType(e.target.value as Resource['type'])}
            className="w-full px-4 py-2.5 rounded-xl border border-slate-200 focus:ring-2 focus:ring-emerald-500 outline-none bg-white"
          >
            <option value="pdf">PDF / Support</option>
            <option value="video">Vidéo</option>
            <option value="tutorial">Tutoriel</option>
          </select>
        </div>
      </div>
      <div className="space-y-1">
        <label className="text-sm font-bold text-slate-700">Catégorie</label>
        <input
          type="text"
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          placeholder="Ex: Cours, TD, Annales, Syllabus"
          maxLength={80}
          className="w-full px-4 py-2.5 rounded-xl border border-slate-200 focus:ring-2 focus:ring-emerald-500 outline-none"
        />
      </div>
      <div className="space-y-1">
        <label className="text-sm font-bold text-slate-700">Lien (URL)</label>
        <input
          type="url"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          placeholder="https://..."
          maxLength={1000}
          className="w-full px-4 py-2.5 rounded-xl border border-slate-200 focus:ring-2 focus:ring-emerald-500 outline-none"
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
          {loading ? 'Ajout...' : 'Ajouter'}
        </button>
      </div>
    </form>
  );
};
