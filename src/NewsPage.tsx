import React, { useState, useEffect } from 'react';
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
import { NewsItem } from './types';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Plus,
  Newspaper,
  X,
  Image as ImageIcon,
  Send,
  AlertCircle,
  Trash2,
} from 'lucide-react';
import { cn, safeFormatDate } from './utils';

const CATEGORY_LABELS: Record<NewsItem['category'], string> = {
  official: 'Officiel',
  association: 'Association',
  major: 'Filière',
};

export const NewsPage = () => {
  const [news, setNews] = useState<NewsItem[]>([]);
  const [filterCategory, setFilterCategory] = useState<'all' | NewsItem['category']>('all');
  const [selectedNews, setSelectedNews] = useState<NewsItem | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const { profile } = useAuth();

  useEffect(() => {
    if (!profile) return;
    const q = query(collection(db, 'news'), orderBy('createdAt', 'desc'), limit(50));
    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        setNews(snapshot.docs.map((d) => ({ id: d.id, ...d.data() } as NewsItem)));
        setLoading(false);
      },
      (error) => {
        setLoading(false);
        handleFirestoreError(error, OperationType.LIST, 'news');
      }
    );
    return unsubscribe;
  }, [profile]);

  const canCreate = profile?.role === 'admin' || profile?.role === 'teacher';
  const filteredNews =
    filterCategory === 'all' ? news : news.filter((item) => item.category === filterCategory);

  const handleDelete = async (item: NewsItem, e: React.MouseEvent) => {
    e.stopPropagation();
    setDeleteError(null);
    try {
      await deleteDoc(doc(db, 'news', item.id));
      if (selectedNews?.id === item.id) setSelectedNews(null);
    } catch {
      setDeleteError("Impossible de supprimer cette actualité.");
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-3xl font-bold text-slate-900">Actualités</h2>
          <p className="text-slate-500 mt-1">
            Toutes les annonces officielles, associatives et par filière.
          </p>
        </div>
        {canCreate && (
          <button
            onClick={() => setIsModalOpen(true)}
            className="flex items-center justify-center gap-2 bg-emerald-600 text-white px-6 py-3 rounded-2xl font-bold hover:bg-emerald-700 transition-all shadow-lg shadow-emerald-200/70"
          >
            <Plus size={20} />
            Publier
          </button>
        )}
      </div>

      {/* Category Filter */}
      <div className="flex flex-wrap gap-2">
        {([
          { id: 'all', label: 'Toutes' },
          { id: 'official', label: 'Officiel' },
          { id: 'association', label: 'Associations' },
          { id: 'major', label: 'Filières' },
        ] as const).map((cat) => (
          <button
            key={cat.id}
            onClick={() => setFilterCategory(cat.id)}
            className={cn(
              'px-4 py-2 rounded-xl text-sm font-semibold transition-all border',
              filterCategory === cat.id
                ? 'bg-emerald-600 text-white border-emerald-600 shadow-sm'
                : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
            )}
          >
            {cat.label}
          </button>
        ))}
      </div>

      {deleteError && (
        <div className="p-4 bg-rose-50 text-rose-700 rounded-2xl text-sm flex items-center gap-2 border border-rose-100">
          <AlertCircle size={18} />
          {deleteError}
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {loading ? (
          Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="bg-white rounded-3xl p-6 border border-slate-200 animate-pulse">
              <div className="w-full h-44 bg-slate-100 rounded-2xl mb-4" />
              <div className="h-4 bg-slate-100 rounded w-3/4 mb-2" />
              <div className="h-4 bg-slate-100 rounded w-1/2" />
            </div>
          ))
        ) : filteredNews.length > 0 ? (
          filteredNews.map((item) => {
            const canDelete =
              profile?.role === 'admin' || item.authorId === profile?.uid;
            return (
              <motion.article
                key={item.id}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                onClick={() => setSelectedNews(item)}
                className="bg-white rounded-3xl border border-slate-200 overflow-hidden hover:shadow-xl hover:border-emerald-200 transition-all cursor-pointer group flex flex-col"
              >
                {item.imageUrl ? (
                  <div className="relative h-48 overflow-hidden bg-slate-100">
                    <img
                      src={item.imageUrl}
                      alt={item.title}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                      referrerPolicy="no-referrer"
                    />
                    <div className="absolute top-4 left-4">
                      <span
                        className={cn(
                          'px-3 py-1 rounded-lg text-[11px] font-bold uppercase tracking-wider shadow-sm',
                          item.category === 'official'
                            ? 'bg-blue-600 text-white'
                            : item.category === 'major'
                            ? 'bg-amber-600 text-white'
                            : 'bg-emerald-600 text-white'
                        )}
                      >
                        {CATEGORY_LABELS[item.category]}
                      </span>
                    </div>
                  </div>
                ) : (
                  <div className="px-6 pt-6 flex items-center justify-between">
                    <span
                      className={cn(
                        'px-3 py-1 rounded-lg text-[11px] font-bold uppercase tracking-wider',
                        item.category === 'official'
                          ? 'bg-blue-100 text-blue-700'
                          : item.category === 'major'
                          ? 'bg-amber-100 text-amber-700'
                          : 'bg-emerald-100 text-emerald-700'
                      )}
                    >
                      {CATEGORY_LABELS[item.category]}
                    </span>
                  </div>
                )}

                <div className="p-6 flex-1 flex flex-col">
                  <h3 className="text-lg font-bold text-slate-900 mb-2 line-clamp-2 group-hover:text-emerald-700 transition-colors">
                    {item.title}
                  </h3>
                  <p className="text-slate-600 text-sm mb-6 line-clamp-3 leading-relaxed flex-1">
                    {item.content}
                  </p>

                  <div className="flex items-center justify-between pt-4 border-t border-slate-100">
                    <div className="flex items-center gap-2 min-w-0">
                      <div className="w-8 h-8 bg-emerald-50 text-emerald-700 rounded-full flex items-center justify-center text-xs font-bold flex-shrink-0">
                        {(item.authorName || 'A').charAt(0).toUpperCase()}
                      </div>
                      <span className="text-xs font-medium text-slate-700 truncate">
                        {item.authorName || 'Administration'}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 flex-shrink-0">
                      <span className="text-[11px] font-semibold text-slate-400">
                        {safeFormatDate(item.createdAt)}
                      </span>
                      {canDelete && (
                        <button
                          onClick={(e) => handleDelete(item, e)}
                          title="Supprimer"
                          className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors"
                        >
                          <Trash2 size={15} />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </motion.article>
            );
          })
        ) : (
          <div className="col-span-full py-20 text-center bg-white rounded-3xl border border-dashed border-slate-300">
            <div className="w-16 h-16 bg-slate-100 rounded-2xl flex items-center justify-center text-slate-400 mx-auto mb-4">
              <Newspaper size={32} />
            </div>
            <h3 className="text-lg font-bold text-slate-900">Aucune actualité</h3>
            <p className="text-sm text-slate-500 mt-1">
              {filterCategory === 'all'
                ? 'Revenez plus tard pour les dernières annonces.'
                : 'Aucune publication dans cette catégorie.'}
            </p>
          </div>
        )}
      </div>

      {/* Article Reader Modal */}
      <AnimatePresence>
        {selectedNews && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setSelectedNews(null)}
              className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 16 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 16 }}
              className="relative w-full max-w-2xl max-h-[85vh] bg-white rounded-3xl shadow-2xl overflow-hidden flex flex-col"
            >
              <div className="p-6 border-b border-slate-100 flex items-center justify-between">
                <span
                  className={cn(
                    'px-3 py-1 rounded-lg text-[11px] font-bold uppercase tracking-wider',
                    selectedNews.category === 'official'
                      ? 'bg-blue-100 text-blue-700'
                      : selectedNews.category === 'major'
                      ? 'bg-amber-100 text-amber-700'
                      : 'bg-emerald-100 text-emerald-700'
                  )}
                >
                  {CATEGORY_LABELS[selectedNews.category]}
                </span>
                <button
                  onClick={() => setSelectedNews(null)}
                  className="p-2 hover:bg-slate-100 rounded-xl transition-colors"
                >
                  <X size={20} />
                </button>
              </div>
              <div className="overflow-y-auto p-6 space-y-5">
                {selectedNews.imageUrl && (
                  <img
                    src={selectedNews.imageUrl}
                    alt={selectedNews.title}
                    className="w-full h-64 object-cover rounded-2xl"
                    referrerPolicy="no-referrer"
                  />
                )}
                <div>
                  <h3 className="text-2xl font-bold text-slate-900 mb-2">{selectedNews.title}</h3>
                  <p className="text-xs text-slate-500">
                    Par <span className="font-semibold text-slate-700">{selectedNews.authorName}</span> •{' '}
                    {safeFormatDate(selectedNews.createdAt, 'dd MMMM yyyy à HH:mm')}
                  </p>
                </div>
                <p className="text-slate-700 whitespace-pre-wrap leading-relaxed">
                  {selectedNews.content}
                </p>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Publish Modal */}
      <AnimatePresence>
        {isModalOpen && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsModalOpen(false)}
              className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 16 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 16 }}
              className="relative w-full max-w-2xl bg-white rounded-3xl shadow-2xl overflow-hidden"
            >
              <div className="p-6 border-b border-slate-100 flex items-center justify-between">
                <h3 className="text-xl font-bold text-slate-900">Publier une actualité</h3>
                <button
                  onClick={() => setIsModalOpen(false)}
                  className="p-2 hover:bg-slate-100 rounded-xl transition-colors"
                >
                  <X size={20} />
                </button>
              </div>
              <NewsForm onClose={() => setIsModalOpen(false)} />
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};

