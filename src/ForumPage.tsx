import React, { useState, useEffect, useMemo } from 'react';
import {
  collection,
  onSnapshot,
  query,
  orderBy,
  addDoc,
  updateDoc,
  deleteDoc,
  doc,
  increment,
  limit,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import { useAuth } from './App';
import { ForumQuestion, ForumAnswer } from './types';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Plus,
  X,
  Search,
  ChevronUp,
  ChevronDown,
  Tag,
  CheckCircle2,
  Send,
  AlertCircle,
  Trophy,
  Trash2,
} from 'lucide-react';
import { cn, safeFormatDate } from './utils';

type SortMode = 'recent' | 'popular' | 'unanswered';

export const ForumPage = () => {
  const [questions, setQuestions] = useState<ForumQuestion[]>([]);
  const [selectedQuestionId, setSelectedQuestionId] = useState<string | null>(null);
  const [isAskModalOpen, setIsAskModalOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [sortMode, setSortMode] = useState<SortMode>('recent');
  const [loading, setLoading] = useState(true);
  const { profile } = useAuth();

  useEffect(() => {
    if (!profile) return;
    const q = query(collection(db, 'forum_questions'), orderBy('createdAt', 'desc'), limit(50));
    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        setQuestions(snapshot.docs.map((d) => ({ id: d.id, ...d.data() } as ForumQuestion)));
        setLoading(false);
      },
      (error) => {
        setLoading(false);
        handleFirestoreError(error, OperationType.LIST, 'forum_questions');
      }
    );
    return unsubscribe;
  }, [profile]);

  const selectedQuestion = useMemo(
    () => questions.find((q) => q.id === selectedQuestionId) || null,
    [questions, selectedQuestionId]
  );

  // Compute live leaderboard from real questions activity
  const leaderboard = useMemo(() => {
    const scoreMap = new Map<string, { name: string; points: number; count: number }>();
    questions.forEach((q) => {
      const existing = scoreMap.get(q.authorId) || {
        name: q.authorName || 'Anonyme',
        points: 0,
        count: 0,
      };
      existing.points += Math.max(0, q.votes || 0) * 10 + 5;
      existing.count += 1;
      scoreMap.set(q.authorId, existing);
    });
    return Array.from(scoreMap.values())
      .sort((a, b) => b.points - a.points)
      .slice(0, 5);
  }, [questions]);

  const filteredQuestions = useMemo(() => {
    const term = searchQuery.trim().toLowerCase();
    let list = questions.filter((q) => {
      if (!term) return true;
      return (
        q.title.toLowerCase().includes(term) ||
        q.content.toLowerCase().includes(term) ||
        (q.tags || []).some((t) => t.toLowerCase().includes(term))
      );
    });
    if (sortMode === 'unanswered') {
      list = list.filter((q) => (q.answerCount || 0) === 0);
    } else if (sortMode === 'popular') {
      list = [...list].sort((a, b) => (b.votes || 0) - (a.votes || 0));
    }
    return list;
  }, [questions, searchQuery, sortMode]);

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-3xl font-bold text-slate-900">Forum d'entraide</h2>
          <p className="text-slate-500 mt-1">
            Posez vos questions académiques et entraidez-vous entre promos.
          </p>
        </div>
        <button
          onClick={() => setIsAskModalOpen(true)}
          className="flex items-center justify-center gap-2 bg-emerald-600 text-white px-6 py-3 rounded-2xl font-bold hover:bg-emerald-700 transition-all shadow-lg shadow-emerald-200/70"
        >
          <Plus size={20} />
          Poser une question
        </button>
      </div>

      <div className="flex flex-col lg:flex-row gap-8">
        {/* Main Content */}
        <div className="flex-1 space-y-5">
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search
                size={18}
                className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400"
              />
              <input
                type="text"
                placeholder="Rechercher une question, un mot-clé, un tag..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-11 pr-4 py-3.5 rounded-2xl border border-slate-200 focus:ring-2 focus:ring-emerald-500 focus:border-transparent outline-none transition-all bg-white text-sm"
              />
            </div>
            <div className="flex bg-white border border-slate-200 rounded-2xl p-1 gap-1 self-start sm:self-auto">
              {([
                { id: 'recent', label: 'Récentes' },
                { id: 'popular', label: 'Populaires' },
                { id: 'unanswered', label: 'Sans rép.' },
              ] as const).map((tab) => (
                <button
                  key={tab.id}
                  onClick={() => setSortMode(tab.id)}
                  className={cn(
                    'px-3 py-2 rounded-xl text-xs font-bold transition-colors whitespace-nowrap',
                    sortMode === tab.id
                      ? 'bg-emerald-600 text-white'
                      : 'text-slate-500 hover:bg-slate-50'
                  )}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-4">
            {loading ? (
              Array.from({ length: 4 }).map((_, i) => (
                <div
                  key={i}
                  className="bg-white p-6 rounded-3xl border border-slate-200 animate-pulse"
                >
                  <div className="h-5 bg-slate-100 rounded w-3/4 mb-3" />
                  <div className="h-4 bg-slate-100 rounded w-1/2" />
                </div>
              ))
            ) : filteredQuestions.length > 0 ? (
              filteredQuestions.map((q) => (
                <motion.div
                  key={q.id}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  onClick={() => setSelectedQuestionId(q.id)}
                  className="bg-white p-6 rounded-3xl border border-slate-200 hover:border-emerald-400 hover:shadow-lg transition-all cursor-pointer group"
                >
                  <div className="flex gap-5">
                    <div className="hidden sm:flex flex-col items-center gap-2">
                      <div className="w-14 h-12 bg-slate-50 rounded-xl flex flex-col items-center justify-center border border-slate-100 group-hover:bg-emerald-50 group-hover:border-emerald-100 transition-colors">
                        <span className="text-base font-bold text-slate-900 leading-none">
                          {q.votes || 0}
                        </span>
                        <span className="text-[10px] font-bold text-slate-400 uppercase mt-0.5">
                          Votes
                        </span>
                      </div>
                      <div
                        className={cn(
                          'w-14 h-12 rounded-xl flex flex-col items-center justify-center border transition-colors',
                          (q.answerCount || 0) > 0
                            ? 'bg-emerald-50 border-emerald-100 text-emerald-700'
                            : 'bg-white border-slate-100 text-slate-400'
                        )}
                      >
                        <span className="text-base font-bold leading-none">
                          {q.answerCount || 0}
                        </span>
                        <span className="text-[10px] font-bold uppercase mt-0.5">Rép.</span>
                      </div>
                    </div>

                    <div className="flex-1 min-w-0">
                      <h3 className="text-lg font-bold text-slate-900 mb-2 group-hover:text-emerald-700 transition-colors line-clamp-2">
                        {q.title}
                      </h3>
                      <p className="text-slate-600 text-sm mb-4 line-clamp-2">{q.content}</p>

                      <div className="flex flex-wrap items-center gap-2">
                        {(q.tags || []).slice(0, 5).map((tag) => (
                          <span
                            key={tag}
                            className="px-2.5 py-1 bg-slate-100 text-slate-600 rounded-lg text-[10px] font-bold uppercase tracking-wider"
                          >
                            {tag}
                          </span>
                        ))}
                        <div className="flex items-center gap-2 ml-auto">
                          <div className="w-6 h-6 bg-emerald-50 text-emerald-700 rounded-full flex items-center justify-center text-[10px] font-bold">
                            {(q.authorName || 'A').charAt(0).toUpperCase()}
                          </div>
                          <span className="text-xs text-slate-600 font-medium">
                            {q.authorName}
                          </span>
                          <span className="text-xs text-slate-400">
                            • {safeFormatDate(q.createdAt, 'dd MMM')}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                </motion.div>
              ))
            ) : (
              <div className="py-16 text-center bg-white rounded-3xl border border-dashed border-slate-300">
                <p className="text-slate-500 font-medium">Aucune question trouvée.</p>
                {searchQuery && (
                  <button
                    onClick={() => setSearchQuery('')}
                    className="mt-3 text-sm font-bold text-emerald-600 hover:underline"
                  >
                    Réinitialiser la recherche
                  </button>
                )}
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
              {[
                'Informatique',
                'Maths',
                'Physique',
                'Droit',
                'Gestion',
                'S1',
                'Examen',
                'Projet',
              ].map((tag) => (
                <button
                  key={tag}
                  onClick={() => setSearchQuery(searchQuery === tag ? '' : tag)}
                  className={cn(
                    'px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors border',
                    searchQuery === tag
                      ? 'bg-emerald-600 text-white border-emerald-600'
                      : 'bg-slate-50 hover:bg-emerald-50 hover:text-emerald-700 text-slate-600 border-slate-100'
                  )}
                >
                  {tag}
                </button>
              ))}
            </div>
          </div>

          <div className="bg-emerald-700 p-6 rounded-3xl text-white shadow-xl shadow-emerald-200/60">
            <h3 className="font-bold mb-1 flex items-center gap-2">
              <Trophy size={18} className="text-amber-300" />
              Top Contributeurs
            </h3>
            <p className="text-emerald-100 text-xs mb-4">
              Basé sur l'activité et les votes de la communauté.
            </p>
            {leaderboard.length > 0 ? (
              <div className="space-y-3">
                {leaderboard.map((entry, idx) => (
                  <div key={`${entry.name}-${idx}`} className="flex items-center justify-between text-sm">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="w-6 h-6 bg-white/20 rounded-lg flex items-center justify-center text-xs font-bold flex-shrink-0">
                        {idx + 1}
                      </span>
                      <span className="truncate font-medium">{entry.name}</span>
                    </div>
                    <span className="font-bold text-emerald-100 flex-shrink-0">
                      {entry.points} pts
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-emerald-100/80 py-2">
                Posez la première question pour apparaître dans le classement !
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Modals */}
      <AnimatePresence>
        {isAskModalOpen && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsAskModalOpen(false)}
              className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 16 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 16 }}
              className="relative w-full max-w-2xl bg-white rounded-3xl shadow-2xl overflow-hidden"
            >
              <div className="p-6 border-b border-slate-100 flex items-center justify-between">
                <h3 className="text-xl font-bold text-slate-900">Poser une question</h3>
                <button
                  onClick={() => setIsAskModalOpen(false)}
                  className="p-2 hover:bg-slate-100 rounded-xl transition-colors"
                >
                  <X size={20} />
                </button>
              </div>
              <AskQuestionForm onClose={() => setIsAskModalOpen(false)} />
            </motion.div>
          </div>
        )}

        {selectedQuestion && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setSelectedQuestionId(null)}
              className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 16 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 16 }}
              className="relative w-full max-w-4xl max-h-[90vh] bg-white rounded-3xl shadow-2xl overflow-hidden flex flex-col"
            >
              <div className="p-6 border-b border-slate-100 flex items-center justify-between bg-white sticky top-0 z-10">
                <h3 className="text-xl font-bold text-slate-900 truncate pr-4">
                  {selectedQuestion.title}
                </h3>
                <button
                  onClick={() => setSelectedQuestionId(null)}
                  className="p-2 hover:bg-slate-100 rounded-xl transition-colors flex-shrink-0"
                >
                  <X size={20} />
                </button>
              </div>
              <div className="flex-1 overflow-y-auto p-6 space-y-8">
                <QuestionDetail
                  question={selectedQuestion}
                  onDeleted={() => setSelectedQuestionId(null)}
                />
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
    if (!profile) return;
    setLoading(true);
    setError(null);

    const formData = new FormData(e.currentTarget);
    const title = (formData.get('title') as string).trim();
    const content = (formData.get('content') as string).trim();
    const tagsInput = formData.get('tags') as string;

    if (!title || !content) {
      setError('Veuillez remplir le titre et le contenu de votre question.');
      setLoading(false);
      return;
    }

    const tags = tagsInput
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean)
      .slice(0, 10);

    try {
      await addDoc(collection(db, 'forum_questions'), {
        title: title.slice(0, 300),
        content: content.slice(0, 5000),
        tags,
        authorId: profile.uid,
        authorName: (profile.displayName || profile.email || 'Anonyme').slice(0, 120),
        votes: 0,
        answerCount: 0,
        createdAt: new Date().toISOString(),
      });
      onClose();
    } catch (err) {
      console.error(err);
      setError('Une erreur est survenue lors de la publication.');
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
        <label className="text-sm font-bold text-slate-700">Titre de la question</label>
        <input
          name="title"
          type="text"
          maxLength={300}
          placeholder="Soyez spécifique. Ex: Comment résoudre cette intégrale en Maths S1 ?"
          className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:ring-2 focus:ring-emerald-500 outline-none"
        />
      </div>
      <div className="space-y-2">
        <label className="text-sm font-bold text-slate-700">Contenu</label>
        <textarea
          name="content"
          rows={6}
          maxLength={5000}
          placeholder="Décrivez votre problème et ce que vous avez déjà essayé..."
          className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:ring-2 focus:ring-emerald-500 outline-none resize-none"
        />
      </div>
      <div className="space-y-2">
        <label className="text-sm font-bold text-slate-700">
          Tags (séparés par des virgules, max 10)
        </label>
        <input
          name="tags"
          type="text"
          placeholder="Ex: Maths, S1, Examen"
          className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:ring-2 focus:ring-emerald-500 outline-none"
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
          {loading ? 'Envoi...' : 'Poser la question'}
        </button>
      </div>
    </form>
  );
};

const QuestionDetail = ({
  question,
  onDeleted,
}: {
  question: ForumQuestion;
  onDeleted: () => void;
}) => {
  const { profile } = useAuth();
  const [answers, setAnswers] = useState<ForumAnswer[]>([]);
  const [newAnswer, setNewAnswer] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const q = query(
      collection(db, 'forum_questions', question.id, 'answers'),
      orderBy('createdAt', 'asc'),
      limit(100)
    );
    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        setAnswers(snapshot.docs.map((d) => ({ id: d.id, ...d.data() } as ForumAnswer)));
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, `forum_questions/${question.id}/answers`);
      }
    );
    return unsubscribe;
  }, [question.id]);

  const handleVote = async (id: string, isQuestion: boolean, amount: number) => {
    const ref = isQuestion
      ? doc(db, 'forum_questions', id)
      : doc(db, 'forum_questions', question.id, 'answers', id);
    await updateDoc(ref, { votes: increment(amount) });
  };

  const handleDeleteQuestion = async () => {
    await deleteDoc(doc(db, 'forum_questions', question.id));
    onDeleted();
  };

  const handleDeleteAnswer = async (answerId: string) => {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'forum_questions', question.id, 'answers', answerId));
    batch.update(doc(db, 'forum_questions', question.id), {
      answerCount: increment(-1),
    });
    await batch.commit();
  };

  const submitAnswer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newAnswer.trim() || !profile) return;
    setLoading(true);
    try {
      await addDoc(collection(db, 'forum_questions', question.id, 'answers'), {
        questionId: question.id,
        content: newAnswer.trim().slice(0, 5000),
        authorId: profile.uid,
        authorName: (profile.displayName || profile.email || 'Anonyme').slice(0, 120),
        votes: 0,
        createdAt: new Date().toISOString(),
      });
      await updateDoc(doc(db, 'forum_questions', question.id), {
        answerCount: increment(1),
      });
      setNewAnswer('');
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const canDeleteQuestion =
    profile?.role === 'admin' || question.authorId === profile?.uid;

  return (
    <div className="space-y-8">
      {/* Question Section */}
      <div className="flex gap-5">
        <div className="flex flex-col items-center gap-1">
          <button
            onClick={() => handleVote(question.id, true, 1)}
            className="p-2 hover:bg-emerald-50 text-slate-400 hover:text-emerald-600 rounded-xl transition-colors"
            title="Voter pour"
          >
            <ChevronUp size={24} />
          </button>
          <span className="text-xl font-bold text-slate-900">{question.votes || 0}</span>
          <button
            onClick={() => handleVote(question.id, true, -1)}
            className="p-2 hover:bg-rose-50 text-slate-400 hover:text-rose-600 rounded-xl transition-colors"
            title="Voter contre"
          >
            <ChevronDown size={24} />
          </button>
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-slate-700 whitespace-pre-wrap leading-relaxed mb-6">
            {question.content}
          </p>
          <div className="flex flex-wrap gap-2 mb-6">
            {(question.tags || []).map((tag) => (
              <span
                key={tag}
                className="px-3 py-1 bg-slate-100 text-slate-600 rounded-lg text-xs font-bold uppercase tracking-wider"
              >
                {tag}
              </span>
            ))}
          </div>
          <div className="flex flex-wrap items-center justify-between gap-4 p-4 bg-slate-50 rounded-2xl">
            <div>
              {canDeleteQuestion && (
                <button
                  onClick={handleDeleteQuestion}
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-rose-600 hover:bg-rose-50 px-3 py-1.5 rounded-lg transition-colors"
                >
                  <Trash2 size={14} />
                  Supprimer la question
                </button>
              )}
            </div>
            <div className="flex items-center gap-3 ml-auto">
              <div className="text-right">
                <p className="text-[10px] text-slate-400 uppercase font-bold">Posée par</p>
                <p className="text-sm font-bold text-slate-900">{question.authorName}</p>
                <p className="text-[10px] text-slate-500">
                  {safeFormatDate(question.createdAt, 'dd MMM yyyy à HH:mm')}
                </p>
              </div>
              <div className="w-10 h-10 bg-white rounded-xl border border-slate-200 flex items-center justify-center text-emerald-700 font-bold">
                {(question.authorName || 'A').charAt(0).toUpperCase()}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Answers Section */}
      <div className="space-y-6">
        <h4 className="text-lg font-bold text-slate-900 flex items-center gap-2">
          <CheckCircle2 size={20} className="text-emerald-600" />
          {answers.length} Réponse{answers.length > 1 ? 's' : ''}
        </h4>

        <div className="space-y-5">
          {answers.map((answer) => {
            const canDeleteAnswer =
              profile?.role === 'admin' || answer.authorId === profile?.uid;
            return (
              <div
                key={answer.id}
                className="flex gap-5 pl-5 border-l-2 border-emerald-100"
              >
                <div className="flex flex-col items-center gap-0.5">
                  <button
                    onClick={() => handleVote(answer.id, false, 1)}
                    className="p-1 hover:bg-emerald-50 text-slate-400 hover:text-emerald-600 rounded-lg transition-colors"
                  >
                    <ChevronUp size={20} />
                  </button>
                  <span className="text-sm font-bold text-slate-900">{answer.votes || 0}</span>
                  <button
                    onClick={() => handleVote(answer.id, false, -1)}
                    className="p-1 hover:bg-rose-50 text-slate-400 hover:text-rose-600 rounded-lg transition-colors"
                  >
                    <ChevronDown size={20} />
                  </button>
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-slate-700 text-sm whitespace-pre-wrap leading-relaxed mb-3">
                    {answer.content}
                  </p>
                  <div className="flex items-center justify-between gap-3">
                    {canDeleteAnswer ? (
                      <button
                        onClick={() => handleDeleteAnswer(answer.id)}
                        className="text-xs text-slate-400 hover:text-rose-600 flex items-center gap-1"
                      >
                        <Trash2 size={13} />
                        Supprimer
                      </button>
                    ) : (
                      <span />
                    )}
                    <div className="flex items-center gap-2.5">
                      <div className="text-right">
                        <p className="text-xs font-bold text-slate-900">{answer.authorName}</p>
                        <p className="text-[10px] text-slate-400">
                          {safeFormatDate(answer.createdAt, 'dd MMM yyyy')}
                        </p>
                      </div>
                      <div className="w-8 h-8 bg-slate-50 rounded-lg border border-slate-100 flex items-center justify-center text-slate-500 text-xs font-bold">
                        {(answer.authorName || 'A').charAt(0).toUpperCase()}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Post Answer */}
        <form onSubmit={submitAnswer} className="pt-4 border-t border-slate-100 space-y-4">
          <h4 className="font-bold text-slate-900">Votre réponse</h4>
          <textarea
            value={newAnswer}
            onChange={(e) => setNewAnswer(e.target.value)}
            rows={4}
            maxLength={5000}
            placeholder="Apportez votre aide et vos explications..."
            className="w-full px-4 py-3 rounded-2xl border border-slate-200 focus:ring-2 focus:ring-emerald-500 outline-none resize-none"
          />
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
