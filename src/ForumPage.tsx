import React, { useState, useEffect } from 'react';
import { 
  collection, 
  onSnapshot, 
  query, 
  orderBy, 
  addDoc, 
  updateDoc,
  doc,
  increment,
  where
} from 'firebase/firestore';
import { db } from './firebase';
import { useAuth } from './App';
import { ForumQuestion, ForumAnswer } from './types';
import { motion, AnimatePresence } from 'framer-motion';
import { format } from 'date-fns';
import { fr } from 'date-fns/locale';
import { 
  MessageSquare, 
  Plus, 
  X, 
  Search, 
  ChevronUp, 
  ChevronDown, 
  Tag, 
  User as UserIcon,
  Clock,
  CheckCircle2,
  Send,
  AlertCircle
} from 'lucide-react';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export const ForumPage = () => {
  const [questions, setQuestions] = useState<ForumQuestion[]>([]);
  const [selectedQuestion, setSelectedQuestion] = useState<ForumQuestion | null>(null);
  const [isAskModalOpen, setIsAskModalOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const q = query(collection(db, 'forum_questions'), orderBy('createdAt', 'desc'));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      setQuestions(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as ForumQuestion)));
      setLoading(false);
    });
    return unsubscribe;
  }, []);

  const filteredQuestions = questions.filter(q => 
    q.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
    q.tags.some(t => t.toLowerCase().includes(searchQuery.toLowerCase()))
  );

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-3xl font-bold text-slate-900">Forum d'entraide</h2>
          <p className="text-slate-500 mt-1">Posez vos questions et aidez vos camarades.</p>
        </div>
        <button
          onClick={() => setIsAskModalOpen(true)}
          className="flex items-center justify-center gap-2 bg-emerald-600 text-white px-6 py-3 rounded-2xl font-bold hover:bg-emerald-700 transition-all shadow-lg shadow-emerald-200"
        >
          <Plus size={20} />
          Poser une question
        </button>
      </div>

      <div className="flex flex-col lg:flex-row gap-8">
        {/* Main Content */}
        <div className="flex-1 space-y-6">
          <div className="relative">
            <Search size={20} className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
            <input 
              type="text" 
              placeholder="Rechercher une question, un tag..." 
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-12 pr-4 py-4 rounded-2xl border border-slate-200 focus:ring-2 focus:ring-emerald-500 focus:border-transparent outline-none transition-all bg-white"
            />
          </div>

          <div className="space-y-4">
            {loading ? (
              Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="bg-white p-6 rounded-3xl border border-slate-200 animate-pulse">
                  <div className="h-6 bg-slate-100 rounded w-3/4 mb-4" />
                  <div className="h-4 bg-slate-100 rounded w-1/2" />
                </div>
              ))
            ) : filteredQuestions.length > 0 ? (
              filteredQuestions.map((q) => (
                <motion.div
                  key={q.id}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  onClick={() => setSelectedQuestion(q)}
                  className="bg-white p-6 rounded-3xl border border-slate-200 hover:border-emerald-500 hover:shadow-lg transition-all cursor-pointer group"
                >
                  <div className="flex gap-6">
                    <div className="hidden sm:flex flex-col items-center gap-1">
                      <div className="w-12 h-12 bg-slate-50 rounded-xl flex flex-col items-center justify-center border border-slate-100 group-hover:bg-emerald-50 group-hover:border-emerald-100 transition-colors">
                        <span className="text-lg font-bold text-slate-900 leading-none">{q.votes || 0}</span>
                        <span className="text-[10px] font-bold text-slate-400 uppercase">Votes</span>
                      </div>
                      <div className={cn(
                        "w-12 h-12 rounded-xl flex flex-col items-center justify-center border transition-colors",
                        q.answerCount > 0 ? "bg-emerald-50 border-emerald-100 text-emerald-700" : "bg-white border-slate-100 text-slate-400"
                      )}>
                        <span className="text-lg font-bold leading-none">{q.answerCount || 0}</span>
                        <span className="text-[10px] font-bold uppercase">Rép.</span>
                      </div>
                    </div>

                    <div className="flex-1 min-w-0">
                      <h3 className="text-lg font-bold text-slate-900 mb-2 group-hover:text-emerald-600 transition-colors line-clamp-2">{q.title}</h3>
                      <p className="text-slate-600 text-sm mb-4 line-clamp-2">{q.content}</p>
                      
                      <div className="flex flex-wrap items-center gap-3">
                        <div className="flex gap-2">
                          {q.tags.map(tag => (
                            <span key={tag} className="px-2 py-1 bg-slate-100 text-slate-600 rounded-lg text-[10px] font-bold uppercase tracking-wider">
                              {tag}
                            </span>
                          ))}
                        </div>
                        <div className="flex items-center gap-2 ml-auto">
                          <div className="w-6 h-6 bg-slate-100 rounded-full flex items-center justify-center text-slate-500 text-[10px] font-bold">
                            {q.authorName.charAt(0)}
                          </div>
                          <span className="text-xs text-slate-500">{q.authorName}</span>
                          <span className="text-xs text-slate-400">• {format(new Date(q.createdAt), 'dd MMM', { locale: fr })}</span>
                        </div>
                      </div>
                    </div>
                  </div>
                </motion.div>
              ))
            ) : (
              <div className="py-20 text-center">
                <p className="text-slate-500">Aucune question trouvée.</p>
              </div>
            )}
          </div>
        </div>

        {/* Sidebar */}
        <div className="lg:w-80 space-y-6">
          <div className="bg-white p-6 rounded-3xl border border-slate-200">
            <h3 className="font-bold text-slate-900 mb-4 flex items-center gap-2">
              <Tag size={18} className="text-emerald-600" />
              Tags populaires
            </h3>
            <div className="flex flex-wrap gap-2">
              {['Informatique', 'Maths', 'Physique', 'Droit', 'Gestion', 'S1', 'Examen', 'Projet'].map(tag => (
                <button 
                  key={tag}
                  onClick={() => setSearchQuery(tag)}
                  className="px-3 py-1.5 bg-slate-50 hover:bg-emerald-50 hover:text-emerald-700 rounded-xl text-xs font-medium text-slate-600 transition-colors border border-slate-100"
                >
                  {tag}
                </button>
              ))}
            </div>
          </div>

          <div className="bg-emerald-600 p-6 rounded-3xl text-white shadow-xl shadow-emerald-200">
            <h3 className="font-bold mb-2">Classement</h3>
            <p className="text-emerald-100 text-xs mb-4">Gagnez des points en aidant vos camarades.</p>
            <div className="space-y-3">
              {[
                { name: 'Andry R.', points: 1250, rank: 1 },
                { name: 'Miora T.', points: 980, rank: 2 },
                { name: 'Faly S.', points: 840, rank: 3 },
              ].map(user => (
                <div key={user.name} className="flex items-center justify-between text-sm">
                  <div className="flex items-center gap-2">
                    <span className="w-5 h-5 bg-white/20 rounded-full flex items-center justify-center text-[10px] font-bold">{user.rank}</span>
                    <span>{user.name}</span>
                  </div>
                  <span className="font-bold">{user.points} pts</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Modals */}
      <AnimatePresence>
        {isAskModalOpen && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setIsAskModalOpen(false)} className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm" />
            <motion.div initial={{ opacity: 0, scale: 0.9, y: 20 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.9, y: 20 }} className="relative w-full max-w-2xl bg-white rounded-3xl shadow-2xl overflow-hidden">
              <div className="p-6 border-b border-slate-100 flex items-center justify-between">
                <h3 className="text-xl font-bold text-slate-900">Poser une question</h3>
                <button onClick={() => setIsAskModalOpen(false)} className="p-2 hover:bg-slate-100 rounded-xl transition-colors"><X size={20} /></button>
              </div>
              <AskQuestionForm onClose={() => setIsAskModalOpen(false)} />
            </motion.div>
          </div>
        )}

        {selectedQuestion && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setSelectedQuestion(null)} className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm" />
            <motion.div initial={{ opacity: 0, scale: 0.9, y: 20 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.9, y: 20 }} className="relative w-full max-w-4xl max-h-[90vh] bg-white rounded-3xl shadow-2xl overflow-hidden flex flex-col">
              <div className="p-6 border-b border-slate-100 flex items-center justify-between bg-white sticky top-0 z-10">
                <h3 className="text-xl font-bold text-slate-900 truncate pr-8">{selectedQuestion.title}</h3>
                <button onClick={() => setSelectedQuestion(null)} className="p-2 hover:bg-slate-100 rounded-xl transition-colors flex-shrink-0"><X size={20} /></button>
              </div>
              <div className="flex-1 overflow-y-auto p-6 space-y-8">
                <QuestionDetail question={selectedQuestion} />
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};

