import React, { createContext, useContext, useEffect, useState, useRef, useMemo } from 'react';
import {
  BrowserRouter as Router,
  Routes,
  Route,
  Navigate,
  Link,
  useLocation,
  useNavigate,
} from 'react-router-dom';
import {
  onAuthStateChanged,
  signInWithPopup,
  GoogleAuthProvider,
  signOut,
  User,
} from 'firebase/auth';
import {
  doc,
  getDoc,
  setDoc,
  onSnapshot,
  collection,
  query,
  orderBy,
  limit,
  where,
  getDocFromServer,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from './firebase';
import { UserProfile, NewsItem, UniEvent, ForumQuestion, AdminRequest } from './types';
import {
  LayoutDashboard,
  MessageSquare,
  Newspaper,
  Calendar,
  BookOpen,
  User as UserIcon,
  LogOut,
  Search,
  Bell,
  ChevronRight,
  GraduationCap,
  MessageCircle,
  Menu,
  X,
  AlertCircle,
  FileCheck2,
  ShieldCheck,
  Wallet,
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

import { ErrorBoundary } from './components/ErrorBoundary';
import { NewsPage } from './NewsPage';
import { ForumPage } from './ForumPage';
import { EventsPage } from './EventsPage';
import { ProfilePage } from './ProfilePage';
import { ResourcesPage } from './ResourcesPage';
import { MessagesPage } from './MessagesPage';
import { ServicesPage } from './ServicesPage';
import { AdminPage } from './AdminPage';
import { cn, safeFormatDate } from './utils';

// --- Context ---
interface AuthContextType {
  user: User | null;
  profile: UserProfile | null;
  loading: boolean;
  signIn: () => Promise<void>;
  logout: () => Promise<void>;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within an AuthProvider');
  return context;
};

// --- Components ---

const LoadingScreen = () => (
  <div className="fixed inset-0 bg-white flex flex-col items-center justify-center z-50">
    <motion.div
      animate={{ rotate: 360 }}
      transition={{ duration: 1, repeat: Infinity, ease: 'linear' }}
      className="w-12 h-12 border-4 border-emerald-500 border-t-transparent rounded-full mb-4"
    />
    <p className="text-emerald-600 font-medium animate-pulse">
      Chargement de UniHub...
    </p>
  </div>
);

const Sidebar = ({ isOpen, close }: { isOpen: boolean; close: () => void }) => {
  const location = useLocation();
  const { logout, profile } = useAuth();

  const canAccessAdmin = profile?.role === 'admin' || profile?.role === 'teacher';

  const menuItems = [
    { icon: LayoutDashboard, label: 'Tableau de bord', path: '/' },
    { icon: Newspaper, label: 'Actualités', path: '/news' },
    { icon: MessageSquare, label: 'Forum Q&A', path: '/forum' },
    { icon: Calendar, label: 'Événements', path: '/events' },
    { icon: BookOpen, label: 'Ressources', path: '/resources' },
    { icon: FileCheck2, label: 'Scolarité & Paiements', path: '/services' },
    { icon: MessageCircle, label: 'Messages', path: '/messages' },
    ...(canAccessAdmin
      ? [{ icon: ShieldCheck, label: 'Administration', path: '/admin' }]
      : []),
    { icon: UserIcon, label: 'Profil', path: '/profile' },
  ];

  const roleLabels: Record<string, string> = {
    student: 'Étudiant·e',
    teacher: 'Enseignant·e',
    admin: 'Administrateur',
  };

  return (
    <>
      {/* Mobile Overlay */}
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={close}
            className="fixed inset-0 bg-slate-900/30 backdrop-blur-sm z-40 lg:hidden"
          />
        )}
      </AnimatePresence>

      <aside
        className={cn(
          'fixed lg:sticky top-0 left-0 h-screen w-[272px] bg-white border-r border-slate-200 z-50 transition-transform duration-300 ease-in-out flex-shrink-0',
          isOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        )}
      >
        <div className="flex flex-col h-full">
          <div className="p-6 flex items-center justify-between gap-3">
            <Link to="/" onClick={close} className="flex items-center gap-3">
              <div className="w-10 h-10 bg-emerald-600 rounded-xl flex items-center justify-center text-white shadow-lg shadow-emerald-200/70">
                <GraduationCap size={22} />
              </div>
              <h1 className="text-xl font-bold text-slate-900 tracking-tight">
                UniHub <span className="text-emerald-600">MG</span>
              </h1>
            </Link>
            <button
              onClick={close}
              className="p-1.5 text-slate-400 hover:bg-slate-100 rounded-lg lg:hidden"
            >
              <X size={20} />
            </button>
          </div>

          <nav className="flex-1 px-4 py-2 space-y-1 overflow-y-auto">
            {menuItems.map((item) => {
              const isActive = location.pathname === item.path;
              return (
                <Link
                  key={item.path}
                  to={item.path}
                  onClick={close}
                  className={cn(
                    'flex items-center gap-3 px-4 py-3 rounded-xl transition-all duration-200 group text-sm',
                    isActive
                      ? 'bg-emerald-50 text-emerald-700 font-bold'
                      : 'text-slate-500 hover:bg-slate-50 hover:text-slate-900 font-medium'
                  )}
                >
                  <item.icon
                    size={19}
                    className={cn(
                      isActive
                        ? 'text-emerald-600'
                        : 'text-slate-400 group-hover:text-slate-600'
                    )}
                  />
                  {item.label}
                </Link>
              );
            })}
          </nav>

          <div className="p-4 border-t border-slate-100">
            <div className="flex items-center gap-3 p-3 rounded-2xl bg-slate-50 mb-3">
              <img
                src={
                  profile?.photoURL ||
                  `https://api.dicebear.com/7.x/avataaars/svg?seed=${profile?.uid}`
                }
                alt="Profile"
                className="w-10 h-10 rounded-full bg-white border border-slate-200 object-cover"
              />
              <div className="flex-1 min-w-0">
                <p className="text-sm font-bold text-slate-900 truncate">
                  {profile?.displayName || 'Utilisateur'}
                </p>
                <p className="text-xs text-slate-500">
                  {roleLabels[profile?.role || 'student'] || 'Étudiant·e'}
                </p>
              </div>
            </div>
            <button
              onClick={logout}
              className="flex items-center gap-3 w-full px-4 py-2.5 rounded-xl text-rose-600 hover:bg-rose-50 transition-colors text-sm font-bold"
            >
              <LogOut size={18} />
              Déconnexion
            </button>
          </div>
        </div>
      </aside>
    </>
  );
};

