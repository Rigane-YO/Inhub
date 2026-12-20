import React, { createContext, useContext, useEffect, useState } from 'react';
import { 
  BrowserRouter as Router, 
  Routes, 
  Route, 
  Navigate, 
  Link, 
  useLocation,
  useNavigate
} from 'react-router-dom';
import { 
  onAuthStateChanged, 
  signInWithPopup, 
  GoogleAuthProvider, 
  signOut,
  User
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
  addDoc,
  serverTimestamp,
  getDocFromServer
} from 'firebase/firestore';
import { auth, db } from './firebase';
import { UserProfile, NewsItem, UniEvent } from './types';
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
  Plus,
  ChevronRight,
  GraduationCap,
  MessageCircle,
  Menu,
  X,
  CheckCircle2,
  AlertCircle
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { format } from 'date-fns';
import { fr } from 'date-fns/locale';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

import { NewsPage } from './NewsPage';
import { ForumPage } from './ForumPage';
import { EventsPage } from './EventsPage';
import { ProfilePage } from './ProfilePage';
import { ResourcesPage } from './ResourcesPage';
import { MessagesPage } from './MessagesPage';

// --- Utilities ---
function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

// --- Context ---
interface AuthContextType {
  user: User | null;
  profile: UserProfile | null;
  loading: boolean;
  signIn: () => Promise<void>;
  logout: () => Promise<void>;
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
      transition={{ duration: 1, repeat: Infinity, ease: "linear" }}
      className="w-12 h-12 border-4 border-emerald-500 border-t-transparent rounded-full mb-4"
    />
    <p className="text-emerald-600 font-medium animate-pulse">Chargement de UniHub...</p>
  </div>
);

const Sidebar = ({ isOpen, toggle }: { isOpen: boolean; toggle: () => void }) => {
  const location = useLocation();
  const { logout, profile } = useAuth();

  const menuItems = [
    { icon: LayoutDashboard, label: 'Tableau de bord', path: '/' },
    { icon: Newspaper, label: 'Actualités', path: '/news' },
    { icon: MessageSquare, label: 'Forum Q&A', path: '/forum' },
    { icon: Calendar, label: 'Événements', path: '/events' },
    { icon: BookOpen, label: 'Ressources', path: '/resources' },
    { icon: MessageCircle, label: 'Messages', path: '/messages' },
    { icon: UserIcon, label: 'Profil', path: '/profile' },
  ];

  return (
    <>
      {/* Mobile Overlay */}
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={toggle}
            className="fixed inset-0 bg-black/20 backdrop-blur-sm z-40 lg:hidden"
          />
        )}
      </AnimatePresence>

      <motion.aside
        initial={false}
        animate={{ x: isOpen ? 0 : -280 }}
        className={cn(
          "fixed top-0 left-0 bottom-0 w-[280px] bg-white border-r border-slate-200 z-50 lg:translate-x-0 transition-transform duration-300 ease-in-out",
          !isOpen && "lg:static"
        )}
      >
        <div className="flex flex-col h-full">
          <div className="p-6 flex items-center gap-3">
            <div className="w-10 h-10 bg-emerald-600 rounded-xl flex items-center justify-center text-white shadow-lg shadow-emerald-200">
              <GraduationCap size={24} />
            </div>
            <h1 className="text-xl font-bold text-slate-900 tracking-tight">UniHub <span className="text-emerald-600">MG</span></h1>
          </div>

          <nav className="flex-1 px-4 py-4 space-y-1 overflow-y-auto">
            {menuItems.map((item) => {
              const isActive = location.pathname === item.path;
              return (
                <Link
                  key={item.path}
                  to={item.path}
                  onClick={() => window.innerWidth < 1024 && toggle()}
                  className={cn(
                    "flex items-center gap-3 px-4 py-3 rounded-xl transition-all duration-200 group",
                    isActive 
                      ? "bg-emerald-50 text-emerald-700 font-medium" 
                      : "text-slate-500 hover:bg-slate-50 hover:text-slate-900"
                  )}
                >
                  <item.icon size={20} className={cn(isActive ? "text-emerald-600" : "text-slate-400 group-hover:text-slate-600")} />
                  {item.label}
                </Link>
              );
            })}
          </nav>

          <div className="p-4 border-t border-slate-100">
            <div className="flex items-center gap-3 p-3 rounded-xl bg-slate-50 mb-4">
              <img 
                src={profile?.photoURL || `https://api.dicebear.com/7.x/avataaars/svg?seed=${profile?.uid}`} 
                alt="Profile" 
                className="w-10 h-10 rounded-full bg-white border border-slate-200"
              />
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold text-slate-900 truncate">{profile?.displayName || 'Utilisateur'}</p>
                <p className="text-xs text-slate-500 capitalize">{profile?.role || 'Étudiant'}</p>
              </div>
            </div>
            <button
              onClick={logout}
              className="flex items-center gap-3 w-full px-4 py-3 rounded-xl text-rose-600 hover:bg-rose-50 transition-colors font-medium"
            >
              <LogOut size={20} />
              Déconnexion
            </button>
          </div>
        </div>
      </motion.aside>
    </>
  );
};

