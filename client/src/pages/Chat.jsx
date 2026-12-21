import { useEffect, useRef, useState } from 'react';
import { io } from 'socket.io-client';
import { ArrowLeft, Send, MessageCircle } from 'lucide-react';
import API from '../api';

const socket = io('http://localhost:5000');

export default function Chat({ user, initialConversation, onClearInitial }) {
  const myId = user.id || user._id;
  const [conversations, setConversations] = useState([]);
  const [activeChat, setActiveChat] = useState(initialConversation || null);
  const [messages, setMessages] = useState([]);
  const [text, setText] = useState('');
  const [loading, setLoading] = useState(true);
  const bottomRef = useRef(null);

  // Sync if opened directly from a Listing's "Chat" button
  useEffect(() => {
    if (initialConversation) {
      setActiveChat(initialConversation);
    }
  }, [initialConversation]);

  // Load inbox conversations
  useEffect(() => {
    const fetchConversations = async () => {
      try {
        const { data } = await API.get('/chat/conversations');
        setConversations(data);
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    };
    fetchConversations();
  }, [activeChat]);

  // Load messages & join Socket.io room when a chat is opened
  useEffect(() => {
    if (!activeChat) return;

    socket.emit('join_room', activeChat._id);

    const fetchMessages = async () => {
      try {
        const { data } = await API.get(`/chat/messages/${activeChat._id}`);
        setMessages(data);
      } catch (err) {
        console.error(err);
      }
    };
    fetchMessages();

    const handleReceive = (newMsg) => {
      if (newMsg.conversationId === activeChat._id) {
        setMessages((prev) => [...prev, newMsg]);
      }
    };

    socket.on('receive_message', handleReceive);
    return () => socket.off('receive_message', handleReceive);
  }, [activeChat]);

  // Auto-scroll to latest message
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleSend = (e) => {
    e.preventDefault();
    if (!text.trim() || !activeChat) return;

    socket.emit('send_message', {
      conversationId: activeChat._id,
      senderId: myId,
      text: text.trim(),
    });
    setText('');
  };

  const getOtherUser = (conv) => {
    return conv.participants?.find((p) => p._id !== myId) || { name: 'Student' };
  };

  // --- VIEW 1: ACTIVE CHAT ROOM ---
  if (activeChat) {
    const other = getOtherUser(activeChat);
    return (
      <div className="flex flex-col h-[calc(100vh-145px)]">
        {/* Chat Room Header */}
        <div className="flex items-center gap-3 pb-3 border-b border-slate-800">
          <button
            onClick={() => {
              setActiveChat(null);
              if (onClearInitial) onClearInitial();
            }}
            className="p-2 rounded-xl bg-slate-900 text-slate-300 hover:text-white"
          >
            <ArrowLeft size={18} />
          </button>
          <div className="min-w-0">
            <h3 className="font-bold text-sm truncate">{other.name}</h3>
{activeChat.listing && (
  <p className="text-[11px] text-slate-400 truncate">
    Re: {activeChat.listing.title}
  </p>
)}

          </div>
        </div>

        {/* Messages Area */}
        <div className="flex-1 overflow-y-auto py-4 space-y-2.5">
          {messages.length === 0 && (
            <p className="text-center text-xs text-slate-500 mt-8">
              Say hi! You can discuss pickup details or share your contact number here.
            </p>
          )}
          {messages.map((msg) => {
            const isMe = (msg.sender?._id || msg.sender) === myId;
            return (
              <div key={msg._id} className={`flex ${isMe ? 'justify-end' : 'justify-start'}`}>
                <div
                  className={`max-w-[78%] px-3.5 py-2 rounded-2xl text-sm ${
                    isMe
                      ? 'bg-indigo-600 text-white rounded-br-sm'
                      : 'bg-slate-800 text-slate-100 rounded-bl-sm'
                  }`}
                >
                  <p>{msg.text}</p>
                </div>
              </div>
            );
          })}
          <div ref={bottomRef} />
        </div>

        {/* Message Input */}
        <form onSubmit={handleSend} className="pt-2 flex gap-2">
          <input
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Type a message..."
            className="flex-1 px-4 py-2.5 rounded-xl bg-slate-900 border border-slate-800 text-sm outline-none focus:border-indigo-500"
          />
          <button
            type="submit"
            className="px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white flex items-center justify-center"
          >
            <Send size={16} />
          </button>
        </form>
      </div>
    );
  }

  // --- VIEW 2: INBOX LIST ---
  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-lg font-bold">Messages</h2>
        <p className="text-xs text-slate-400">Your campus chats</p>
      </div>

      {loading ? (
        <p className="text-center text-slate-400 text-sm py-10">Loading chats...</p>
      ) : conversations.length === 0 ? (
        <div className="text-center py-12 bg-slate-900/50 rounded-2xl border border-slate-800 space-y-2">
          <MessageCircle size={28} className="mx-auto text-slate-600" />
          <p className="text-slate-400 text-sm">No conversations yet.</p>
          <p className="text-xs text-slate-500">Tap "Chat" on any Market or Lost & Found post to start.</p>
        </div>
      ) : (
        <div className="space-y-2">
          {conversations.map((conv) => {
            const other = getOtherUser(conv);
            return (
              <button
                key={conv._id}
                onClick={() => setActiveChat(conv)}
                className="w-full text-left p-3.5 rounded-2xl bg-slate-900 border border-slate-800 hover:border-slate-700 flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <p className="font-bold text-sm truncate">{other.name}</p>
                  {conv.listing && (
                    <p className="text-[11px] text-indigo-400 truncate">Item: {conv.listing.title}</p>
                  )}
                  <p className="text-xs text-slate-400 truncate mt-0.5">
                    {conv.lastMessage || 'Started a conversation'}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
