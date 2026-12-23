import { useCallback, useEffect, useState } from 'react';
import {
  Flame,
  ShoppingBag,
  SearchCheck,
  BookOpen,
  MessageCircle,
  Sun,
  Moon,
  ShieldCheck,
  LogOut,
} from 'lucide-react';
import socket, { connectSocket, disconnectSocket } from './socket';
import API from './api';
import Avatar from './components/Avatar';
import { useToast } from './components/Toast';
import Auth from './pages/Auth';
import Listings from './pages/Listings';
import Chat from './pages/Chat';
import Study from './pages/Study';
import Feed from './pages/Feed';
import Profile from './pages/Profile';
import { normalizeId, studentMeta } from './utils/format';

const VALID_TABS = ['feed', 'market', 'lost-found', 'study', 'chat', 'profile'];

function readTabFromHash() {
  const raw = window.location.hash.replace(/^#/, '').split('?')[0];
  return VALID_TABS.includes(raw) ? raw : 'feed';
}

function readSavedUser() {
  try {
    const saved = localStorage.getItem('unikrew_user');
    return saved ? JSON.parse(saved) : null;
  } catch {
    localStorage.removeItem('unikrew_user');
    return null;
  }
}

export default function App() {
  const toast = useToast();
  const [user, setUser] = useState(readSavedUser);
  const [activeTab, setActiveTabState] = useState(readTabFromHash);
  const [selectedChat, setSelectedChat] = useState(null);
  const [unreadCount, setUnreadCount] = useState(0);
  const [theme, setTheme] = useState(() =>
    document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light'
  );

  const setActiveTab = useCallback((tab) => {
    setActiveTabState(tab);
    if (window.location.hash.replace(/^#/, '').split('?')[0] !== tab) {
      window.location.hash = tab;
    }
  }, []);

  // Keep state in sync with browser Back/Forward
  useEffect(() => {
    const onHash = () => setActiveTabState(readTabFromHash());
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  // Scroll to top when switching primary tabs
  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [activeTab]);

  // Sync user updates (avatar, profile edits, bookmarks) to localStorage
  const updateUser = useCallback((nextUser) => {
    setUser(nextUser);
    if (nextUser) {
      localStorage.setItem('unikrew_user', JSON.stringify(nextUser));
    } else {
      localStorage.removeItem('unikrew_user');
    }
  }, []);

  const handleLogout = useCallback(() => {
    disconnectSocket();
    localStorage.removeItem('unikrew_token');
    localStorage.removeItem('unikrew_user');
    setUser(null);
    setSelectedChat(null);
    setUnreadCount(0);
  }, []);

  // Handle expired JWT globally
  useEffect(() => {
    const onUnauthorized = () => {
      handleLogout();
      toast('Session expired. Please log in again.', 'error');
    };
    window.addEventListener('unikrew:unauthorized', onUnauthorized);
    return () => window.removeEventListener('unikrew:unauthorized', onUnauthorized);
  }, [handleLogout, toast]);

  const userId = normalizeId(user);

  useEffect(() => {
    if (!userId) return;
    connectSocket();

    API.get('/chat/conversations')
      .then(({ data }) => {
        const total = data.reduce((sum, c) => sum + (Number(c.unreadCount) || 0), 0);
        setUnreadCount(total);
      })
      .catch(() => {});

    // Refresh user metadata (e.g. saved posts/materials) once per login session
    API.get('/auth/me')
      .then(({ data }) => {
        if (data?.id) updateUser(data);
      })
      .catch(() => {});

    const handleNotification = () => {
      if (readTabFromHash() !== 'chat') {
        setUnreadCount((c) => c + 1);
      }
    };

    socket.on('new_notification', handleNotification);
    return () => {
      socket.off('new_notification', handleNotification);
    };
  }, [userId, updateUser]);

  const toggleTheme = () => {
    const next = theme === 'dark' ? 'light' : 'dark';
    setTheme(next);
    document.documentElement.dataset.theme = next === 'dark' ? 'dark' : '';
    if (next === 'light') delete document.documentElement.dataset.theme;
    try {
      localStorage.setItem('unikrew_theme', next);
    } catch {
      // ignore
    }
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', next === 'dark' ? '#131311' : '#F6F4EF');
  };

  const handleStartChat = async (recipientId, listingId) => {
    try {
      const { data } = await API.post('/chat/start', { recipientId, listingId });
      setSelectedChat(data);
      setActiveTab('chat');
    } catch (err) {
      toast(err.response?.data?.message || 'Could not start chat', 'error');
    }
  };

  if (!user) {
    return (
      <Auth
        theme={theme}
        onToggleTheme={toggleTheme}
        onAuthSuccess={(nextUser) => {
          updateUser(nextUser);
          setActiveTab('feed');
          toast(`Welcome back, ${nextUser.name.split(' ')[0]}`, 'success');
        }}
      />
    );
  }

  const navItems = [
    { id: 'feed', label: 'Feed', fullLabel: 'Campus Feed', icon: Flame },
    { id: 'market', label: 'Market', fullLabel: 'Marketplace', icon: ShoppingBag },
    { id: 'lost-found', label: 'Lost & Found', fullLabel: 'Lost & Found', icon: SearchCheck },
    { id: 'study', label: 'Study', fullLabel: 'Study Vault', icon: BookOpen },
  ];

  const isWideTab = ['market', 'lost-found', 'study', 'chat'].includes(activeTab);

  return (
    <div className="min-h-screen flex flex-col lg:flex-row">
      {/* Desktop Left Navigation Rail */}
      <aside
        className="hidden lg:flex flex-col w-60 xl:w-64 shrink-0 sticky top-0 h-screen border-r px-4 py-5 justify-between"
        style={{ background: 'var(--surface)', borderColor: 'var(--border)' }}
      >
        <div className="space-y-6">
          {/* Brand Stamp */}
          <button
            type="button"
            onClick={() => setActiveTab('feed')}
            className="flex items-center gap-2.5 px-2 text-left group"
          >
            <span
              className="w-9 h-9 rounded-lg flex items-center justify-center font-display font-extrabold text-sm text-white -rotate-3 group-hover:rotate-0 transition-transform"
              style={{ background: 'var(--accent)' }}
            >
              UK
            </span>
            <div>
              <span className="font-display font-extrabold text-lg tracking-tight block leading-none">
                UniKrew
              </span>
              <span
                className="text-[11px] font-medium block mt-0.5"
                style={{ color: 'var(--ink-faint)' }}
              >
                campus bulletin
              </span>
            </div>
          </button>

          {/* Primary Links */}
          <nav aria-label="Main navigation" className="space-y-1">
            {navItems.map(({ id, fullLabel, icon: Icon }) => {
              const active = activeTab === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setActiveTab(id)}
                  className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-semibold transition"
                  style={{
                    background: active ? 'var(--accent-soft)' : 'transparent',
                    color: active ? 'var(--accent)' : 'var(--ink-soft)',
                  }}
                >
                  <Icon size={18} strokeWidth={active ? 2.4 : 1.9} />
                  <span>{fullLabel}</span>
                </button>
              );
            })}

            <div className="my-3 border-t" style={{ borderColor: 'var(--border)' }} />

            <button
              type="button"
              onClick={() => {
                setSelectedChat(null);
                setActiveTab('chat');
              }}
              className="w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-xl text-sm font-semibold transition"
              style={{
                background: activeTab === 'chat' ? 'var(--accent-soft)' : 'transparent',
                color: activeTab === 'chat' ? 'var(--accent)' : 'var(--ink-soft)',
              }}
            >
              <span className="flex items-center gap-3">
                <MessageCircle size={18} strokeWidth={activeTab === 'chat' ? 2.4 : 1.9} />
                <span>Messages</span>
              </span>
              {unreadCount > 0 && (
                <span
                  className="font-mono-num text-[11px] font-semibold px-1.5 py-0.5 rounded-full text-white min-w-[20px] text-center"
                  style={{ background: 'var(--accent)' }}
                >
                  {unreadCount > 9 ? '9+' : unreadCount}
                </span>
              )}
            </button>
          </nav>
        </div>

        {/* Bottom Controls + Student Chip */}
        <div className="space-y-2.5">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={toggleTheme}
              className="flex-1 flex items-center justify-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold border transition hover:bg-[var(--surface-muted)]"
              style={{ borderColor: 'var(--border)', color: 'var(--ink-soft)' }}
              aria-label="Toggle color theme"
            >
              {theme === 'dark' ? <Sun size={14} /> : <Moon size={14} />}
              {theme === 'dark' ? 'Light mode' : 'Dark mode'}
            </button>
            <button
              type="button"
              onClick={handleLogout}
              title="Log out"
              aria-label="Log out"
              className="p-2 rounded-xl border transition hover:bg-[var(--rose-bg)] hover:text-[var(--rose-ink)]"
              style={{ borderColor: 'var(--border)', color: 'var(--ink-soft)' }}
            >
              <LogOut size={15} />
            </button>
          </div>

          <button
            type="button"
            onClick={() => setActiveTab('profile')}
            className="w-full flex items-center gap-2.5 p-2 rounded-xl border text-left transition hover:bg-[var(--surface-muted)]"
            style={{
              borderColor: activeTab === 'profile' ? 'var(--ink)' : 'var(--border)',
              background: activeTab === 'profile' ? 'var(--surface-muted)' : 'transparent',
            }}
          >
            <Avatar user={user} size={34} />
            <div className="min-w-0 flex-1">
              <p className="text-xs font-bold truncate leading-tight">{user.name}</p>
              <p className="text-[11px] truncate" style={{ color: 'var(--ink-faint)' }}>
                {studentMeta(user) || 'Student profile'}
              </p>
            </div>
          </button>
        </div>
      </aside>

      {/* Mobile Top Header */}
      <header
        className="lg:hidden sticky top-0 z-20 border-b px-4 py-2.5 flex items-center justify-between"
        style={{
          background: 'color-mix(in srgb, var(--surface) 92%, transparent)',
          backdropFilter: 'blur(10px)',
          borderColor: 'var(--border)',
        }}
      >
        <button
          type="button"
          onClick={() => setActiveTab('feed')}
          className="flex items-center gap-2"
        >
          <span
            className="w-8 h-8 rounded-lg flex items-center justify-center font-display font-extrabold text-xs text-white -rotate-3"
            style={{ background: 'var(--accent)' }}
          >
            UK
          </span>
          <span className="font-display font-extrabold text-lg tracking-tight">UniKrew</span>
        </button>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={toggleTheme}
            aria-label="Toggle color theme"
            className="p-2 rounded-full transition hover:bg-[var(--surface-muted)]"
            style={{ color: 'var(--ink-soft)' }}
          >
            {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
          </button>

          <button
            type="button"
            onClick={() => {
              setSelectedChat(null);
              setActiveTab('chat');
            }}
            aria-label="Messages"
            className="relative p-2 rounded-full transition"
            style={{
              background: activeTab === 'chat' ? 'var(--accent-soft)' : 'transparent',
              color: activeTab === 'chat' ? 'var(--accent)' : 'var(--ink-soft)',
            }}
          >
            <MessageCircle size={19} />
            {unreadCount > 0 && (
              <span
                className="font-mono-num absolute top-0.5 right-0.5 min-w-[16px] h-4 px-1 rounded-full text-[10px] font-bold text-white flex items-center justify-center"
                style={{ background: 'var(--accent)' }}
              >
                {unreadCount > 9 ? '9+' : unreadCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('profile')}
            aria-label="Profile"
            className={`rounded-full transition p-0.5 ${
              activeTab === 'profile' ? 'ring-2 ring-[var(--accent)]' : ''
            }`}
          >
            <Avatar user={user} size={29} />
          </button>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="flex-1 min-w-0 px-4 sm:px-6 lg:px-8 py-5 pb-24 lg:pb-8 flex justify-center">
        <div className={`w-full ${isWideTab ? 'max-w-4xl' : 'max-w-2xl'}`}>
          {activeTab === 'feed' && (
            <Feed user={user} onUpdateUser={updateUser} />
          )}
          {activeTab === 'market' && (
            <Listings key="market" category="BUY_SELL" user={user} onStartChat={handleStartChat} />
          )}
          {activeTab === 'lost-found' && (
            <Listings key="lost-found" category="LOST_FOUND" user={user} onStartChat={handleStartChat} />
          )}
          {activeTab === 'study' && (
            <Study user={user} onUpdateUser={updateUser} />
          )}
          {activeTab === 'chat' && (
            <Chat
              user={user}
              initialConversation={selectedChat}
              onClearInitial={() => setSelectedChat(null)}
              onUnreadChange={setUnreadCount}
            />
          )}
          {activeTab === 'profile' && (
            <Profile
              user={user}
              onUpdateUser={updateUser}
              onLogout={handleLogout}
              theme={theme}
              onToggleTheme={toggleTheme}
              onNavigateTab={setActiveTab}
            />
          )}
        </div>

        {/* Subtle Right Campus Column on XL Desktop (Feed only for breathing room) */}
        {activeTab === 'feed' && (
          <aside className="hidden xl:block w-72 shrink-0 ml-8 space-y-4">
            <div className="sticky top-6 space-y-4">
              <div className="uk-card p-4 space-y-3">
                <h3 className="font-display font-bold text-sm">Quick jump</h3>
                <div className="space-y-1.5">
                  <button
                    type="button"
                    onClick={() => setActiveTab('market')}
                    className="w-full text-left px-3 py-2 rounded-lg text-xs font-semibold flex items-center justify-between transition hover:bg-[var(--surface-muted)]"
                  >
                    <span>Buy or sell hostel gear</span>
                    <span style={{ color: 'var(--ink-faint)' }}>→</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab('lost-found')}
                    className="w-full text-left px-3 py-2 rounded-lg text-xs font-semibold flex items-center justify-between transition hover:bg-[var(--surface-muted)]"
                  >
                    <span>Report a lost item</span>
                    <span style={{ color: 'var(--ink-faint)' }}>→</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab('study')}
                    className="w-full text-left px-3 py-2 rounded-lg text-xs font-semibold flex items-center justify-between transition hover:bg-[var(--surface-muted)]"
                  >
                    <span>Browse PYQs & notes</span>
                    <span style={{ color: 'var(--ink-faint)' }}>→</span>
                  </button>
                </div>
              </div>

              <div
                className="rounded-2xl border p-4 space-y-2"
                style={{ background: 'var(--surface-muted)', borderColor: 'var(--border)' }}
              >
                <div className="flex items-center gap-2 text-xs font-bold">
                  <ShieldCheck size={15} style={{ color: 'var(--sage-ink)' }} />
                  <span>Students only</span>
                </div>
                <p className="text-xs leading-relaxed" style={{ color: 'var(--ink-soft)' }}>
                  Your phone number and college email stay private on your profile. Only your name, photo, course, and year show on posts.
                </p>
              </div>
            </div>
          </aside>
        )}
      </main>

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="Mobile navigation"
        className="lg:hidden fixed bottom-0 inset-x-0 z-20 border-t px-2 pt-1.5 pb-[max(0.5rem,env(safe-area-inset-bottom))] flex justify-around"
        style={{
          background: 'color-mix(in srgb, var(--surface) 96%, transparent)',
          backdropFilter: 'blur(10px)',
          borderColor: 'var(--border)',
        }}
      >
        {navItems.map(({ id, label, icon: Icon }) => {
          const active = activeTab === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => setActiveTab(id)}
              className="flex flex-col items-center gap-0.5 px-3 py-1 rounded-xl min-w-[68px] transition"
              style={{ color: active ? 'var(--accent)' : 'var(--ink-faint)' }}
            >
              <span
                className="px-3 py-1 rounded-full transition"
                style={{ background: active ? 'var(--accent-soft)' : 'transparent' }}
              >
                <Icon size={19} strokeWidth={active ? 2.4 : 1.9} />
              </span>
              <span className="text-[11px] font-semibold leading-tight">{label}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}
