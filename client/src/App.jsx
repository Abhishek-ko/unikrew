import { useState, useEffect } from 'react';
import socket from './socket';
import { Flame, ShoppingBag, SearchCheck, BookOpen, MessageCircle, User } from 'lucide-react';
import API from './api';
import Auth from './pages/Auth';
import Listings from './pages/Listings';
import Chat from './pages/Chat';
import Study from './pages/Study';
import Feed from './pages/Feed';
import Profile from './pages/Profile';



export default function App() {
  const [user, setUser] = useState(() => {
    const saved = localStorage.getItem('unikrew_user');
    return saved ? JSON.parse(saved) : null;
  });
  const [activeTab, setActiveTab] = useState('market');
  const [selectedChat, setSelectedChat] = useState(null);
  const [hasUnread, setHasUnread] = useState(false);

  useEffect(() => {
    if (!user) return;
    const myId = user.id || user._id;
    socket.emit('join_user', myId);

    const handleNotification = () => {
      if (activeTab !== 'chat') {
        setHasUnread(true);
      }
    };

    socket.on('new_notification', handleNotification);
    return () => socket.off('new_notification', handleNotification);
  }, [user, activeTab]);

  const handleLogout = () => {
    localStorage.removeItem('unikrew_token');
    localStorage.removeItem('unikrew_user');
    setUser(null);
  };

  const handleStartChat = async (recipientId, listingId) => {
    try {
      const { data } = await API.post('/chat/start', { recipientId, listingId });
      setSelectedChat(data);
      setActiveTab('chat');
    } catch (err) {
      alert(err.response?.data?.message || 'Could not start chat');
    }
  };

  if (!user) return <Auth onAuthSuccess={setUser} />;

  const tabs = [
    { id: 'feed', label: 'Feed', icon: Flame },
    { id: 'market', label: 'Market', icon: ShoppingBag },
    { id: 'lostfound', label: 'Lost & Found', icon: SearchCheck },
    { id: 'study', label: 'Study', icon: BookOpen },
  ];

  return (
    <div className="min-h-screen bg-slate-950 text-white max-w-md mx-auto flex flex-col border-x border-slate-900">
      {/* Top Header */}
      <header className="sticky top-0 z-10 bg-slate-950/90 backdrop-blur border-b border-slate-800 px-4 py-3 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-indigo-600 flex items-center justify-center font-black text-sm">
            UK
          </div>
          <span className="font-bold text-lg tracking-tight">UniKrew</span>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={() => {
              setHasUnread(false);
              setSelectedChat(null);
              setActiveTab('chat');
            }}
            className={`relative p-2 rounded-full transition ${
              activeTab === 'chat'
                ? 'bg-indigo-600 text-white'
                : 'bg-slate-900 text-slate-300 hover:text-white'
            }`}
          >
            <MessageCircle size={18} />
            {hasUnread && (
              <span className="absolute top-1 right-1 w-2.5 h-2.5 bg-red-500 rounded-full ring-2 ring-slate-950" />
            )}
          </button>
                    <button
            onClick={() => setActiveTab('profile')}
            title="Profile"
            className={`p-2 rounded-full transition ${
              activeTab === 'profile'
                ? 'bg-indigo-600 text-white'
                : 'bg-slate-900 text-slate-300 hover:text-white'
            }`}
          >
            <User size={18} />
          </button>

        </div>
      </header>

      {/* Main Content Area */}
      <main className="flex-1 p-4 pb-24">
        {activeTab === 'market' && (
          <Listings category="BUY_SELL" user={user} onStartChat={handleStartChat} />
        )}
        {activeTab === 'lostfound' && (
          <Listings category="LOST_FOUND" user={user} onStartChat={handleStartChat} />
        )}
        {activeTab === 'chat' && (
          <Chat
            user={user}
            initialConversation={selectedChat}
            onClearInitial={() => setSelectedChat(null)}
          />
        )}
                {activeTab === 'feed' && <Feed user={user} />}


                {activeTab === 'study' && <Study />}
        
                        {activeTab === 'profile' && <Profile onLogout={handleLogout} />}

      </main>

      {/* Sticky 4-Tab Bottom Navigation */}
      <nav className="fixed bottom-0 left-1/2 -translate-x-1/2 w-full max-w-md bg-slate-950/95 backdrop-blur border-t border-slate-800 px-2 py-2 flex justify-around">
        {tabs.map(({ id, label, icon: Icon }) => {
          const active = activeTab === id;
          return (
            <button
              key={id}
              onClick={() => setActiveTab(id)}
              className={`flex flex-col items-center gap-1 px-3 py-1 rounded-xl transition ${
                active ? 'text-indigo-400' : 'text-slate-500 hover:text-slate-300'
              }`}
            >
              <Icon size={20} />
              <span className="text-[11px] font-medium">{label}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}