const Dashboard = () => {
  const [news, setNews] = useState<NewsItem[]>([]);
  const [events, setEvents] = useState<UniEvent[]>([]);
  const { profile } = useAuth();

  useEffect(() => {
    const newsQuery = query(collection(db, 'news'), orderBy('createdAt', 'desc'), limit(3));
    const eventsQuery = query(collection(db, 'events'), orderBy('date', 'asc'), limit(3));

    const unsubNews = onSnapshot(newsQuery, (snapshot) => {
      setNews(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as NewsItem)));
    });

    const unsubEvents = onSnapshot(eventsQuery, (snapshot) => {
      setEvents(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as UniEvent)));
    });

    return () => {
      unsubNews();
      unsubEvents();
    };
  }, []);

  return (
    <div className="space-y-8">
      <header>
        <h2 className="text-3xl font-bold text-slate-900">Bonjour, {profile?.displayName?.split(' ')[0]} 👋</h2>
        <p className="text-slate-500 mt-1">Voici ce qui se passe à l'université aujourd'hui.</p>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Main Feed */}
        <div className="lg:col-span-2 space-y-6">
          <section>
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                <Newspaper size={20} className="text-emerald-600" />
                Dernières Actualités
              </h3>
              <Link to="/news" className="text-sm text-emerald-600 font-medium hover:underline">Voir tout</Link>
            </div>
            <div className="space-y-4">
              {news.length > 0 ? news.map((item) => (
                <motion.div
                  key={item.id}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="bg-white p-5 rounded-2xl border border-slate-200 hover:shadow-md transition-shadow"
                >
                  <div className="flex gap-4">
                    {item.imageUrl && (
                      <img src={item.imageUrl} alt="" className="w-24 h-24 rounded-xl object-cover flex-shrink-0" />
                    )}
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-2">
                        <span className={cn(
                          "px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider",
                          item.category === 'official' ? "bg-blue-100 text-blue-700" : "bg-emerald-100 text-emerald-700"
                        )}>
                          {item.category}
                        </span>
                        <span className="text-xs text-slate-400">• {format(new Date(item.createdAt), 'dd MMM yyyy', { locale: fr })}</span>
                      </div>
                      <h4 className="font-bold text-slate-900 mb-1">{item.title}</h4>
                      <p className="text-sm text-slate-600 line-clamp-2">{item.content}</p>
                    </div>
                  </div>
                </motion.div>
              )) : (
                <div className="bg-slate-50 border border-dashed border-slate-300 rounded-2xl p-8 text-center">
                  <p className="text-slate-500">Aucune actualité pour le moment.</p>
                </div>
              )}
            </div>
          </section>
        </div>

        {/* Sidebar Widgets */}
        <div className="space-y-6">
          <section className="bg-white p-6 rounded-2xl border border-slate-200">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-bold text-slate-900 flex items-center gap-2">
                <Calendar size={18} className="text-emerald-600" />
                Événements
              </h3>
              <Link to="/events" className="text-xs text-emerald-600 font-medium">Calendrier</Link>
            </div>
            <div className="space-y-4">
              {events.length > 0 ? events.map((event) => (
                <div key={event.id} className="flex gap-3 group cursor-pointer">
                  <div className="w-12 h-12 bg-slate-50 rounded-xl flex flex-col items-center justify-center border border-slate-100 group-hover:bg-emerald-50 group-hover:border-emerald-100 transition-colors">
                    <span className="text-[10px] font-bold text-slate-400 uppercase">{format(new Date(event.date), 'MMM', { locale: fr })}</span>
                    <span className="text-lg font-bold text-slate-900 leading-none">{format(new Date(event.date), 'dd')}</span>
                  </div>
                  <div className="flex-1 min-w-0">
                    <h4 className="text-sm font-bold text-slate-900 truncate">{event.title}</h4>
                    <p className="text-xs text-slate-500 truncate">{event.location}</p>
                  </div>
                </div>
              )) : (
                <p className="text-xs text-slate-400 text-center py-4">Pas d'événements à venir.</p>
              )}
            </div>
          </section>

          <section className="bg-emerald-600 p-6 rounded-2xl text-white shadow-xl shadow-emerald-200 relative overflow-hidden">
            <div className="relative z-10">
              <h3 className="font-bold mb-2">Besoin d'aide ?</h3>
              <p className="text-emerald-100 text-sm mb-4">Posez vos questions sur le forum et obtenez des réponses de vos pairs.</p>
              <Link to="/forum" className="inline-flex items-center gap-2 bg-white text-emerald-700 px-4 py-2 rounded-xl text-sm font-bold hover:bg-emerald-50 transition-colors">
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

  const handleSignIn = async () => {
    try {
      await signIn();
    } catch (err: any) {
      setError("Échec de la connexion. Veuillez réessayer.");
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
      <motion.div 
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        className="max-w-md w-full bg-white rounded-3xl shadow-xl shadow-slate-200 border border-slate-100 p-8 text-center"
      >
        <div className="w-16 h-16 bg-emerald-600 rounded-2xl flex items-center justify-center text-white shadow-lg shadow-emerald-200 mx-auto mb-6">
          <GraduationCap size={32} />
        </div>
        <h1 className="text-3xl font-bold text-slate-900 mb-2">UniHub Madagascar</h1>
        <p className="text-slate-500 mb-8">La plateforme centrale pour votre réussite académique.</p>

        {error && (
          <div className="mb-6 p-4 bg-rose-50 text-rose-600 rounded-xl text-sm flex items-center gap-2">
            <AlertCircle size={18} />
            {error}
          </div>
        )}

        <button
          onClick={handleSignIn}
          className="w-full flex items-center justify-center gap-3 bg-white border-2 border-slate-100 hover:border-emerald-500 hover:bg-emerald-50 text-slate-700 font-bold py-4 px-6 rounded-2xl transition-all duration-300 group"
        >
          <img src="https://www.google.com/favicon.ico" alt="Google" className="w-5 h-5" />
          Se connecter avec Google
        </button>

        <p className="mt-8 text-xs text-slate-400">
          En vous connectant, vous acceptez nos conditions d'utilisation et notre politique de confidentialité.
        </p>
      </motion.div>
    </div>
  );
};