const NewsForm = ({ onClose }: { onClose: () => void }) => {
  const { profile } = useAuth();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const isAdmin = profile?.role === 'admin';

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!profile) return;
    setLoading(true);
    setError(null);

    const formData = new FormData(e.currentTarget);
    const title = (formData.get('title') as string).trim();
    const content = (formData.get('content') as string).trim();
    const category = formData.get('category') as NewsItem['category'];
    const imageUrl = (formData.get('imageUrl') as string).trim();

    if (!title || !content) {
      setError('Veuillez remplir le titre et le contenu.');
      setLoading(false);
      return;
    }

    if (imageUrl && !/^https?:\/\//i.test(imageUrl)) {
      setError("L'URL de l'image doit commencer par http:// ou https://");
      setLoading(false);
      return;
    }

    try {
      await addDoc(collection(db, 'news'), {
        title: title.slice(0, 200),
        content: content.slice(0, 10000),
        category: !isAdmin && category === 'official' ? 'major' : category,
        imageUrl: imageUrl ? imageUrl.slice(0, 1000) : null,
        authorId: profile.uid,
        authorName: (profile.displayName || profile.email || 'Anonyme').slice(0, 120),
        createdAt: new Date().toISOString(),
      });
      onClose();
    } catch (err) {
      console.error(err);
      setError("Une erreur est survenue lors de la publication. Vérifiez vos permissions.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="p-6 space-y-5">
      {error && (
        <div className="p-4 bg-rose-50 text-rose-600 rounded-2xl text-sm flex items-center gap-2">
          <AlertCircle size={18} />
          {error}
        </div>
      )}

      <div className="space-y-2">
        <label className="text-sm font-bold text-slate-700">Titre</label>
        <input
          name="title"
          type="text"
          maxLength={200}
          placeholder="Ex: Résultats des examens du S1"
          className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:ring-2 focus:ring-emerald-500 focus:border-transparent outline-none transition-all"
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="space-y-2">
          <label className="text-sm font-bold text-slate-700">Catégorie</label>
          <select
            name="category"
            defaultValue={isAdmin ? 'official' : 'major'}
            className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:ring-2 focus:ring-emerald-500 focus:border-transparent outline-none transition-all bg-white"
          >
            {isAdmin && <option value="official">Officiel</option>}
            <option value="association">Association</option>
            <option value="major">Filière</option>
          </select>
        </div>
        <div className="space-y-2">
          <label className="text-sm font-bold text-slate-700">URL de l'image (Optionnel)</label>
          <div className="relative">
            <ImageIcon
              size={18}
              className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400"
            />
            <input
              name="imageUrl"
              type="url"
              placeholder="https://..."
              className="w-full pl-11 pr-4 py-3 rounded-xl border border-slate-200 focus:ring-2 focus:ring-emerald-500 focus:border-transparent outline-none transition-all"
            />
          </div>
        </div>
      </div>

      <div className="space-y-2">
        <label className="text-sm font-bold text-slate-700">Contenu</label>
        <textarea
          name="content"
          rows={6}
          maxLength={10000}
          placeholder="Détails de l'annonce..."
          className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:ring-2 focus:ring-emerald-500 focus:border-transparent outline-none transition-all resize-none"
        />
      </div>

      <div className="flex gap-3 pt-2">
        <button
          type="button"
          onClick={onClose}
          className="flex-1 px-6 py-3 rounded-2xl font-bold text-slate-600 hover:bg-slate-50 transition-colors"
        >
          Annuler
        </button>
        <button
          type="submit"
          disabled={loading}
          className="flex-1 flex items-center justify-center gap-2 bg-emerald-600 text-white px-6 py-3 rounded-2xl font-bold hover:bg-emerald-700 transition-all disabled:opacity-50"
        >
          {loading ? (
            'Publication...'
          ) : (
            <>
              <Send size={18} />
              Publier
            </>
          )}
        </button>
      </div>
    </form>
  );
};
