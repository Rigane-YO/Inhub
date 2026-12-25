import React, { useState, useEffect } from 'react';
import {
  collection,
  onSnapshot,
  query,
  orderBy,
  addDoc,
  deleteDoc,
  doc,
  increment,
  getDoc,
  writeBatch,
  limit,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import { useAuth } from './App';
import { UniEvent } from './types';
import { motion, AnimatePresence } from 'framer-motion';
import { isSameDay, parseISO, isValid } from 'date-fns';
import {
  Calendar,
  Plus,
  X,
  MapPin,
  Clock,
  Users,
  CheckCircle2,
  AlertCircle,
  Download,
  Trash2,
} from 'lucide-react';
import { cn, downloadEventIcs, safeFormatDate } from './utils';

export const EventsPage = () => {
  const [events, setEvents] = useState<UniEvent[]>([]);
  const [rsvpedIds, setRsvpedIds] = useState<Set<string>>(new Set());
  const [selectedCategory, setSelectedCategory] = useState<string>('Toutes');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const { profile } = useAuth();

  useEffect(() => {
    if (!profile) return;
    const q = query(collection(db, 'events'), orderBy('date', 'asc'), limit(50));
    const unsubscribe = onSnapshot(
      q,
      async (snapshot) => {
        const list = snapshot.docs.map((d) => ({ id: d.id, ...d.data() } as UniEvent));
        setEvents(list);
        setLoading(false);

        // Check current user's RSVP state for visible events
        const checks = await Promise.all(
          list.map(async (ev) => {
            try {
              const rsvpSnap = await getDoc(doc(db, 'events', ev.id, 'rsvps', profile.uid));
              return rsvpSnap.exists() ? ev.id : null;
            } catch {
              return null;
            }
          })
        );
        setRsvpedIds(new Set(checks.filter(Boolean) as string[]));
      },
      (error) => {
        setLoading(false);
        handleFirestoreError(error, OperationType.LIST, 'events');
      }
    );
    return unsubscribe;
  }, [profile]);

  const canCreate = profile?.role === 'admin' || profile?.role === 'teacher';

  const handleToggleRSVP = async (event: UniEvent) => {
    if (!profile) return;
    const isGoing = rsvpedIds.has(event.id);
    const rsvpRef = doc(db, 'events', event.id, 'rsvps', profile.uid);
    const eventRef = doc(db, 'events', event.id);

    try {
      const batch = writeBatch(db);
      if (isGoing) {
        batch.delete(rsvpRef);
        batch.update(eventRef, {
          rsvpCount: Math.max(0, (event.rsvpCount || 0) - 1),
        });
      } else {
        batch.set(rsvpRef, {
          userId: profile.uid,
          eventId: event.id,
          createdAt: new Date().toISOString(),
        });
        batch.update(eventRef, { rsvpCount: increment(1) });
      }
      await batch.commit();
      setRsvpedIds((prev) => {
        const next = new Set(prev);
        if (isGoing) next.delete(event.id);
        else next.add(event.id);
        return next;
      });
    } catch (err) {
      console.error('RSVP error:', err);
    }
  };

  const handleDelete = async (eventId: string) => {
    try {
      await deleteDoc(doc(db, 'events', eventId));
    } catch (err) {
      console.error(err);
    }
  };

  const categories = ['Toutes', 'Académique', 'Culturel', 'Sportif', 'Associatif'];
  const filteredEvents =
    selectedCategory === 'Toutes'
      ? events
      : events.filter((e) => e.category === selectedCategory);

  const todayEvents = events.filter((e) => {
    const parsed = parseISO(e.date);
    return isValid(parsed) && isSameDay(parsed, new Date());
  });

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-3xl font-bold text-slate-900">Événements</h2>
          <p className="text-slate-500 mt-1">
            Ne manquez aucun rendez-vous sur le campus. Exportez en iCal (.ics).
          </p>
        </div>
        {canCreate && (
          <button
            onClick={() => setIsModalOpen(true)}
            className="flex items-center justify-center gap-2 bg-emerald-600 text-white px-6 py-3 rounded-2xl font-bold hover:bg-emerald-700 transition-all shadow-lg shadow-emerald-200/70"
          >
            <Plus size={20} />
            Créer un événement
          </button>
        )}
      </div>

      {/* Category Filter */}
      <div className="flex flex-wrap gap-2">
        {categories.map((cat) => (
          <button
            key={cat}
            onClick={() => setSelectedCategory(cat)}
            className={cn(
              'px-4 py-2 rounded-xl text-sm font-semibold transition-all border',
              selectedCategory === cat
                ? 'bg-emerald-600 text-white border-emerald-600 shadow-sm'
                : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
            )}
          >
            {cat}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Upcoming Events List */}
        <div className="lg:col-span-2 space-y-5">
          {loading ? (
            Array.from({ length: 3 }).map((_, i) => (
              <div
                key={i}
                className="bg-white p-6 rounded-3xl border border-slate-200 animate-pulse h-40"
              />
            ))
          ) : filteredEvents.length > 0 ? (
            filteredEvents.map((event) => {
              const isGoing = rsvpedIds.has(event.id);
              const canDelete =
                profile?.role === 'admin' || event.authorId === profile?.uid;
              return (
                <motion.div
                  key={event.id}
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="bg-white p-6 rounded-3xl border border-slate-200 hover:shadow-lg transition-all flex flex-col sm:flex-row gap-6"
                >
                  <div className="flex flex-col items-center justify-center w-24 h-24 bg-emerald-50 rounded-2xl border border-emerald-100 flex-shrink-0">
                    <span className="text-xs font-bold text-emerald-600 uppercase">
                      {safeFormatDate(event.date, 'MMM')}
                    </span>
                    <span className="text-3xl font-bold text-emerald-700 leading-none mt-1">
                      {safeFormatDate(event.date, 'dd')}
                    </span>
                  </div>

                  <div className="flex-1 space-y-3 min-w-0">
                    <div>
                      <div className="flex items-center gap-2 mb-1.5">
                        <span className="px-2.5 py-0.5 bg-slate-100 text-slate-600 rounded-md text-[10px] font-bold uppercase tracking-wider">
                          {event.category}
                        </span>
                      </div>
                      <h3 className="text-xl font-bold text-slate-900">{event.title}</h3>
                      {event.description && (
                        <p className="text-slate-500 text-sm mt-1 line-clamp-2">
                          {event.description}
                        </p>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-4 text-sm text-slate-500">
                      <div className="flex items-center gap-1.5">
                        <Clock size={15} className="text-slate-400" />
                        {safeFormatDate(event.date, 'HH:mm')}
                      </div>
                      <div className="flex items-center gap-1.5">
                        <MapPin size={15} className="text-slate-400" />
                        {event.location}
                      </div>
                      <div className="flex items-center gap-1.5">
                        <Users size={15} className="text-slate-400" />
                        {event.rsvpCount || 0} inscrit{(event.rsvpCount || 0) > 1 ? 's' : ''}
                      </div>
                    </div>
                  </div>

                  <div className="flex sm:flex-col justify-center gap-2 flex-shrink-0">
                    <button
                      onClick={() => handleToggleRSVP(event)}
                      className={cn(
                        'px-5 py-2.5 rounded-xl font-bold transition-colors text-sm flex items-center justify-center gap-1.5',
                        isGoing
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100'
                          : 'bg-emerald-600 text-white hover:bg-emerald-700'
                      )}
                    >
                      {isGoing && <CheckCircle2 size={15} />}
                      {isGoing ? 'Inscrit' : 'Participer'}
                    </button>
                    <button
                      onClick={() => downloadEventIcs(event)}
                      className="px-4 py-2 bg-slate-100 text-slate-700 rounded-xl font-semibold hover:bg-slate-200 transition-colors text-xs flex items-center justify-center gap-1.5"
                      title="Exporter au format iCal"
                    >
                      <Download size={14} />
                      Export iCal
                    </button>
                    {canDelete && (
                      <button
                        onClick={() => handleDelete(event.id)}
                        className="px-3 py-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-xl transition-colors text-xs flex items-center justify-center gap-1"
                      >
                        <Trash2 size={14} />
                        Supprimer
                      </button>
                    )}
                  </div>
                </motion.div>
              );
            })
          ) : (
            <div className="py-20 text-center bg-white rounded-3xl border border-slate-200 border-dashed">
              <Calendar size={44} className="text-slate-300 mx-auto mb-3" />
              <p className="text-slate-500">Aucun événement prévu dans cette catégorie.</p>
            </div>
          )}
        </div>

        {/* Sidebar Widgets */}
        <div className="space-y-6">
          <div className="bg-white p-6 rounded-3xl border border-slate-200">
            <h3 className="font-bold text-slate-900 mb-4">Aujourd'hui</h3>
            <div className="space-y-3">
              {todayEvents.length > 0 ? (
                todayEvents.map((e) => (
                  <div
                    key={e.id}
                    className="p-3.5 bg-emerald-50 rounded-2xl border border-emerald-100"
                  >
                    <p className="text-xs font-bold text-emerald-700 mb-0.5">
                      {safeFormatDate(e.date, 'HH:mm')} • {e.location}
                    </p>
                    <p className="text-sm font-bold text-emerald-950">{e.title}</p>
                  </div>
                ))
              ) : (
                <p className="text-sm text-slate-400">Rien de prévu aujourd'hui.</p>
              )}
            </div>
          </div>

          <div className="bg-slate-900 p-6 rounded-3xl text-white">
            <h3 className="font-bold mb-3">Export calendrier</h3>
            <ul className="space-y-3 text-sm text-slate-300">
              <li className="flex gap-2">
                <CheckCircle2 size={16} className="text-emerald-400 flex-shrink-0 mt-0.5" />
                Cliquez sur « Export iCal » pour importer l'événement dans Google Agenda ou Apple Calendar.
              </li>
              <li className="flex gap-2">
                <CheckCircle2 size={16} className="text-emerald-400 flex-shrink-0 mt-0.5" />
                Votre RSVP est synchronisé en temps réel sur votre compte.
              </li>
            </ul>
          </div>
        </div>
      </div>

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
              className="relative w-full max-w-xl bg-white rounded-3xl shadow-2xl overflow-hidden"
            >
              <div className="p-6 border-b border-slate-100 flex items-center justify-between">
                <h3 className="text-xl font-bold text-slate-900">Créer un événement</h3>
                <button
                  onClick={() => setIsModalOpen(false)}
                  className="p-2 hover:bg-slate-100 rounded-xl transition-colors"
                >
                  <X size={20} />
                </button>
              </div>
              <EventForm onClose={() => setIsModalOpen(false)} />
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};

const EventForm = ({ onClose }: { onClose: () => void }) => {
  const { profile } = useAuth();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!profile) return;
    setLoading(true);
    setError(null);

    const formData = new FormData(e.currentTarget);
    const title = (formData.get('title') as string).trim();
    const description = (formData.get('description') as string).trim();
    const date = formData.get('date') as string;
    const time = formData.get('time') as string;
    const location = (formData.get('location') as string).trim();
    const category = formData.get('category') as string;

    if (!title || !date || !time || !location) {
      setError('Veuillez remplir le titre, la date, l’heure et le lieu.');
      setLoading(false);
      return;
    }

    try {
      const eventDateTime = new Date(`${date}T${time}`).toISOString();
      await addDoc(collection(db, 'events'), {
        title: title.slice(0, 200),
        description: description.slice(0, 3000),
        date: eventDateTime,
        location: location.slice(0, 200),
        category,
        rsvpCount: 0,
        authorId: profile.uid,
        createdAt: new Date().toISOString(),
      });
      onClose();
    } catch (err) {
      console.error(err);
      setError('Une erreur est survenue lors de la création.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="p-6 space-y-4">
      {error && (
        <div className="p-3.5 bg-rose-50 text-rose-600 rounded-2xl text-sm flex items-center gap-2">
          <AlertCircle size={18} />
          {error}
        </div>
      )}
      <div className="space-y-1">
        <label className="text-sm font-bold text-slate-700">Titre</label>
        <input
          name="title"
          type="text"
          maxLength={200}
          placeholder="Ex: Conférence IA & Développement à Madagascar"
          className="w-full px-4 py-2.5 rounded-xl border border-slate-200 focus:ring-2 focus:ring-emerald-500 outline-none"
        />
      </div>
      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-1">
          <label className="text-sm font-bold text-slate-700">Date</label>
          <input
            name="date"
            type="date"
            className="w-full px-4 py-2.5 rounded-xl border border-slate-200 focus:ring-2 focus:ring-emerald-500 outline-none"
          />
        </div>
        <div className="space-y-1">
          <label className="text-sm font-bold text-slate-700">Heure</label>
          <input
            name="time"
            type="time"
            className="w-full px-4 py-2.5 rounded-xl border border-slate-200 focus:ring-2 focus:ring-emerald-500 outline-none"
          />
        </div>
      </div>
      <div className="space-y-1">
        <label className="text-sm font-bold text-slate-700">Lieu</label>
        <input
          name="location"
          type="text"
          maxLength={200}
          placeholder="Ex: Amphi A - Ankatso"
          className="w-full px-4 py-2.5 rounded-xl border border-slate-200 focus:ring-2 focus:ring-emerald-500 outline-none"
        />
      </div>
      <div className="space-y-1">
        <label className="text-sm font-bold text-slate-700">Catégorie</label>
        <select
          name="category"
          className="w-full px-4 py-2.5 rounded-xl border border-slate-200 focus:ring-2 focus:ring-emerald-500 outline-none bg-white"
        >
          <option value="Académique">Académique</option>
          <option value="Culturel">Culturel</option>
          <option value="Sportif">Sportif</option>
          <option value="Associatif">Associatif</option>
        </select>
      </div>
      <div className="space-y-1">
        <label className="text-sm font-bold text-slate-700">Description</label>
        <textarea
          name="description"
          rows={3}
          maxLength={3000}
          className="w-full px-4 py-2.5 rounded-xl border border-slate-200 focus:ring-2 focus:ring-emerald-500 outline-none resize-none"
        />
      </div>
      <div className="flex gap-3 pt-2">
        <button
          type="button"
          onClick={onClose}
          className="flex-1 px-6 py-3 rounded-2xl font-bold text-slate-600 hover:bg-slate-50"
        >
          Annuler
        </button>
        <button
          type="submit"
          disabled={loading}
          className="flex-1 bg-emerald-600 text-white px-6 py-3 rounded-2xl font-bold hover:bg-emerald-700 disabled:opacity-50"
        >
          {loading ? 'Création...' : 'Créer'}
        </button>
      </div>
    </form>
  );
};
