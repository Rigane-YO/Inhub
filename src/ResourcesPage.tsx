import React, { useState, useEffect } from 'react';
import { 
  collection, 
  onSnapshot, 
  query, 
  orderBy, 
  addDoc, 
  where
} from 'firebase/firestore';
import { db } from './firebase';
import { useAuth } from './App';
import { Resource, Major } from './types';
import { motion } from 'framer-motion';
import { 
  BookOpen, 
  FileText, 
  Video, 
  ExternalLink, 
  Plus, 
  Search, 
  Filter,
  Download,
  X
} from 'lucide-react';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export const ResourcesPage = () => {
  const [resources, setResources] = useState<Resource[]>([]);
  const [majors, setMajors] = useState<Major[]>([]);
  const [selectedMajor, setSelectedMajor] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const { profile } = useAuth();

  useEffect(() => {
    // Fetch majors
    const unsubMajors = onSnapshot(collection(db, 'majors'), (snapshot) => {
      setMajors(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Major)));
    });

    // Fetch resources
    const q = query(collection(db, 'resources'), orderBy('createdAt', 'desc'));
    const unsubResources = onSnapshot(q, (snapshot) => {
      setResources(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Resource)));
      setLoading(false);
    });

    return () => {
      unsubMajors();
      unsubResources();
    };
  }, []);

  const filteredResources = resources.filter(r => {
    const matchesSearch = r.title.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesMajor = !selectedMajor || r.majorId === selectedMajor;
    return matchesSearch && matchesMajor;
  });

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-3xl font-bold text-slate-900">Ressources Académiques</h2>
          <p className="text-slate-500 mt-1">Accédez aux cours, TD et tutoriels par filière.</p>
        </div>
      </div>

      <div className="flex flex-col lg:flex-row gap-8">
        {/* Filters Sidebar */}
        <div className="lg:w-64 space-y-6">
          <div className="bg-white p-6 rounded-3xl border border-slate-200">
            <h3 className="font-bold text-slate-900 mb-4 flex items-center gap-2">
              <Filter size={18} className="text-emerald-600" />
              Filières
            </h3>
            <div className="space-y-2">
              <button 
                onClick={() => setSelectedMajor(null)}
                className={cn(
                  "w-full text-left px-4 py-2 rounded-xl text-sm transition-all",
                  !selectedMajor ? "bg-emerald-50 text-emerald-700 font-bold" : "text-slate-500 hover:bg-slate-50"
                )}
              >
                Toutes les filières
              </button>
              {majors.map(major => (
                <button 
                  key={major.id}
                  onClick={() => setSelectedMajor(major.id)}
                  className={cn(
                    "w-full text-left px-4 py-2 rounded-xl text-sm transition-all",
                    selectedMajor === major.id ? "bg-emerald-50 text-emerald-700 font-bold" : "text-slate-500 hover:bg-slate-50"
                  )}
                >
                  {major.name}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Main Content */}
        <div className="flex-1 space-y-6">
          <div className="relative">
            <Search size={20} className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
            <input 
              type="text" 
              placeholder="Rechercher un cours, un document..." 
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-12 pr-4 py-4 rounded-2xl border border-slate-200 focus:ring-2 focus:ring-emerald-500 outline-none bg-white"
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {loading ? (
              Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="bg-white p-6 rounded-3xl border border-slate-200 animate-pulse h-32" />
              ))
            ) : filteredResources.length > 0 ? (
              filteredResources.map((resource) => (
                <motion.a
                  key={resource.id}
                  href={resource.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  initial={{ opacity: 0, scale: 0.95 }}
                  animate={{ opacity: 1, scale: 1 }}
                  className="bg-white p-6 rounded-3xl border border-slate-200 hover:border-emerald-500 hover:shadow-lg transition-all flex items-center gap-4 group"
                >
                  <div className={cn(
                    "w-14 h-14 rounded-2xl flex items-center justify-center flex-shrink-0",
                    resource.type === 'pdf' ? "bg-rose-50 text-rose-600" : 
                    resource.type === 'video' ? "bg-blue-50 text-blue-600" : "bg-emerald-50 text-emerald-600"
                  )}>
                    {resource.type === 'pdf' ? <FileText size={28} /> : 
                     resource.type === 'video' ? <Video size={28} /> : <BookOpen size={28} />}
                  </div>
                  <div className="flex-1 min-w-0">
                    <h4 className="font-bold text-slate-900 group-hover:text-emerald-600 transition-colors truncate">{resource.title}</h4>
                    <p className="text-xs text-slate-500 mt-1">
                      {majors.find(m => m.id === resource.majorId)?.name || 'Général'} • {resource.category}
                    </p>
                  </div>
                  <ExternalLink size={20} className="text-slate-300 group-hover:text-emerald-500 transition-colors" />
                </motion.a>
              ))
            ) : (
              <div className="col-span-full py-20 text-center">
                <p className="text-slate-500">Aucune ressource trouvée.</p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