// --- Main App Component ---

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [sidebarOpen, setSidebarOpen] = useState(false);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      setUser(firebaseUser);
      if (firebaseUser) {
        // Fetch or create profile
        const profileRef = doc(db, 'users', firebaseUser.uid);
        try {
          const profileSnap = await getDoc(profileRef);
          if (profileSnap.exists()) {
            setProfile(profileSnap.data() as UserProfile);
          } else {
            // Create initial profile
            const newProfile: UserProfile = {
              uid: firebaseUser.uid,
              email: firebaseUser.email!,
              displayName: firebaseUser.displayName || '',
              photoURL: firebaseUser.photoURL || '',
              role: 'student',
              createdAt: new Date().toISOString()
            };
            await setDoc(profileRef, newProfile);
            setProfile(newProfile);
          }
        } catch (error) {
          console.error("Error fetching profile:", error);
        }
      } else {
        setProfile(null);
      }
      setLoading(false);
    });

    // Test connection as per guidelines
    const testConnection = async () => {
      try {
        await getDocFromServer(doc(db, 'test', 'connection'));
      } catch (error) {
        if(error instanceof Error && error.message.includes('the client is offline')) {
          console.error("Please check your Firebase configuration.");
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

  if (loading) return <LoadingScreen />;

  return (
    <AuthContext.Provider value={{ user, profile, loading, signIn, logout }}>
      <Router>
        {!user ? (
          <Login />
        ) : (
          <div className="flex min-h-screen bg-slate-50 font-sans text-slate-900">
            <Sidebar isOpen={sidebarOpen} toggle={() => setSidebarOpen(!sidebarOpen)} />
            
            <main className="flex-1 flex flex-col min-w-0">
              {/* Top Bar */}
              <header className="h-16 bg-white border-b border-slate-200 flex items-center justify-between px-4 lg:px-8 sticky top-0 z-30">
                <div className="flex items-center gap-4">
                  <button 
                    onClick={() => setSidebarOpen(true)}
                    className="p-2 text-slate-500 hover:bg-slate-50 rounded-lg lg:hidden"
                  >
                    <Menu size={24} />
                  </button>
                  <div className="hidden md:flex items-center gap-2 bg-slate-100 px-4 py-2 rounded-xl w-[300px]">
                    <Search size={18} className="text-slate-400" />
                    <input 
                      type="text" 
                      placeholder="Rechercher..." 
                      className="bg-transparent border-none focus:ring-0 text-sm w-full"
                    />
                  </div>
                </div>

                <div className="flex items-center gap-2 lg:gap-4">
                  <button className="p-2 text-slate-500 hover:bg-slate-50 rounded-xl relative">
                    <Bell size={20} />
                    <span className="absolute top-2 right-2 w-2 h-2 bg-rose-500 rounded-full border-2 border-white"></span>
                  </button>
                  <div className="h-8 w-px bg-slate-200 mx-2 hidden sm:block"></div>
                  <Link to="/profile" className="flex items-center gap-2 hover:bg-slate-50 p-1 rounded-xl transition-colors">
                    <img 
                      src={profile?.photoURL || `https://api.dicebear.com/7.x/avataaars/svg?seed=${profile?.uid}`} 
                      alt="" 
                      className="w-8 h-8 rounded-full border border-slate-200"
                    />
                    <span className="text-sm font-medium text-slate-700 hidden sm:block">{profile?.displayName?.split(' ')[0]}</span>
                  </Link>
                </div>
              </header>

              {/* Page Content */}
              <div className="p-4 lg:p-8 max-w-7xl mx-auto w-full">
                <Routes>
                  <Route path="/" element={<Dashboard />} />
                  <Route path="/news" element={<NewsPage />} />
                  <Route path="/forum" element={<ForumPage />} />
                  <Route path="/events" element={<EventsPage />} />
                  <Route path="/resources" element={<ResourcesPage />} />
                  <Route path="/messages" element={<MessagesPage />} />
                  <Route path="/profile" element={<ProfilePage />} />
                  <Route path="*" element={<Navigate to="/" replace />} />
                </Routes>
              </div>
            </main>
          </div>
        )}
      </Router>
    </AuthContext.Provider>
  );
}

const Placeholder = ({ title, icon: Icon }: { title: string; icon: any }) => (
  <motion.div 
    initial={{ opacity: 0, y: 20 }}
    animate={{ opacity: 1, y: 0 }}
    className="flex flex-col items-center justify-center py-20 text-center"
  >
    <div className="w-20 h-20 bg-slate-100 rounded-3xl flex items-center justify-center text-slate-400 mb-6">
      <Icon size={40} />
    </div>
    <h2 className="text-2xl font-bold text-slate-900 mb-2">{title}</h2>
    <p className="text-slate-500 max-w-md">Cette section est en cours de développement. Elle sera bientôt disponible pour centraliser vos activités universitaires.</p>
    <Link to="/" className="mt-8 text-emerald-600 font-bold hover:underline flex items-center gap-2">
      Retour au tableau de bord
      <ChevronRight size={18} />
    </Link>
  </motion.div>
);