const AskQuestionForm = ({ onClose }: { onClose: () => void }) => {
  const { profile } = useAuth();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    const formData = new FormData(e.currentTarget);
    const title = formData.get('title') as string;
    const content = formData.get('content') as string;
    const tagsInput = formData.get('tags') as string;

    if (!title || !content) {
      setError("Veuillez remplir tous les champs obligatoires.");
      setLoading(false);
      return;
    }

    try {
      await addDoc(collection(db, 'forum_questions'), {
        title,
        content,
        tags: tagsInput.split(',').map(t => t.trim()).filter(t => t),
        authorId: profile?.uid,
        authorName: profile?.displayName || 'Anonyme',
        votes: 0,
        answerCount: 0,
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
    <form onSubmit={handleSubmit} className="p-6 space-y-6">
      <div className="space-y-2">
        <label className="text-sm font-bold text-slate-700">Titre de la question</label>
        <input name="title" type="text" placeholder="Soyez spécifique. Ex: Comment calculer la dérivée de..." className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:ring-2 focus:ring-emerald-500 outline-none" />
      </div>
      <div className="space-y-2">
        <label className="text-sm font-bold text-slate-700">Contenu</label>
        <textarea name="content" rows={6} placeholder="Décrivez votre problème en détail..." className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:ring-2 focus:ring-emerald-500 outline-none resize-none"></textarea>
      </div>
      <div className="space-y-2">
        <label className="text-sm font-bold text-slate-700">Tags (séparés par des virgules)</label>
        <input name="tags" type="text" placeholder="Ex: Maths, S1, Dérivées" className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:ring-2 focus:ring-emerald-500 outline-none" />
      </div>
      <div className="flex gap-3 pt-4">
        <button type="button" onClick={onClose} className="flex-1 px-6 py-3 rounded-2xl font-bold text-slate-600 hover:bg-slate-50">Annuler</button>
        <button type="submit" disabled={loading} className="flex-1 bg-emerald-600 text-white px-6 py-3 rounded-2xl font-bold hover:bg-emerald-700 disabled:opacity-50">
          {loading ? "Envoi..." : "Poser la question"}
        </button>
      </div>
    </form>
  );
};

const QuestionDetail = ({ question }: { question: ForumQuestion }) => {
  const { profile } = useAuth();
  const [answers, setAnswers] = useState<ForumAnswer[]>([]);
  const [newAnswer, setNewAnswer] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const q = query(collection(db, 'forum_questions', question.id, 'answers'), orderBy('createdAt', 'asc'));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      setAnswers(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as ForumAnswer)));
    });
    return unsubscribe;
  }, [question.id]);

  const handleVote = async (id: string, isQuestion: boolean, amount: number) => {
    const ref = isQuestion 
      ? doc(db, 'forum_questions', id) 
      : doc(db, 'forum_questions', question.id, 'answers', id);
    await updateDoc(ref, { votes: increment(amount) });
  };

  const submitAnswer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newAnswer.trim()) return;
    setLoading(true);
    try {
      await addDoc(collection(db, 'forum_questions', question.id, 'answers'), {
        questionId: question.id,
        content: newAnswer,
        authorId: profile?.uid,
        authorName: profile?.displayName || 'Anonyme',
        votes: 0,
        createdAt: new Date().toISOString()
      });
      await updateDoc(doc(db, 'forum_questions', question.id), {
        answerCount: increment(1)
      });
      setNewAnswer('');
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-8">
      {/* Question Section */}
      <div className="flex gap-6">
        <div className="flex flex-col items-center gap-2">
          <button onClick={() => handleVote(question.id, true, 1)} className="p-2 hover:bg-emerald-50 text-slate-400 hover:text-emerald-600 rounded-xl transition-colors"><ChevronUp size={24} /></button>
          <span className="text-xl font-bold text-slate-900">{question.votes || 0}</span>
          <button onClick={() => handleVote(question.id, true, -1)} className="p-2 hover:bg-rose-50 text-slate-400 hover:text-rose-600 rounded-xl transition-colors"><ChevronDown size={24} /></button>
        </div>
        <div className="flex-1">
          <p className="text-slate-700 whitespace-pre-wrap leading-relaxed mb-6">{question.content}</p>
          <div className="flex flex-wrap gap-2 mb-6">
            {question.tags.map(tag => (
              <span key={tag} className="px-3 py-1 bg-slate-100 text-slate-600 rounded-lg text-xs font-bold uppercase tracking-wider">{tag}</span>
            ))}
          </div>
          <div className="flex items-center justify-end gap-4 p-4 bg-slate-50 rounded-2xl">
            <div className="text-right">
              <p className="text-[10px] text-slate-400 uppercase font-bold mb-1">Posée par</p>
              <p className="text-sm font-bold text-slate-900">{question.authorName}</p>
              <p className="text-[10px] text-slate-500">{format(new Date(question.createdAt), 'dd MMM yyyy à HH:mm', { locale: fr })}</p>
            </div>
            <div className="w-10 h-10 bg-white rounded-xl border border-slate-200 flex items-center justify-center text-slate-400 font-bold">
              {question.authorName.charAt(0)}
            </div>
          </div>
        </div>
      </div>

      {/* Answers Section */}
      <div className="space-y-6">
        <h4 className="text-lg font-bold text-slate-900 flex items-center gap-2">
          <CheckCircle2 size={20} className="text-emerald-600" />
          {answers.length} Réponses
        </h4>
        
        <div className="space-y-6">
          {answers.map((answer) => (
            <div key={answer.id} className="flex gap-6 pl-8 border-l-2 border-slate-100">
              <div className="flex flex-col items-center gap-1">
                <button onClick={() => handleVote(answer.id, false, 1)} className="p-1 hover:bg-emerald-50 text-slate-400 hover:text-emerald-600 rounded-lg transition-colors"><ChevronUp size={20} /></button>
                <span className="text-sm font-bold text-slate-900">{answer.votes || 0}</span>
                <button onClick={() => handleVote(answer.id, false, -1)} className="p-1 hover:bg-rose-50 text-slate-400 hover:text-rose-600 rounded-lg transition-colors"><ChevronDown size={20} /></button>
              </div>
              <div className="flex-1">
                <p className="text-slate-700 text-sm whitespace-pre-wrap leading-relaxed mb-4">{answer.content}</p>
                <div className="flex items-center justify-end gap-3">
                  <div className="text-right">
                    <p className="text-xs font-bold text-slate-900">{answer.authorName}</p>
                    <p className="text-[10px] text-slate-400">{format(new Date(answer.createdAt), 'dd MMM yyyy', { locale: fr })}</p>
                  </div>
                  <div className="w-8 h-8 bg-slate-50 rounded-lg border border-slate-100 flex items-center justify-center text-slate-400 text-xs font-bold">
                    {answer.authorName.charAt(0)}
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Post Answer */}
        <form onSubmit={submitAnswer} className="mt-8 space-y-4">
          <h4 className="font-bold text-slate-900">Votre réponse</h4>
          <textarea 
            value={newAnswer}
            onChange={(e) => setNewAnswer(e.target.value)}
            rows={4}
            placeholder="Apportez votre aide..."
            className="w-full px-4 py-3 rounded-2xl border border-slate-200 focus:ring-2 focus:ring-emerald-500 outline-none resize-none"
          ></textarea>
          <div className="flex justify-end">
            <button 
              disabled={loading || !newAnswer.trim()}
              className="flex items-center gap-2 bg-emerald-600 text-white px-6 py-3 rounded-2xl font-bold hover:bg-emerald-700 disabled:opacity-50 transition-all"
            >
              <Send size={18} />
              Publier ma réponse
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
