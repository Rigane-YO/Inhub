import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  collection,
  onSnapshot,
  query,
  orderBy,
  addDoc,
  updateDoc,
  doc,
  where,
  getDocs,
  getDoc,
  limit,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import { useAuth } from './App';
import { ChatSession, ChatMessage, UserProfile } from './types';
import { motion, AnimatePresence } from 'framer-motion';
import {
  MessageCircle,
  Search,
  Send,
  ChevronLeft,
  Plus,
  X,
} from 'lucide-react';
import { cn, safeFormatDate } from './utils';

export const MessagesPage = () => {
  const [chats, setChats] = useState<ChatSession[]>([]);
  const [userMap, setUserMap] = useState<Record<string, UserProfile>>({});
  const [selectedChat, setSelectedChat] = useState<ChatSession | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [newMessage, setNewMessage] = useState('');
  const [chatFilter, setChatFilter] = useState('');
  const [userSearchQuery, setUserSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<UserProfile[]>([]);
  const [isNewChatModalOpen, setIsNewChatModalOpen] = useState(false);
  const { profile } = useAuth();
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!profile) return;

    // Query without orderBy to avoid requiring a composite index; sort client-side.
    const q = query(
      collection(db, 'chats'),
      where('participants', 'array-contains', profile.uid),
      limit(50)
    );

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const list = snapshot.docs.map(
          (d) => ({ id: d.id, ...d.data() } as ChatSession)
        );
        list.sort(
          (a, b) =>
            new Date(b.updatedAt || 0).getTime() - new Date(a.updatedAt || 0).getTime()
        );
        setChats(list);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, 'chats');
      }
    );

    return unsubscribe;
  }, [profile]);

  // Resolve participant profiles for chat display
  useEffect(() => {
    if (!profile || chats.length === 0) return;
    const missingUids = new Set<string>();
    chats.forEach((chat) => {
      const otherUid = chat.participants.find((uid) => uid !== profile.uid);
      if (otherUid && !userMap[otherUid]) {
        missingUids.add(otherUid);
      }
    });
    if (missingUids.size === 0) return;

    let cancelled = false;
    Promise.all(
      Array.from(missingUids).map(async (uid) => {
        try {
          const snap = await getDoc(doc(db, 'users', uid));
          if (snap.exists()) {
            return { uid, data: snap.data() as UserProfile };
          }
        } catch {
          // ignore missing profile
        }
        return null;
      })
    ).then((results) => {
      if (cancelled) return;
      const updates: Record<string, UserProfile> = {};
      results.forEach((r) => {
        if (r) updates[r.uid] = r.data;
      });
      if (Object.keys(updates).length > 0) {
        setUserMap((prev) => ({ ...prev, ...updates }));
      }
    });

    return () => {
      cancelled = true;
    };
  }, [chats, profile, userMap]);

  useEffect(() => {
    if (!selectedChat) {
      setMessages([]);
      return;
    }

    const q = query(
      collection(db, 'chats', selectedChat.id, 'messages'),
      orderBy('createdAt', 'asc'),
      limit(100)
    );

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        setMessages(
          snapshot.docs.map((d) => ({ id: d.id, ...d.data() } as ChatMessage))
        );
      },
      (error) => {
        handleFirestoreError(
          error,
          OperationType.LIST,
          `chats/${selectedChat.id}/messages`
        );
      }
    );

    return unsubscribe;
  }, [selectedChat]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  const getOtherUser = (chat: ChatSession): UserProfile | undefined => {
    const otherUid = chat.participants.find((p) => p !== profile?.uid);
    return otherUid ? userMap[otherUid] : undefined;
  };

  const filteredChats = useMemo(() => {
    const term = chatFilter.trim().toLowerCase();
    if (!term) return chats;
    return chats.filter((chat) => {
      const other = getOtherUser(chat);
      const name = (other?.displayName || '').toLowerCase();
      const lastMsg = (chat.lastMessage || '').toLowerCase();
      return name.includes(term) || lastMsg.includes(term);
    });
  }, [chats, chatFilter, userMap, profile]);

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMessage.trim() || !selectedChat || !profile) return;

    const messageContent = newMessage.trim().slice(0, 2000);
    setNewMessage('');

    try {
      const now = new Date().toISOString();
      await addDoc(collection(db, 'chats', selectedChat.id, 'messages'), {
        chatId: selectedChat.id,
        senderId: profile.uid,
        content: messageContent,
        createdAt: now,
      });

      await updateDoc(doc(db, 'chats', selectedChat.id), {
        lastMessage: messageContent.slice(0, 500),
        updatedAt: now,
      });
    } catch (err) {
      console.error(err);
    }
  };

  const startNewChat = async (targetUser: UserProfile) => {
    if (!profile) return;

    setUserMap((prev) => ({ ...prev, [targetUser.uid]: targetUser }));

    const existingChat = chats.find((c) => c.participants.includes(targetUser.uid));
    if (existingChat) {
      setSelectedChat(existingChat);
      setIsNewChatModalOpen(false);
      return;
    }

    try {
      const now = new Date().toISOString();
      const chatRef = await addDoc(collection(db, 'chats'), {
        participants: [profile.uid, targetUser.uid],
        updatedAt: now,
      });
      setSelectedChat({
        id: chatRef.id,
        participants: [profile.uid, targetUser.uid],
        updatedAt: now,
      });
      setIsNewChatModalOpen(false);
      setUserSearchQuery('');
      setSearchResults([]);
    } catch (err) {
      console.error(err);
    }
  };

  const openNewChatModal = async () => {
    setIsNewChatModalOpen(true);
    try {
      const snap = await getDocs(query(collection(db, 'users'), limit(20)));
      const list = snap.docs
        .map((d) => d.data() as UserProfile)
        .filter((u) => u.uid !== profile?.uid);
      setSearchResults(list);
    } catch (err) {
      console.error(err);
    }
  };

  const handleUserSearch = async (queryStr: string) => {
    setUserSearchQuery(queryStr);
    try {
      const snap = await getDocs(query(collection(db, 'users'), limit(30)));
      const term = queryStr.trim().toLowerCase();
      const list = snap.docs
        .map((d) => d.data() as UserProfile)
        .filter((u) => {
          if (u.uid === profile?.uid) return false;
          if (!term) return true;
          return (
            (u.displayName || '').toLowerCase().includes(term) ||
            (u.email || '').toLowerCase().includes(term) ||
            (u.major || '').toLowerCase().includes(term)
          );
        });
      setSearchResults(list);
    } catch (err) {
      console.error(err);
    }
  };

  const selectedOtherUser = selectedChat ? getOtherUser(selectedChat) : undefined;

  return (
    <div className="h-[calc(100vh-11rem)] min-h-[500px] bg-white rounded-3xl border border-slate-200 overflow-hidden flex shadow-sm">
      {/* Sidebar */}
      <div
        className={cn(
          'w-full lg:w-80 border-r border-slate-100 flex flex-col',
          selectedChat && 'hidden lg:flex'
        )}
      >
        <div className="p-5 border-b border-slate-100">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-xl font-bold text-slate-900">Messages</h3>
            <button
              onClick={openNewChatModal}
              className="p-2 bg-emerald-50 text-emerald-700 rounded-xl hover:bg-emerald-100 transition-colors"
              title="Nouvelle discussion"
            >
              <Plus size={20} />
            </button>
          </div>
          <div className="relative">
            <Search
              size={16}
              className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
            />
            <input
              type="text"
              value={chatFilter}
              onChange={(e) => setChatFilter(e.target.value)}
              placeholder="Filtrer les discussions..."
              className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-100 rounded-xl text-sm focus:ring-2 focus:ring-emerald-500 outline-none"
            />
          </div>
        </div>

        <div className="flex-1 overflow-y-auto">
          {filteredChats.length > 0 ? (
            filteredChats.map((chat) => {
              const other = getOtherUser(chat);
              const name = other?.displayName || other?.email || 'Membre UniHub';
              return (
                <button
                  key={chat.id}
                  onClick={() => setSelectedChat(chat)}
                  className={cn(
                    'w-full p-4 flex items-center gap-3 hover:bg-slate-50 transition-colors border-b border-slate-50 text-left',
                    selectedChat?.id === chat.id && 'bg-emerald-50/70'
                  )}
                >
                  <img
                    src={
                      other?.photoURL ||
                      `https://api.dicebear.com/7.x/avataaars/svg?seed=${other?.uid || chat.id}`
                    }
                    alt={name}
                    className="w-11 h-11 rounded-2xl border border-slate-200 bg-white flex-shrink-0 object-cover"
                  />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between mb-0.5 gap-2">
                      <span className="font-bold text-slate-900 text-sm truncate">
                        {name}
                      </span>
                      <span className="text-[10px] text-slate-400 flex-shrink-0">
                        {safeFormatDate(chat.updatedAt, 'HH:mm')}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 truncate">
                      {chat.lastMessage || 'Nouvelle discussion'}
                    </p>
                  </div>
                </button>
              );
            })
          ) : (
            <div className="p-8 text-center text-slate-400">
              <p className="text-sm">Aucune discussion.</p>
              <button
                onClick={openNewChatModal}
                className="mt-3 text-xs font-bold text-emerald-600 hover:underline"
              >
                Démarrer un échange
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Chat Area */}
      <div
        className={cn(
          'flex-1 flex flex-col bg-slate-50/40',
          !selectedChat && 'hidden lg:flex items-center justify-center'
        )}
      >
        {selectedChat ? (
          <>
            {/* Chat Header */}
            <div className="h-16 bg-white border-b border-slate-100 flex items-center justify-between px-5">
              <div className="flex items-center gap-3 min-w-0">
                <button
                  onClick={() => setSelectedChat(null)}
                  className="p-2 -ml-2 text-slate-500 hover:bg-slate-50 rounded-lg lg:hidden"
                >
                  <ChevronLeft size={22} />
                </button>
                <img
                  src={
                    selectedOtherUser?.photoURL ||
                    `https://api.dicebear.com/7.x/avataaars/svg?seed=${
                      selectedOtherUser?.uid || selectedChat.id
                    }`
                  }
                  alt=""
                  className="w-10 h-10 rounded-xl border border-slate-200 object-cover bg-white flex-shrink-0"
                />
                <div className="min-w-0">
                  <h4 className="font-bold text-slate-900 text-sm truncate">
                    {selectedOtherUser?.displayName ||
                      selectedOtherUser?.email ||
                      'Membre UniHub'}
                  </h4>
                  <p className="text-[11px] text-slate-500 truncate capitalize">
                    {selectedOtherUser?.major || selectedOtherUser?.role || 'Étudiant'}
                  </p>
                </div>
              </div>
            </div>

            {/* Messages List */}
            <div ref={scrollRef} className="flex-1 overflow-y-auto p-6 space-y-3">
              {messages.length === 0 && (
                <div className="text-center py-12 text-slate-400 text-sm">
                  Envoyez un premier message pour lancer la conversation.
                </div>
              )}
              {messages.map((msg) => {
                const isMe = msg.senderId === profile?.uid;
                return (
                  <div
                    key={msg.id}
                    className={cn('flex', isMe ? 'justify-end' : 'justify-start')}
                  >
                    <div
                      className={cn(
                        'max-w-[75%] px-4 py-3 rounded-2xl text-sm shadow-sm',
                        isMe
                          ? 'bg-emerald-600 text-white rounded-tr-sm'
                          : 'bg-white text-slate-700 rounded-tl-sm border border-slate-100'
                      )}
                    >
                      <p className="leading-relaxed whitespace-pre-wrap break-words">
                        {msg.content}
                      </p>
                      <p
                        className={cn(
                          'text-[10px] mt-1 text-right',
                          isMe ? 'text-emerald-100' : 'text-slate-400'
                        )}
                      >
                        {safeFormatDate(msg.createdAt, 'HH:mm')}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Input Area */}
            <div className="p-4 bg-white border-t border-slate-100">
              <form onSubmit={handleSendMessage} className="flex items-center gap-3">
                <input
                  type="text"
                  value={newMessage}
                  onChange={(e) => setNewMessage(e.target.value)}
                  maxLength={2000}
                  placeholder="Écrivez votre message..."
                  className="flex-1 px-4 py-3 bg-slate-50 border border-slate-200 rounded-2xl text-sm focus:ring-2 focus:ring-emerald-500 outline-none"
                />
                <button
                  type="submit"
                  disabled={!newMessage.trim()}
                  className="w-12 h-12 bg-emerald-600 text-white rounded-2xl flex items-center justify-center hover:bg-emerald-700 transition-all shadow-lg shadow-emerald-200/70 disabled:opacity-50"
                >
                  <Send size={18} />
                </button>
              </form>
            </div>
          </>
        ) : (
          <div className="text-center p-8">
            <div className="w-20 h-20 bg-slate-100 rounded-3xl flex items-center justify-center text-slate-300 mx-auto mb-5">
              <MessageCircle size={38} />
            </div>
            <h3 className="text-xl font-bold text-slate-900">Vos Messages</h3>
            <p className="text-slate-500 text-sm max-w-xs mx-auto mt-2">
              Sélectionnez une discussion ou contactez un camarade ou un enseignant.
            </p>
          </div>
        )}
      </div>

      {/* New Chat Modal */}
      <AnimatePresence>
        {isNewChatModalOpen && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsNewChatModalOpen(false)}
              className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 16 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 16 }}
              className="relative w-full max-w-md bg-white rounded-3xl shadow-2xl overflow-hidden"
            >
              <div className="p-6 border-b border-slate-100 flex items-center justify-between">
                <h3 className="text-xl font-bold text-slate-900">Nouvelle discussion</h3>
                <button
                  onClick={() => setIsNewChatModalOpen(false)}
                  className="p-2 hover:bg-slate-100 rounded-xl transition-colors"
                >
                  <X size={20} />
                </button>
              </div>
              <div className="p-6 space-y-5">
                <div className="relative">
                  <Search
                    size={16}
                    className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                  />
                  <input
                    type="text"
                    placeholder="Rechercher par nom, email ou filière..."
                    value={userSearchQuery}
                    onChange={(e) => handleUserSearch(e.target.value)}
                    className="w-full pl-10 pr-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-emerald-500 outline-none"
                  />
                </div>
                <div className="space-y-2 max-h-64 overflow-y-auto">
                  {searchResults.map((u) => (
                    <button
                      key={u.uid}
                      onClick={() => startNewChat(u)}
                      className="w-full p-3 flex items-center gap-3 hover:bg-emerald-50 rounded-xl transition-colors text-left"
                    >
                      <img
                        src={
                          u.photoURL ||
                          `https://api.dicebear.com/7.x/avataaars/svg?seed=${u.uid}`
                        }
                        alt=""
                        className="w-10 h-10 rounded-full border border-slate-200 object-cover bg-white"
                      />
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-slate-900 truncate">
                          {u.displayName || u.email}
                        </p>
                        <p className="text-xs text-slate-500 truncate capitalize">
                          {u.major || u.role}
                        </p>
                      </div>
                    </button>
                  ))}
                  {searchResults.length === 0 && (
                    <p className="text-center text-sm text-slate-400 py-6">
                      Aucun utilisateur trouvé.
                    </p>
                  )}
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};
