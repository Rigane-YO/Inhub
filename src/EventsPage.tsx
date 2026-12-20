import React, { useState, useEffect } from 'react';
import { 
  collection, 
  onSnapshot, 
  query, 
  orderBy, 
  addDoc, 
  updateDoc,
  doc,
  increment
} from 'firebase/firestore';
import { db } from './firebase';
import { useAuth } from './App';
import { UniEvent } from './types';
import { motion, AnimatePresence } from 'framer-motion';
import { format, isSameDay, parseISO } from 'date-fns';
import { fr } from 'date-fns/locale';
import { 
  Calendar, 
  Plus, 
  X, 
  MapPin, 
  Clock, 
  Users, 
  ChevronRight,
  CheckCircle2,
  AlertCircle,
  Tag
} from 'lucide-react';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export const EventsPage = () => {
  const [events, setEvents] = useState<UniEvent[]>([]);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const { profile } = useAuth();
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const q = query(collection(db, 'events'), orderBy('date', 'asc'));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      setEvents(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as UniEvent)));
      setLoading(false);
    });
    return unsubscribe;
  }, []);

  const canCreate = profile?.role === 'admin' || profile?.role === 'teacher';

  const handleRSVP = async (eventId: string) => {
    const eventRef = doc(db, 'events', eventId);
    await updateDoc(eventRef, { rsvpCount: increment(1) });
  };

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-3xl font-bold text-slate-900">Événements</h2>
          <p className="text-slate-500 mt-1">Ne manquez aucun événement sur le campus.</p>
        </div>
        {canCreate && (
          <button
            onClick={() => setIsModalOpen(true)}
            className="flex items-center gap-2 bg-emerald-600 text-white px-6 py-3 rounded-2xl font-bold hover:bg-emerald-700 transition-all shadow-lg shadow-emerald-200"
          >
            <Plus size={20} />
            Créer un événement
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Upcoming Events List */}
        <div className="lg:col-span-2 space-y-6">
          {loading ? (
            Array.from({ length: 3 }).map((_, i) => (
              <div key={i} className="bg-white p-6 rounded-3xl border border-slate-200 animate-pulse h-40" />
            ))
          ) : events.length > 0 ? (
            events.map((event) => (
              <motion.div
                key={event.id}
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                className="bg-white p-6 rounded-3xl border border-slate-200 hover:shadow-lg transition-all flex flex-col sm:flex-row gap-6"
              >
                <div className="flex flex-col items-center justify-center w-24 h-24 bg-emerald-50 rounded-2xl border border-emerald-100 flex-shrink-0">
                  <span className="text-xs font-bold text-emerald-600 uppercase">{format(parseISO(event.date), 'MMM', { locale: fr })}</span>
                  <span className="text-3xl font-bold text-emerald-700 leading-none">{format(parseISO(event.date), 'dd')}</span>
                </div>
                
                <div className="flex-1 space-y-4">
                  <div>
                    <div className="flex items-center gap-2 mb-1">
                      <span className="px-2 py-0.5 bg-slate-100 text-slate-600 rounded-md text-[10px] font-bold uppercase tracking-wider">
                        {event.category}
                      </span>
                    </div>
                    <h3 className="text-xl font-bold text-slate-900">{event.title}</h3>
                    <p className="text-slate-500 text-sm mt-1 line-clamp-2">{event.description}</p>
                  </div>

                  <div className="flex flex-wrap items-center gap-4 text-sm text-slate-500">
                    <div className="flex items-center gap-1.5">
                      <Clock size={16} className="text-slate-400" />
                      {format(parseISO(event.date), 'HH:mm')}
                    </div>
                    <div className="flex items-center gap-1.5">
                      <MapPin size={16} className="text-slate-400" />
                      {event.location}
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Users size={16} className="text-slate-400" />
                      {event.rsvpCount || 0} participants
                    </div>
                  </div>
                </div>

                <div className="flex flex-col justify-center gap-2">
                  <button 
                    onClick={() => handleRSVP(event.id)}
                    className="px-6 py-2.5 bg-emerald-600 text-white rounded-xl font-bold hover:bg-emerald-700 transition-colors text-sm"
                  >
                    Participer
                  </button>
                </div>
              </motion.div>
            ))
          ) : (
            <div className="py-20 text-center bg-white rounded-3xl border border-slate-200 border-dashed">
              <Calendar size={48} className="text-slate-300 mx-auto mb-4" />
              <p className="text-slate-500">Aucun événement prévu pour le moment.</p>
            </div>
          )}
        </div>

        {/* Calendar Widget / Info */}
        <div className="space-y-6">
          <div className="bg-white p-6 rounded-3xl border border-slate-200">
            <h3 className="font-bold text-slate-900 mb-4">Aujourd'hui</h3>
            <div className="space-y-4">
              {events.filter(e => isSameDay(parseISO(e.date), new Date())).length > 0 ? (
                events.filter(e => isSameDay(parseISO(e.date), new Date())).map(e => (
                  <div key={e.id} className="p-3 bg-emerald-50 rounded-xl border border-emerald-100">
                    <p className="text-xs font-bold text-emerald-600 mb-1">{format(parseISO(e.date), 'HH:mm')}</p>
                    <p className="text-sm font-bold text-emerald-900">{e.title}</p>
                  </div>
                ))
              ) : (
                <p className="text-sm text-slate-400">Rien de prévu aujourd'hui.</p>
              )}
            </div>
          </div>

          <div className="bg-slate-900 p-6 rounded-3xl text-white">
            <h3 className="font-bold mb-4">Conseils</h3>
            <ul className="space-y-3 text-sm text-slate-400">
              <li className="flex gap-2">
                <CheckCircle2 size={16} className="text-emerald-500 flex-shrink-0" />
                Activez les notifications pour ne rien rater.
              </li>
              <li className="flex gap-2">
                <CheckCircle2 size={16} className="text-emerald-500 flex-shrink-0" />
                Ajoutez les événements à votre calendrier personnel.
              </li>
            </ul>
          </div>
        </div>
      </div>

      <AnimatePresence>
        {isModalOpen && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setIsModalOpen(false)} className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm" />
            <motion.div initial={{ opacity: 0, scale: 0.9, y: 20 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.9, y: 20 }} className="relative w-full max-w-xl bg-white rounded-3xl shadow-2xl overflow-hidden">
              <div className="p-6 border-b border-slate-100 flex items-center justify-between">
                <h3 className="text-xl font-bold text-slate-900">Créer un événement</h3>
                <button onClick={() => setIsModalOpen(false)} className="p-2 hover:bg-slate-100 rounded-xl transition-colors"><X size={20} /></button>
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
    setLoading(true);
    setError(null);

    const formData = new FormData(e.currentTarget);
    const title = formData.get('title') as string;
    const description = formData.get('description') as string;
    const date = formData.get('date') as string;
    const time = formData.get('time') as string;
    const location = formData.get('location') as string;
    const category = formData.get('category') as string;

    if (!title || !date || !time || !location) {
      setError("Veuillez remplir tous les champs obligatoires.");
      setLoading(false);
      return;
    }

    try {
      const eventDateTime = new Date(`${date}T${time}`).toISOString();
      await addDoc(collection(db, 'events'), {
        title,
        description,
        date: eventDateTime,
        location,
        category,
        rsvpCount: 0,
        authorId: profile?.uid,
        createdAt: new Date().toISOString()
      });
      onClose();
    } catch (err) {
      setError("Une erreur est survenue.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="p-6 space-y-4">
      <div className="space-y-1">
        <label className="text-sm font-bold text-slate-700">Titre</label>
        <input name="title" type="text" placeholder="Ex: Conférence IA" className="w-full px-4 py-2.5 rounded-xl border border-slate-200 focus:ring-2 focus:ring-emerald-500 outline-none" />
      </div>
      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-1">
          <label className="text-sm font-bold text-slate-700">Date</label>
          <input name="date" type="date" className="w-full px-4 py-2.5 rounded-xl border border-slate-200 focus:ring-2 focus:ring-emerald-500 outline-none" />
        </div>
        <div className="space-y-1">
          <label className="text-sm font-bold text-slate-700">Heure</label>
          <input name="time" type="time" className="w-full px-4 py-2.5 rounded-xl border border-slate-200 focus:ring-2 focus:ring-emerald-500 outline-none" />
        </div>
      </div>
      <div className="space-y-1">
        <label className="text-sm font-bold text-slate-700">Lieu</label>
        <input name="location" type="text" placeholder="Ex: Amphi A" className="w-full px-4 py-2.5 rounded-xl border border-slate-200 focus:ring-2 focus:ring-emerald-500 outline-none" />
      </div>
      <div className="space-y-1">
        <label className="text-sm font-bold text-slate-700">Catégorie</label>
        <select name="category" className="w-full px-4 py-2.5 rounded-xl border border-slate-200 focus:ring-2 focus:ring-emerald-500 outline-none bg-white">
          <option value="Académique">Académique</option>
          <option value="Culturel">Culturel</option>
          <option value="Sportif">Sportif</option>
          <option value="Associatif">Associatif</option>
        </select>
      </div>
      <div className="space-y-1">
        <label className="text-sm font-bold text-slate-700">Description</label>
        <textarea name="description" rows={3} className="w-full px-4 py-2.5 rounded-xl border border-slate-200 focus:ring-2 focus:ring-emerald-500 outline-none resize-none"></textarea>
      </div>
      <div className="flex gap-3 pt-4">
        <button type="button" onClick={onClose} className="flex-1 px-6 py-3 rounded-2xl font-bold text-slate-600 hover:bg-slate-50">Annuler</button>
        <button type="submit" disabled={loading} className="flex-1 bg-emerald-600 text-white px-6 py-3 rounded-2xl font-bold hover:bg-emerald-700 disabled:opacity-50">
          {loading ? "Création..." : "Créer"}
        </button>
      </div>
    </form>
  );
};