const TopBar = ({
  onOpenMenu,
  news,
  events,
  questions,
  requests,
}: {
  onOpenMenu: () => void;
  news: NewsItem[];
  events: UniEvent[];
  questions: ForumQuestion[];
  requests: AdminRequest[];
}) => {
  const { profile } = useAuth();
  const navigate = useNavigate();
  const [searchTerm, setSearchTerm] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const searchRef = useRef<HTMLDivElement>(null);
  const notifRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) {
        setSearchFocused(false);
      }
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const searchResults = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return [];
    const results: { label: string; category: string; path: string }[] = [];
    news
      .filter((n) => n.title.toLowerCase().includes(q) || n.content.toLowerCase().includes(q))
      .slice(0, 3)
      .forEach((n) =>
        results.push({ label: n.title, category: 'Actualité', path: '/news' })
      );
    questions
      .filter((f) => f.title.toLowerCase().includes(q))
      .slice(0, 3)
      .forEach((f) =>
        results.push({ label: f.title, category: 'Forum', path: '/forum' })
      );
    events
      .filter((ev) => ev.title.toLowerCase().includes(q) || ev.location.toLowerCase().includes(q))
      .slice(0, 2)
      .forEach((ev) =>
        results.push({ label: ev.title, category: 'Événement', path: '/events' })
      );
    return results;
  }, [searchTerm, news, questions, events]);

  const notifications = useMemo(() => {
    const items: { id: string; title: string; subtitle: string; path: string; tone: string }[] = [];
    requests
      .filter((r) => r.status === 'valide' || r.status === 'en_cours')
      .slice(0, 2)
      .forEach((r) =>
        items.push({
          id: `req-${r.id}`,
          title: `Démarche ${r.referenceNumber}`,
          subtitle: r.status === 'valide' ? 'Validée par la scolarité' : 'En cours de traitement',
          path: '/services',
          tone: 'bg-emerald-50 text-emerald-700',
        })
      );
    news.slice(0, 2).forEach((n) =>
      items.push({
        id: `news-${n.id}`,
        title: n.title,
        subtitle: `Publié le ${safeFormatDate(n.createdAt, 'dd MMM')}`,
        path: '/news',
        tone: 'bg-blue-50 text-blue-700',
      })
    );
    events.slice(0, 2).forEach((ev) =>
      items.push({
        id: `ev-${ev.id}`,
        title: ev.title,
        subtitle: `${safeFormatDate(ev.date, 'dd MMM à HH:mm')} • ${ev.location}`,
        path: '/events',
        tone: 'bg-amber-50 text-amber-700',
      })
    );
    return items.slice(0, 5);
  }, [requests, news, events]);

  return (
    <header className="h-16 bg-white border-b border-slate-200 flex items-center justify-between px-4 lg:px-8 sticky top-0 z-30">
      <div className="flex items-center gap-3 flex-1 max-w-md">
        <button
          onClick={onOpenMenu}
          className="p-2 text-slate-500 hover:bg-slate-100 rounded-lg lg:hidden"
        >
          <Menu size={22} />
        </button>

        <div ref={searchRef} className="relative hidden md:block flex-1">
          <div className="flex items-center gap-2 bg-slate-100 px-3.5 py-2 rounded-xl focus-within:ring-2 focus-within:ring-emerald-500 focus-within:bg-white transition-all">
            <Search size={16} className="text-slate-400" />
            <input
              type="text"
              value={searchTerm}
              onFocus={() => setSearchFocused(true)}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Rechercher actualités, forum, événements..."
              className="bg-transparent border-none focus:outline-none text-sm w-full"
            />
          </div>
          {searchFocused && searchTerm.trim().length > 0 && (
            <div className="absolute left-0 right-0 mt-2 bg-white rounded-2xl border border-slate-200 shadow-xl overflow-hidden z-50">
              {searchResults.length > 0 ? (
                searchResults.map((res, idx) => (
                  <button
                    key={`${res.path}-${idx}`}
                    onClick={() => {
                      navigate(res.path);
                      setSearchFocused(false);
                      setSearchTerm('');
                    }}
                    className="w-full px-4 py-3 text-left hover:bg-slate-50 flex items-center justify-between gap-3 border-b border-slate-50 last:border-none"
                  >
                    <span className="text-sm font-medium text-slate-800 truncate">
                      {res.label}
                    </span>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 flex-shrink-0">
                      {res.category}
                    </span>
                  </button>
                ))
              ) : (
                <p className="px-4 py-4 text-xs text-slate-400 text-center">
                  Aucun résultat pour « {searchTerm} »
                </p>
              )}
            </div>
          )}
        </div>
      </div>

      <div className="flex items-center gap-2 lg:gap-4">
        <div ref={notifRef} className="relative">
          <button
            onClick={() => setNotifOpen((prev) => !prev)}
            className="p-2 text-slate-500 hover:bg-slate-100 rounded-xl relative"
            aria-label="Notifications"
          >
            <Bell size={20} />
            {notifications.length > 0 && (
              <span className="absolute top-1.5 right-1.5 w-2 h-2 bg-emerald-500 rounded-full border-2 border-white" />
            )}
          </button>

          <AnimatePresence>
            {notifOpen && (
              <motion.div
                initial={{ opacity: 0, y: 8, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 8, scale: 0.96 }}
                className="absolute right-0 mt-2 w-80 bg-white rounded-2xl border border-slate-200 shadow-2xl overflow-hidden z-50"
              >
                <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
                  <span className="text-sm font-bold text-slate-900">Notifications</span>
                  <span className="text-[11px] font-semibold text-slate-400">
                    {notifications.length} récentes
                  </span>
                </div>
                <div className="max-h-80 overflow-y-auto">
                  {notifications.length > 0 ? (
                    notifications.map((item) => (
                      <button
                        key={item.id}
                        onClick={() => {
                          navigate(item.path);
                          setNotifOpen(false);
                        }}
                        className="w-full px-4 py-3 text-left hover:bg-slate-50 border-b border-slate-50 last:border-none"
                      >
                        <p className="text-xs font-bold text-slate-900 line-clamp-1">
                          {item.title}
                        </p>
                        <p className="text-[11px] text-slate-500 mt-0.5 line-clamp-1">
                          {item.subtitle}
                        </p>
                      </button>
                    ))
                  ) : (
                    <p className="p-6 text-xs text-slate-400 text-center">
                      Aucune notification pour le moment.
                    </p>
                  )}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        <div className="h-7 w-px bg-slate-200 hidden sm:block" />
        <Link
          to="/profile"
          className="flex items-center gap-2 hover:bg-slate-50 p-1.5 rounded-xl transition-colors"
        >
          <img
            src={
              profile?.photoURL ||
              `https://api.dicebear.com/7.x/avataaars/svg?seed=${profile?.uid}`
            }
            alt=""
            className="w-8 h-8 rounded-full border border-slate-200 object-cover bg-white"
          />
          <span className="text-sm font-semibold text-slate-700 hidden sm:block">
            {profile?.displayName?.split(' ')[0] || 'Profil'}
          </span>
        </Link>
      </div>
    </header>
  );
};

const Dashboard = ({
  news,
  events,
  questions,
  requests,
}: {
  news: NewsItem[];
  events: UniEvent[];
  questions: ForumQuestion[];
  requests: AdminRequest[];
}) => {
  const { profile } = useAuth();
  const activeRequests = requests.filter(
    (r) => r.status === 'en_attente' || r.status === 'en_cours'
  ).length;

  return (
    <div className="space-y-8">
      <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h2 className="text-3xl font-bold text-slate-900">
            Bonjour, {profile?.displayName?.split(' ')[0] || 'Étudiant'}
          </h2>
          <p className="text-slate-500 mt-1">
            Tout votre campus en un coup d'œil : annonces, entraide, événements et scolarité.
          </p>
        </div>
        <Link
          to="/services"
          className="inline-flex items-center gap-2 bg-emerald-600 text-white px-5 py-2.5 rounded-2xl text-sm font-bold hover:bg-emerald-700 transition-colors shadow-lg shadow-emerald-200/60 self-start sm:self-auto"
        >
          <FileCheck2 size={17} />
          Mes démarches & notes
        </Link>
      </header>

      {/* Quick Shortcuts */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Link
          to="/news"
          className="bg-white p-5 rounded-3xl border border-slate-200 hover:border-emerald-300 hover:shadow-md transition-all group"
        >
          <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center mb-3">
            <Newspaper size={20} />
          </div>
          <p className="text-2xl font-bold text-slate-900">{news.length}</p>
          <p className="text-xs font-semibold text-slate-500 mt-0.5 group-hover:text-emerald-700">
            Actualités récentes
          </p>
        </Link>
        <Link
          to="/forum"
          className="bg-white p-5 rounded-3xl border border-slate-200 hover:border-emerald-300 hover:shadow-md transition-all group"
        >
          <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center mb-3">
            <MessageSquare size={20} />
          </div>
          <p className="text-2xl font-bold text-slate-900">{questions.length}</p>
          <p className="text-xs font-semibold text-slate-500 mt-0.5 group-hover:text-emerald-700">
            Questions actives
          </p>
        </Link>
        <Link
          to="/events"
          className="bg-white p-5 rounded-3xl border border-slate-200 hover:border-emerald-300 hover:shadow-md transition-all group"
        >
          <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center mb-3">
            <Calendar size={20} />
          </div>
          <p className="text-2xl font-bold text-slate-900">{events.length}</p>
          <p className="text-xs font-semibold text-slate-500 mt-0.5 group-hover:text-emerald-700">
            Événements à venir
          </p>
        </Link>
        <Link
          to="/services"
          className="bg-white p-5 rounded-3xl border border-slate-200 hover:border-emerald-300 hover:shadow-md transition-all group"
        >
          <div className="w-10 h-10 rounded-xl bg-slate-100 text-slate-700 flex items-center justify-center mb-3">
            <Wallet size={20} />
          </div>
          <p className="text-2xl font-bold text-slate-900">{activeRequests}</p>
          <p className="text-xs font-semibold text-slate-500 mt-0.5 group-hover:text-emerald-700">
            Démarches en cours
          </p>
        </Link>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Main Feed */}
        <div className="lg:col-span-2 space-y-6">
          <section>
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                <Newspaper size={20} className="text-emerald-600" />
                Dernières Actualités
              </h3>
              <Link
                to="/news"
                className="text-sm text-emerald-600 font-bold hover:underline"
              >
                Voir tout
              </Link>
            </div>
            <div className="space-y-4">
              {news.length > 0 ? (
                news.slice(0, 4).map((item) => (
                  <motion.div
                    key={item.id}
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="bg-white p-5 rounded-2xl border border-slate-200 hover:shadow-md transition-shadow"
                  >
                    <div className="flex gap-4">
                      {item.imageUrl && (
                        <img
                          src={item.imageUrl}
                          alt=""
                          className="w-24 h-24 rounded-xl object-cover flex-shrink-0"
                          referrerPolicy="no-referrer"
                        />
                      )}
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-1.5">
                          <span
                            className={cn(
                              'px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider',
                              item.category === 'official'
                                ? 'bg-blue-100 text-blue-700'
                                : 'bg-emerald-100 text-emerald-700'
                            )}
                          >
                            {item.category === 'official'
                              ? 'Officiel'
                              : item.category === 'major'
                              ? 'Filière'
                              : 'Association'}
                          </span>
                          <span className="text-xs text-slate-400">
                            • {safeFormatDate(item.createdAt)}
                          </span>
                        </div>
                        <h4 className="font-bold text-slate-900 mb-1 truncate">
                          {item.title}
                        </h4>
                        <p className="text-sm text-slate-600 line-clamp-2">
                          {item.content}
                        </p>
                      </div>
                    </div>
                  </motion.div>
                ))
              ) : (
                <div className="bg-white border border-dashed border-slate-300 rounded-2xl p-8 text-center">
                  <p className="text-slate-500 text-sm">
                    Aucune actualité pour le moment.
                  </p>
                </div>
              )}
            </div>
          </section>
        </div>

        {/* Sidebar Widgets */}
        <div className="space-y-6">
          <section className="bg-white p-6 rounded-3xl border border-slate-200">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-bold text-slate-900 flex items-center gap-2">
                <Calendar size={18} className="text-emerald-600" />
                Prochains événements
              </h3>
              <Link to="/events" className="text-xs text-emerald-600 font-bold hover:underline">
                Calendrier
              </Link>
            </div>
            <div className="space-y-3">
              {events.length > 0 ? (
                events.slice(0, 4).map((event) => (
                  <Link
                    to="/events"
                    key={event.id}
                    className="flex gap-3 p-2 -mx-2 rounded-2xl hover:bg-slate-50 transition-colors"
                  >
                    <div className="w-12 h-12 bg-emerald-50 rounded-xl flex flex-col items-center justify-center border border-emerald-100 flex-shrink-0">
                      <span className="text-[10px] font-bold text-emerald-600 uppercase">
                        {safeFormatDate(event.date, 'MMM')}
                      </span>
                      <span className="text-lg font-bold text-emerald-800 leading-none">
                        {safeFormatDate(event.date, 'dd')}
                      </span>
                    </div>
                    <div className="flex-1 min-w-0">
                      <h4 className="text-sm font-bold text-slate-900 truncate">
                        {event.title}
                      </h4>
                      <p className="text-xs text-slate-500 truncate">{event.location}</p>
                    </div>
                  </Link>
                ))
              ) : (
                <p className="text-xs text-slate-400 text-center py-4">
                  Pas d'événements à venir.
                </p>
              )}
            </div>
          </section>

          <section className="bg-emerald-700 p-6 rounded-3xl text-white shadow-xl shadow-emerald-200/60 relative overflow-hidden">
            <div className="relative z-10">
              <h3 className="font-bold text-lg mb-1.5">Besoin d'aide ?</h3>
              <p className="text-emerald-100 text-sm mb-4">
                Posez vos questions sur le forum et obtenez des réponses de vos camarades.
              </p>
              <Link
                to="/forum"
                className="inline-flex items-center gap-2 bg-white text-emerald-800 px-4 py-2.5 rounded-xl text-sm font-bold hover:bg-emerald-50 transition-colors"
              >
                Aller au Forum
                <ChevronRight size={16} />
              </Link>
            </div>
            <MessageSquare className="absolute -bottom-4 -right-4 w-24 h-24 text-white/10 rotate-12" />
          </section>
        </div>
      </div>
    </div>
  );
};

const Login = () => {
  const { signIn } = useAuth();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const handleSignIn = async () => {
    setError(null);
    setBusy(true);
    try {
      await signIn();
    } catch {
      setError('Échec de la connexion. Veuillez réessayer.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
      <motion.div
        initial={{ opacity: 0, scale: 0.96 }}
        animate={{ opacity: 1, scale: 1 }}
        className="max-w-md w-full bg-white rounded-3xl shadow-xl shadow-slate-200/80 border border-slate-100 p-9 text-center"
      >
        <div className="w-16 h-16 bg-emerald-600 rounded-2xl flex items-center justify-center text-white shadow-lg shadow-emerald-200 mx-auto mb-6">
          <GraduationCap size={32} />
        </div>
        <h1 className="text-3xl font-bold text-slate-900 mb-2">UniHub Madagascar</h1>
        <p className="text-slate-500 text-sm mb-8">
          La plateforme centrale pour votre réussite académique, l'entraide et vos démarches en ligne.
        </p>

        {error && (
          <div className="mb-6 p-4 bg-rose-50 text-rose-600 rounded-xl text-sm flex items-center gap-2 border border-rose-100">
            <AlertCircle size={18} />
            {error}
          </div>
        )}

        <button
          onClick={handleSignIn}
          disabled={busy}
          className="w-full flex items-center justify-center gap-3 bg-white border-2 border-slate-200 hover:border-emerald-500 hover:bg-emerald-50 text-slate-800 font-bold py-4 px-6 rounded-2xl transition-all duration-200 disabled:opacity-60"
        >
          <img
            src="https://www.google.com/favicon.ico"
            alt="Google"
            className="w-5 h-5"
          />
          {busy ? 'Connexion...' : 'Se connecter avec Google'}
        </button>

        <p className="mt-8 text-xs text-slate-400 leading-relaxed">
          Actualités officielles • Forum Q&A • Calendrier iCal • Notes & Paiements MGA
        </p>
      </motion.div>
    </div>
  );
};

// --- Authenticated Shell ---
const AuthenticatedApp = () => {
  const { profile } = useAuth();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [news, setNews] = useState<NewsItem[]>([]);
  const [events, setEvents] = useState<UniEvent[]>([]);
  const [questions, setQuestions] = useState<ForumQuestion[]>([]);
  const [requests, setRequests] = useState<AdminRequest[]>([]);

  useEffect(() => {
    if (!profile) return;

    const unsubNews = onSnapshot(
      query(collection(db, 'news'), orderBy('createdAt', 'desc'), limit(10)),
      (snap) => setNews(snap.docs.map((d) => ({ id: d.id, ...d.data() } as NewsItem))),
      (err) => handleFirestoreError(err, OperationType.LIST, 'news')
    );

    const unsubEvents = onSnapshot(
      query(collection(db, 'events'), orderBy('date', 'asc'), limit(10)),
      (snap) => setEvents(snap.docs.map((d) => ({ id: d.id, ...d.data() } as UniEvent))),
      (err) => handleFirestoreError(err, OperationType.LIST, 'events')
    );

    const unsubQuestions = onSnapshot(
      query(collection(db, 'forum_questions'), orderBy('createdAt', 'desc'), limit(10)),
      (snap) =>
        setQuestions(snap.docs.map((d) => ({ id: d.id, ...d.data() } as ForumQuestion))),
      (err) => handleFirestoreError(err, OperationType.LIST, 'forum_questions')
    );

    const unsubRequests = onSnapshot(
      query(
        collection(db, 'admin_requests'),
        where('userId', '==', profile.uid),
        limit(10)
      ),
      (snap) =>
        setRequests(snap.docs.map((d) => ({ id: d.id, ...d.data() } as AdminRequest))),
      (err) => handleFirestoreError(err, OperationType.LIST, 'admin_requests')
    );

    return () => {
      unsubNews();
      unsubEvents();
      unsubQuestions();
      unsubRequests();
    };
  }, [profile]);

  return (
    <div className="flex min-h-screen bg-slate-50 font-sans text-slate-900">
      <Sidebar isOpen={sidebarOpen} close={() => setSidebarOpen(false)} />

      <main className="flex-1 flex flex-col min-w-0">
        <TopBar
          onOpenMenu={() => setSidebarOpen(true)}
          news={news}
          events={events}
          questions={questions}
          requests={requests}
        />

        <div className="p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto w-full">
          <Routes>
            <Route
              path="/"
              element={
                <Dashboard
                  news={news}
                  events={events}
                  questions={questions}
                  requests={requests}
                />
              }
            />
            <Route path="/news" element={<NewsPage />} />
            <Route path="/forum" element={<ForumPage />} />
            <Route path="/events" element={<EventsPage />} />
            <Route path="/resources" element={<ResourcesPage />} />
            <Route path="/services" element={<ServicesPage />} />
            <Route path="/messages" element={<MessagesPage />} />
            <Route path="/admin" element={<AdminPage />} />
            <Route path="/profile" element={<ProfilePage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </div>
      </main>
    </div>
  );
};

// --- Main App Component ---

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);

  const loadOrCreateProfile = async (firebaseUser: User) => {
    const profileRef = doc(db, 'users', firebaseUser.uid);
    const profileSnap = await getDoc(profileRef);
    if (profileSnap.exists()) {
      setProfile(profileSnap.data() as UserProfile);
    } else {
      const newProfile: UserProfile = {
        uid: firebaseUser.uid,
        email: firebaseUser.email || '',
        displayName: firebaseUser.displayName || '',
        photoURL: firebaseUser.photoURL || '',
        role: 'student',
        createdAt: new Date().toISOString(),
      };
      await setDoc(profileRef, newProfile);
      setProfile(newProfile);
    }
  };

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      setUser(firebaseUser);
      if (firebaseUser) {
        try {
          await loadOrCreateProfile(firebaseUser);
        } catch (error) {
          console.error('Error fetching profile:', error);
        }
      } else {
        setProfile(null);
      }
      setLoading(false);
    });

    const testConnection = async () => {
      try {
        await getDocFromServer(doc(db, 'test', 'connection'));
      } catch (error) {
        if (error instanceof Error && error.message.includes('the client is offline')) {
          console.error('Please check your Firebase configuration.');
        }
      }
    };
    testConnection();

    return () => unsubscribe();
  }, []);

  const signIn = async () => {
    const provider = new GoogleAuthProvider();
    await signInWithPopup(auth, provider);
  };

  const logout = async () => {
    await signOut(auth);
  };

  const refreshProfile = async () => {
    if (!auth.currentUser) return;
    const snap = await getDoc(doc(db, 'users', auth.currentUser.uid));
    if (snap.exists()) {
      setProfile(snap.data() as UserProfile);
    }
  };

  if (loading) return <LoadingScreen />;

  return (
    <ErrorBoundary>
      <AuthContext.Provider
        value={{ user, profile, loading, signIn, logout, refreshProfile }}
      >
        <Router>{!user ? <Login /> : <AuthenticatedApp />}</Router>
      </AuthContext.Provider>
    </ErrorBoundary>
  );
}
