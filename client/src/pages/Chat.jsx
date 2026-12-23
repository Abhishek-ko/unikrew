import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, Send, MessageCircle, Search, X } from 'lucide-react';
import socket from '../socket';
import API from '../api';
import Avatar from '../components/Avatar';
import { useToast } from '../components/Toast';
import {
  formatClockTime,
  formatDateDivider,
  normalizeId,
  studentMeta,
  timeAgo,
} from '../utils/format';

export default function Chat({ user, initialConversation, onClearInitial, onUnreadChange }) {
  const toast = useToast();
  const myId = normalizeId(user);
  const [conversations, setConversations] = useState([]);
  const [activeChat, setActiveChat] = useState(initialConversation || null);
  const [messages, setMessages] = useState([]);
  const [text, setText] = useState('');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [loadingMsgs, setLoadingMsgs] = useState(false);
  const [isOtherTyping, setIsOtherTyping] = useState(false);

  const bottomRef = useRef(null);
  const typingTimerRef = useRef(null);
  const activeChatIdRef = useRef(null);

  useEffect(() => {
    activeChatIdRef.current = activeChat?._id || null;
  }, [activeChat]);

  const syncTotalUnread = useCallback(
    (list) => {
      const total = list.reduce((sum, c) => sum + (Number(c.unreadCount) || 0), 0);
      onUnreadChange?.(total);
    },
    [onUnreadChange]
  );

  const fetchConversations = useCallback(async () => {
    try {
      const { data } = await API.get('/chat/conversations');
      setConversations(data);
      syncTotalUnread(data);
    } catch {
      toast('Could not load conversations', 'error');
    } finally {
      setLoading(false);
    }
  }, [syncTotalUnread, toast]);

  useEffect(() => {
    fetchConversations();
  }, [fetchConversations]);

  // Open chat passed from a Listing "Chat" button
  useEffect(() => {
    if (initialConversation) {
      setActiveChat(initialConversation);
      setConversations((prev) => {
        const exists = prev.some((c) => c._id === initialConversation._id);
        return exists ? prev : [initialConversation, ...prev];
      });
    }
  }, [initialConversation]);

  // Global inbox listener for live lastMessage & unread updates
  useEffect(() => {
    const handleNotification = ({ conversationId, message }) => {
      setConversations((prev) => {
        const found = prev.some((c) => c._id === conversationId);
        if (!found) {
          fetchConversations();
          return prev;
        }
        const isCurrent = activeChatIdRef.current === conversationId;
        const updated = prev.map((c) =>
          c._id === conversationId
            ? {
                ...c,
                lastMessage: message.text,
                updatedAt: message.createdAt || new Date().toISOString(),
                unreadCount: isCurrent ? 0 : (Number(c.unreadCount) || 0) + 1,
              }
            : c
        );
        updated.sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt));
        syncTotalUnread(updated);
        return updated;
      });
    };

    socket.on('new_notification', handleNotification);
    return () => socket.off('new_notification', handleNotification);
  }, [fetchConversations, syncTotalUnread]);

  // Load messages & join Socket.io room when a chat is opened
  useEffect(() => {
    if (!activeChat?._id) {
      setMessages([]);
      setIsOtherTyping(false);
      return;
    }

    const convId = activeChat._id;
    socket.emit('join_room', convId);

    let cancelled = false;
    setLoadingMsgs(true);
    API.get(`/chat/messages/${convId}`)
      .then(({ data }) => {
        if (cancelled) return;
        setMessages(data);
        setConversations((prev) => {
          const updated = prev.map((c) =>
            c._id === convId ? { ...c, unreadCount: 0 } : c
          );
          syncTotalUnread(updated);
          return updated;
        });
      })
      .catch(() => {
        if (!cancelled) toast('Could not load messages', 'error');
      })
      .finally(() => {
        if (!cancelled) setLoadingMsgs(false);
      });

    const handleReceive = (newMsg) => {
      if (newMsg.conversationId !== convId) return;
      setMessages((prev) => {
        if (prev.some((m) => m._id === newMsg._id)) return prev;
        return [...prev, newMsg];
      });
      setIsOtherTyping(false);

      // Update inbox preview even for our own sent message
      setConversations((prev) => {
        const updated = prev.map((c) =>
          c._id === convId
            ? {
                ...c,
                lastMessage: newMsg.text,
                updatedAt: newMsg.createdAt || new Date().toISOString(),
                unreadCount: 0,
              }
            : c
        );
        updated.sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt));
        return updated;
      });

      if (normalizeId(newMsg.sender) !== myId) {
        API.patch(`/chat/conversations/${convId}/read`).catch(() => {});
      }
    };

    const handleTyping = ({ conversationId, userId }) => {
      if (conversationId === convId && userId !== myId) setIsOtherTyping(true);
    };
    const handleStopTyping = ({ conversationId, userId }) => {
      if (conversationId === convId && userId !== myId) setIsOtherTyping(false);
    };

    socket.on('receive_message', handleReceive);
    socket.on('user_typing', handleTyping);
    socket.on('user_stop_typing', handleStopTyping);

    return () => {
      cancelled = true;
      socket.off('receive_message', handleReceive);
      socket.off('user_typing', handleTyping);
      socket.off('user_stop_typing', handleStopTyping);
    };
  }, [activeChat?._id, myId, syncTotalUnread, toast]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isOtherTyping]);

  const handleInputChange = (e) => {
    setText(e.target.value);
    if (!activeChat?._id) return;
    socket.emit('typing', { conversationId: activeChat._id });
    clearTimeout(typingTimerRef.current);
    typingTimerRef.current = setTimeout(() => {
      socket.emit('stop_typing', { conversationId: activeChat._id });
    }, 1200);
  };

  const handleSend = (e) => {
    e.preventDefault();
    const clean = text.trim();
    if (!clean || !activeChat?._id) return;

    clearTimeout(typingTimerRef.current);
    socket.emit('stop_typing', { conversationId: activeChat._id });
    socket.emit('send_message', { conversationId: activeChat._id, text: clean }, (ack) => {
      if (ack && !ack.ok) {
        toast('Message failed to send', 'error');
      }
    });
    setText('');
  };

  const getOtherUser = (conv) =>
    conv.participants?.find((p) => normalizeId(p) !== myId) || { name: 'Student' };

  const filteredConversations = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return conversations;
    return conversations.filter((conv) => {
      const other = getOtherUser(conv);
      return (
        other.name?.toLowerCase().includes(q) ||
        conv.listing?.title?.toLowerCase().includes(q) ||
        conv.lastMessage?.toLowerCase().includes(q)
      );
    });
  }, [conversations, search]);

  const activeOther = activeChat ? getOtherUser(activeChat) : null;

  return (
    <div className="space-y-4">
      <div className={activeChat ? 'hidden md:block' : 'block'}>
        <h1 className="font-display font-extrabold text-2xl tracking-tight">Messages</h1>
        <p className="text-sm mt-0.5" style={{ color: 'var(--ink-soft)' }}>
          Coordinate pickups, lost items & quick campus chats
        </p>
      </div>

      <div
        className="uk-card overflow-hidden flex md:grid md:grid-cols-[300px_1fr]"
        style={{ height: 'calc(100svh - 210px)', minHeight: '440px', maxHeight: '720px' }}
      >
        {/* Inbox Sidebar */}
        <div
          className={`flex flex-col w-full md:border-r min-h-0 ${
            activeChat ? 'hidden md:flex' : 'flex'
          }`}
          style={{ borderColor: 'var(--border)' }}
        >
          <div className="p-3 border-b" style={{ borderColor: 'var(--border)' }}>
            <div className="relative">
              <Search
                size={14}
                className="absolute left-3 top-1/2 -translate-y-1/2"
                style={{ color: 'var(--ink-faint)' }}
              />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search chats..."
                className="w-full pl-8 pr-7 py-2 text-xs uk-input"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch('')}
                  aria-label="Clear search"
                  className="absolute right-2 top-1/2 -translate-y-1/2"
                  style={{ color: 'var(--ink-faint)' }}
                >
                  <X size={13} />
                </button>
              )}
            </div>
          </div>

          <div className="flex-1 overflow-y-auto uk-scroll p-2 space-y-1">
            {loading ? (
              <div className="space-y-2 p-1">
                {[1, 2, 3].map((n) => (
                  <div key={n} className="flex items-center gap-2.5 p-2">
                    <div className="w-9 h-9 rounded-full uk-skeleton shrink-0" />
                    <div className="flex-1 space-y-1.5">
                      <div className="h-3 w-24 rounded uk-skeleton" />
                      <div className="h-2.5 w-36 rounded uk-skeleton" />
                    </div>
                  </div>
                ))}
              </div>
            ) : filteredConversations.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center p-6 space-y-2">
                <MessageCircle size={26} style={{ color: 'var(--ink-faint)' }} />
                <p className="text-sm font-semibold">No chats yet</p>
                <p className="text-xs" style={{ color: 'var(--ink-faint)' }}>
                  Tap “Chat” on any Market or Lost & Found post to message a student.
                </p>
              </div>
            ) : (
              filteredConversations.map((conv) => {
                const other = getOtherUser(conv);
                const selected = activeChat?._id === conv._id;
                const unread = Number(conv.unreadCount) || 0;

                return (
                  <button
                    key={conv._id}
                    type="button"
                    onClick={() => setActiveChat(conv)}
                    className="w-full text-left p-2.5 rounded-xl flex items-center gap-2.5 transition"
                    style={{
                      background: selected ? 'var(--accent-soft)' : 'transparent',
                    }}
                  >
                    <Avatar user={other} size={38} />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <p className="font-bold text-sm truncate">{other.name}</p>
                        <span
                          className="font-mono-num text-[10px] shrink-0"
                          style={{ color: 'var(--ink-faint)' }}
                        >
                          {timeAgo(conv.updatedAt)}
                        </span>
                      </div>
                      {conv.listing && (
                        <p
                          className="text-[11px] font-semibold truncate"
                          style={{ color: 'var(--accent)' }}
                        >
                          {conv.listing.title}
                        </p>
                      )}
                      <div className="flex items-center justify-between gap-2 mt-0.5">
                        <p
                          className="text-xs truncate"
                          style={{
                            color: unread > 0 ? 'var(--ink)' : 'var(--ink-faint)',
                            fontWeight: unread > 0 ? 600 : 400,
                          }}
                        >
                          {conv.lastMessage || 'Started a conversation'}
                        </p>
                        {unread > 0 && (
                          <span
                            className="font-mono-num min-w-[18px] h-[18px] px-1 rounded-full text-[10px] font-bold text-white flex items-center justify-center shrink-0"
                            style={{ background: 'var(--accent)' }}
                          >
                            {unread > 9 ? '9+' : unread}
                          </span>
                        )}
                      </div>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Active Conversation Pane */}
        <div
          className={`flex flex-col flex-1 min-w-0 min-h-0 ${
            activeChat ? 'flex' : 'hidden md:flex'
          }`}
        >
          {!activeChat ? (
            <div className="flex-1 flex flex-col items-center justify-center text-center p-8 space-y-2">
              <div
                className="w-12 h-12 rounded-full flex items-center justify-center"
                style={{ background: 'var(--surface-muted)', color: 'var(--ink-faint)' }}
              >
                <MessageCircle size={22} />
              </div>
              <p className="font-display font-bold text-base">Pick a conversation</p>
              <p className="text-xs max-w-xs" style={{ color: 'var(--ink-faint)' }}>
                Select a chat from the left to view messages and arrange campus meetups.
              </p>
            </div>
          ) : (
            <>
              {/* Chat Header */}
              <div
                className="px-4 py-3 border-b flex items-center justify-between gap-3 shrink-0"
                style={{ borderColor: 'var(--border)' }}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <button
                    type="button"
                    onClick={() => {
                      setActiveChat(null);
                      onClearInitial?.();
                    }}
                    aria-label="Back to messages"
                    className="md:hidden p-1.5 rounded-lg hover:bg-[var(--surface-muted)]"
                    style={{ color: 'var(--ink-soft)' }}
                  >
                    <ArrowLeft size={18} />
                  </button>
                  <Avatar user={activeOther} size={36} />
                  <div className="min-w-0">
                    <h3 className="font-display font-bold text-sm truncate leading-tight">
                      {activeOther?.name}
                    </h3>
                    <p className="text-[11px] truncate" style={{ color: 'var(--ink-faint)' }}>
                      {isOtherTyping
                        ? 'typing...'
                        : studentMeta(activeOther) || 'Verified student'}
                    </p>
                  </div>
                </div>

                {activeChat.listing && (
                  <div
                    className="hidden sm:flex items-center gap-2 px-2.5 py-1.5 rounded-lg border max-w-[210px]"
                    style={{ background: 'var(--surface-muted)', borderColor: 'var(--border)' }}
                  >
                    {activeChat.listing.image && (
                      <img
                        src={activeChat.listing.image}
                        alt=""
                        className="w-7 h-7 rounded object-cover shrink-0"
                      />
                    )}
                    <div className="min-w-0">
                      <p className="text-[11px] font-bold truncate leading-tight">
                        {activeChat.listing.title}
                      </p>
                      {activeChat.listing.category === 'BUY_SELL' && (
                        <p
                          className="font-mono-num text-[10px]"
                          style={{ color: 'var(--ink-soft)' }}
                        >
                          {Number(activeChat.listing.price) === 0
                            ? 'FREE'
                            : `₹${activeChat.listing.price}`}
                        </p>
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* Mobile listing context bar */}
              {activeChat.listing && (
                <div
                  className="sm:hidden px-4 py-2 border-b flex items-center gap-2 text-xs"
                  style={{ background: 'var(--surface-muted)', borderColor: 'var(--border)' }}
                >
                  <span style={{ color: 'var(--ink-faint)' }}>About:</span>
                  <span className="font-semibold truncate">{activeChat.listing.title}</span>
                  {activeChat.listing.category === 'BUY_SELL' && (
                    <span
                      className="font-mono-num font-bold ml-auto shrink-0"
                      style={{ color: 'var(--accent)' }}
                    >
                      {Number(activeChat.listing.price) === 0
                        ? 'FREE'
                        : `₹${activeChat.listing.price}`}
                    </span>
                  )}
                </div>
              )}

              {/* Messages List */}
              <div
                className="flex-1 overflow-y-auto uk-scroll px-4 py-4 space-y-2"
                style={{ background: 'var(--surface-hover)' }}
              >
                {loadingMsgs ? (
                  <p className="text-center text-xs py-8" style={{ color: 'var(--ink-faint)' }}>
                    Loading messages...
                  </p>
                ) : messages.length === 0 ? (
                  <p
                    className="text-center text-xs py-10 max-w-xs mx-auto leading-relaxed"
                    style={{ color: 'var(--ink-faint)' }}
                  >
                    Say hi! Arrange a safe daytime pickup spot on campus like the library or canteen.
                  </p>
                ) : (
                  messages.map((msg, idx) => {
                    const isMe = normalizeId(msg.sender) === myId;
                    const prev = messages[idx - 1];
                    const showDate =
                      !prev ||
                      new Date(prev.createdAt).toDateString() !==
                        new Date(msg.createdAt).toDateString();

                    return (
                      <div key={msg._id} className="space-y-2">
                        {showDate && (
                          <div className="flex justify-center py-1">
                            <span
                              className="text-[10px] font-semibold px-2.5 py-0.5 rounded-full border"
                              style={{
                                background: 'var(--surface)',
                                borderColor: 'var(--border)',
                                color: 'var(--ink-faint)',
                              }}
                            >
                              {formatDateDivider(msg.createdAt)}
                            </span>
                          </div>
                        )}
                        <div className={`flex ${isMe ? 'justify-end' : 'justify-start'}`}>
                          <div
                            className={`max-w-[78%] px-3.5 py-2 rounded-2xl text-sm break-words ${
                              isMe ? 'rounded-br-sm' : 'rounded-bl-sm border'
                            }`}
                            style={
                              isMe
                                ? { background: 'var(--btn-dark)', color: 'var(--btn-dark-text)' }
                                : {
                                    background: 'var(--surface)',
                                    color: 'var(--ink)',
                                    borderColor: 'var(--border)',
                                  }
                            }
                          >
                            <p className="leading-relaxed whitespace-pre-wrap">{msg.text}</p>
                            <p
                              className="font-mono-num text-[9px] mt-1 text-right opacity-65"
                            >
                              {formatClockTime(msg.createdAt)}
                            </p>
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}

                {isOtherTyping && (
                  <div className="flex justify-start">
                    <div
                      className="px-3.5 py-2 rounded-2xl rounded-bl-sm border text-xs italic"
                      style={{
                        background: 'var(--surface)',
                        borderColor: 'var(--border)',
                        color: 'var(--ink-faint)',
                      }}
                    >
                      {activeOther?.name?.split(' ')[0]} is typing…
                    </div>
                  </div>
                )}

                <div ref={bottomRef} />
              </div>

              {/* Input Bar */}
              <form
                onSubmit={handleSend}
                className="p-3 border-t flex items-center gap-2 shrink-0"
                style={{ background: 'var(--surface)', borderColor: 'var(--border)' }}
              >
                <input
                  value={text}
                  onChange={handleInputChange}
                  placeholder="Write a message..."
                  maxLength={2000}
                  className="flex-1 px-3.5 py-2.5 text-sm uk-input"
                />
                <button
                  type="submit"
                  disabled={!text.trim()}
                  aria-label="Send message"
                  className="px-4 py-2.5 uk-btn-accent flex items-center justify-center"
                >
                  <Send size={16} />
                </button>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
