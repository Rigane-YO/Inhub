import React, { useState, useEffect, useRef } from 'react';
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
  limit
} from 'firebase/firestore';
import { db } from './firebase';
import { useAuth } from './App';
import { ChatSession, ChatMessage, UserProfile } from './types';
import { motion, AnimatePresence } from 'framer-motion';
import { format } from 'date-fns';
import { fr } from 'date-fns/locale';
import { 
  MessageCircle, 
  Search, 
  Send, 
  User as UserIcon, 
  MoreVertical, 
  Phone, 
  Video,
  ChevronLeft,
  Plus,
  X
} from 'lucide-react';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export const MessagesPage = () => {
  const [chats, setChats] = useState<ChatSession[]>([]);
  const [selectedChat, setSelectedChat] = useState<ChatSession | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [newMessage, setNewMessage] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [isNewChatModalOpen, setIsNewChatModalOpen] = useState(false);
  const { profile } = useAuth();
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!profile) return;

    const q = query(
      collection(db, 'chats'), 
      where('participants', 'array-contains', profile.uid),
      orderBy('updatedAt', 'desc')
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      setChats(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as ChatSession)));
    });

    return unsubscribe;
  }, [profile]);

  useEffect(() => {
    if (!selectedChat) return;

    const q = query(
      collection(db, 'chats', selectedChat.id, 'messages'),
      orderBy('createdAt', 'asc')
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      setMessages(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as ChatMessage)));
    });

    return unsubscribe;
  }, [selectedChat]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMessage.trim() || !selectedChat || !profile) return;

    const messageContent = newMessage;
    setNewMessage('');

    try {
      await addDoc(collection(db, 'chats', selectedChat.id, 'messages'), {
        chatId: selectedChat.id,
        senderId: profile.uid,
        content: messageContent,
        createdAt: new Date().toISOString()
      });

      await updateDoc(doc(db, 'chats', selectedChat.id), {
        lastMessage: messageContent,
        updatedAt: new Date().toISOString()
      });
    } catch (err) {
      console.error(err);
    }
  };

  const startNewChat = async (targetUser: UserProfile) => {
    if (!profile) return;

    // Check if chat already exists
    const existingChat = chats.find(c => c.participants.includes(targetUser.uid));
    if (existingChat) {
      setSelectedChat(existingChat);
      setIsNewChatModalOpen(false);
      return;
    }

    try {
      const chatRef = await addDoc(collection(db, 'chats'), {
        participants: [profile.uid, targetUser.uid],
        updatedAt: new Date().toISOString()
      });
      setSelectedChat({ id: chatRef.id, participants: [profile.uid, targetUser.uid], updatedAt: new Date().toISOString() });
      setIsNewChatModalOpen(false);
    } catch (err) {
      console.error(err);
    }
  };

  const searchUsers = async (queryStr: string) => {
    setSearchQuery(queryStr);
    if (queryStr.length < 2) {
      setUsers([]);
      return;
    }

    const q = query(
      collection(db, 'users'),
      where('displayName', '>=', queryStr),
      where('displayName', '<=', queryStr + '\uf8ff'),
      limit(5)
    );

    const snapshot = await getDocs(q);
    setUsers(snapshot.docs.map(doc => doc.data() as UserProfile).filter(u => u.uid !== profile?.uid));
  };

  return (
    <div className="h-[calc(100vh-12rem)] bg-white rounded-3xl border border-slate-200 overflow-hidden flex shadow-sm">
      {/* Sidebar */}
      <div className={cn(
        "w-full lg:w-80 border-r border-slate-100 flex flex-col",
        selectedChat && "hidden lg:flex"
      )}>
        <div className="p-6 border-b border-slate-100">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-xl font-bold text-slate-900">Messages</h3>
            <button 
              onClick={() => setIsNewChatModalOpen(true)}
              className="p-2 bg-emerald-50 text-emerald-600 rounded-xl hover:bg-emerald-100 transition-colors"
            >
              <Plus size={20} />
            </button>
          </div>
          <div className="relative">
            <Search size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input 
              type="text" 
              placeholder="Rechercher une discussion..." 
              className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border-none rounded-xl text-sm focus:ring-2 focus:ring-emerald-500 outline-none"
            />
          </div>
        </div>

        <div className="flex-1 overflow-y-auto">
          {chats.length > 0 ? chats.map((chat) => (
            <button
              key={chat.id}
              onClick={() => setSelectedChat(chat)}
              className={cn(
                "w-full p-4 flex items-center gap-3 hover:bg-slate-50 transition-colors border-b border-slate-50",
                selectedChat?.id === chat.id && "bg-emerald-50/50"
              )}
            >
              <div className="w-12 h-12 bg-slate-100 rounded-2xl flex items-center justify-center text-slate-400 font-bold">
                {chat.participants.find(p => p !== profile?.uid)?.charAt(0) || 'U'}
              </div>
              <div className="flex-1 text-left min-w-0">
                <div className="flex items-center justify-between mb-1">
                  <span className="font-bold text-slate-900 text-sm truncate">Utilisateur</span>
                  <span className="text-[10px] text-slate-400">{format(new Date(chat.updatedAt), 'HH:mm')}</span>
                </div>
                <p className="text-xs text-slate-500 truncate">{chat.lastMessage || 'Nouvelle discussion'}</p>
              </div>
            </button>
          )) : (
            <div className="p-8 text-center text-slate-400">
              <p className="text-sm">Aucune discussion.</p>
            </div>
          )}
        </div>
      </div>

      {/* Chat Area */}
      <div className={cn(
        "flex-1 flex flex-col bg-slate-50/30",
        !selectedChat && "hidden lg:flex items-center justify-center"
      )}>
        {selectedChat ? (
          <>
            {/* Chat Header */}
            <div className="h-16 bg-white border-b border-slate-100 flex items-center justify-between px-6">
              <div className="flex items-center gap-3">
                <button onClick={() => setSelectedChat(null)} className="p-2 -ml-2 text-slate-400 hover:bg-slate-50 rounded-lg lg:hidden">
                  <ChevronLeft size={24} />
                </button>
                <div className="w-10 h-10 bg-slate-100 rounded-xl flex items-center justify-center text-slate-400 font-bold">
                  {selectedChat.participants.find(p => p !== profile?.uid)?.charAt(0) || 'U'}
                </div>
                <div>
                  <h4 className="font-bold text-slate-900 text-sm">Discussion</h4>
                  <p className="text-[10px] text-emerald-500 font-bold uppercase tracking-wider">En ligne</p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button className="p-2 text-slate-400 hover:bg-slate-50 rounded-lg"><Phone size={20} /></button>
                <button className="p-2 text-slate-400 hover:bg-slate-50 rounded-lg"><Video size={20} /></button>
                <button className="p-2 text-slate-400 hover:bg-slate-50 rounded-lg"><MoreVertical size={20} /></button>
              </div>
            </div>

            {/* Messages List */}
            <div ref={scrollRef} className="flex-1 overflow-y-auto p-6 space-y-4">
              {messages.map((msg) => {
                const isMe = msg.senderId === profile?.uid;
                return (
                  <div key={msg.id} className={cn("flex", isMe ? "justify-end" : "justify-start")}>
                    <div className={cn(
                      "max-w-[70%] p-4 rounded-2xl text-sm shadow-sm",
                      isMe ? "bg-emerald-600 text-white rounded-tr-none" : "bg-white text-slate-700 rounded-tl-none border border-slate-100"
                    )}>
                      <p className="leading-relaxed">{msg.content}</p>
                      <p className={cn("text-[10px] mt-1 text-right", isMe ? "text-emerald-100" : "text-slate-400")}>
                        {format(new Date(msg.createdAt), 'HH:mm')}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Input Area */}
            <div className="p-6 bg-white border-t border-slate-100">
              <form onSubmit={handleSendMessage} className="flex items-center gap-3">
                <input 
                  type="text" 
                  value={newMessage}
                  onChange={(e) => setNewMessage(e.target.value)}
                  placeholder="Écrivez votre message..." 
                  className="flex-1 px-4 py-3 bg-slate-50 border-none rounded-2xl text-sm focus:ring-2 focus:ring-emerald-500 outline-none"
                />
                <button 
                  type="submit"
                  disabled={!newMessage.trim()}
                  className="w-12 h-12 bg-emerald-600 text-white rounded-2xl flex items-center justify-center hover:bg-emerald-700 transition-all shadow-lg shadow-emerald-200 disabled:opacity-50"
                >
                  <Send size={20} />
                </button>
              </form>
            </div>
          </>
        ) : (
          <div className="text-center">
            <div className="w-20 h-20 bg-slate-100 rounded-3xl flex items-center justify-center text-slate-300 mx-auto mb-6">
              <MessageCircle size={40} />
            </div>
            <h3 className="text-xl font-bold text-slate-900">Vos Messages</h3>
            <p className="text-slate-500 max-w-xs mx-auto mt-2">Sélectionnez une discussion pour commencer à échanger avec vos camarades.</p>
          </div>
        )}
      </div>

      {/* New Chat Modal */}
      <AnimatePresence>
        {isNewChatModalOpen && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setIsNewChatModalOpen(false)} className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm" />
            <motion.div initial={{ opacity: 0, scale: 0.9, y: 20 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.9, y: 20 }} className="relative w-full max-w-md bg-white rounded-3xl shadow-2xl overflow-hidden">
              <div className="p-6 border-b border-slate-100 flex items-center justify-between">
                <h3 className="text-xl font-bold text-slate-900">Nouvelle discussion</h3>
                <button onClick={() => setIsNewChatModalOpen(false)} className="p-2 hover:bg-slate-100 rounded-xl transition-colors"><X size={20} /></button>
              </div>
              <div className="p-6 space-y-6">
                <div className="relative">
                  <Search size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input 
                    type="text" 
                    placeholder="Rechercher un utilisateur..." 
                    value={searchQuery}
                    onChange={(e) => searchUsers(e.target.value)}
                    className="w-full pl-10 pr-4 py-3 bg-slate-50 border-none rounded-xl text-sm focus:ring-2 focus:ring-emerald-500 outline-none"
                  />
                </div>
                <div className="space-y-2 max-h-60 overflow-y-auto">
                  {users.map(user => (
                    <button
                      key={user.uid}
                      onClick={() => startNewChat(user)}
                      className="w-full p-3 flex items-center gap-3 hover:bg-slate-50 rounded-xl transition-colors"
                    >
                      <img src={user.photoURL || `https://api.dicebear.com/7.x/avataaars/svg?seed=${user.uid}`} alt="" className="w-10 h-10 rounded-full border border-slate-200" />
                      <div className="text-left">
                        <p className="text-sm font-bold text-slate-900">{user.displayName}</p>
                        <p className="text-xs text-slate-500">{user.major || 'Étudiant'}</p>
                      </div>
                    </button>
                  ))}
                  {searchQuery.length >= 2 && users.length === 0 && (
                    <p className="text-center text-sm text-slate-400 py-4">Aucun utilisateur trouvé.</p>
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
