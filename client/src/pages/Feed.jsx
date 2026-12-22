import { useEffect, useState } from 'react';
import { Plus, Heart, MessageSquare, Share2, Send, X, Film, Check } from 'lucide-react';
import API from '../api';
import ImageCarousel from '../components/ImageCarousel';

function Avatar({ user, size = 'w-8 h-8 text-xs' }) {
  if (user?.avatar) {
    return (
      <img
        src={user.avatar}
        alt={user.name || 'Student'}
        className={`${size} rounded-full object-cover shrink-0 bg-slate-800`}
      />
    );
  }
  return (
    <div
      className={`${size} rounded-full bg-indigo-600/30 text-indigo-300 flex items-center justify-center font-bold uppercase shrink-0`}
    >
      {user?.name?.charAt(0) || 'U'}
    </div>
  );
}

export default function Feed({ user }) {
  const myId = user.id || user._id;
  const [posts, setPosts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [caption, setCaption] = useState('');
  const [media, setMedia] = useState([]);

  const [openComments, setOpenComments] = useState({});
  const [commentText, setCommentText] = useState({});
  const [replyingTo, setReplyingTo] = useState(null);
  const [replyText, setReplyText] = useState('');
  const [copiedId, setCopiedId] = useState(null);

  const fetchPosts = async () => {
    setLoading(true);
    try {
      const { data } = await API.get('/feed');
      setPosts(data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPosts();
  }, []);

  const handleCreatePost = async (e) => {
    e.preventDefault();
    if (!caption.trim() && media.length === 0) {
      return alert('Add a caption or select a photo/video');
    }
    setSubmitting(true);
    try {
      const fd = new FormData();
      fd.append('caption', caption);
      media.forEach((file) => fd.append('media', file));

      const { data } = await API.post('/feed', fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setPosts([data, ...posts]);
      setShowModal(false);
      setCaption('');
      setMedia([]);
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to publish post');
    } finally {
      setSubmitting(false);
    }
  };

  const handleLike = async (postId) => {
    try {
      const { data } = await API.patch(`/feed/${postId}/like`);
      setPosts((prev) =>
        prev.map((p) => (p._id === postId ? { ...p, likes: data.likes } : p))
      );
    } catch (err) {
      console.error(err);
    }
  };

  const handleShare = async (post) => {
    const shareText = `${post.author?.name || 'UniKrew'} on UniKrew: "${post.caption || 'Check out this campus post!'}"`;
    const shareUrl = window.location.href;

    if (navigator.share) {
      try {
        await navigator.share({ title: 'UniKrew', text: shareText, url: shareUrl });
        return;
      } catch {
        // User cancelled native share sheet
      }
    }

    try {
      await navigator.clipboard.writeText(`${shareText} — ${shareUrl}`);
      setCopiedId(post._id);
      setTimeout(() => setCopiedId(null), 2000);
    } catch {
      alert('Link copied!');
    }
  };

  const handleAddComment = async (e, postId) => {
    e.preventDefault();
    const text = commentText[postId]?.trim();
    if (!text) return;

    try {
      const { data } = await API.post(`/feed/${postId}/comment`, { text });
      setPosts((prev) =>
        prev.map((p) => (p._id === postId ? { ...p, comments: data.comments } : p))
      );
      setCommentText((prev) => ({ ...prev, [postId]: '' }));
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to add comment');
    }
  };

  const handleLikeComment = async (postId, commentId) => {
    try {
      const { data } = await API.patch(`/feed/${postId}/comment/${commentId}/like`);
      setPosts((prev) =>
        prev.map((p) => (p._id === postId ? { ...p, comments: data.comments } : p))
      );
    } catch (err) {
      console.error(err);
    }
  };

  const handleAddReply = async (e, postId, commentId) => {
    e.preventDefault();
    if (!replyText.trim()) return;

    try {
      const { data } = await API.post(`/feed/${postId}/comment/${commentId}/reply`, {
        text: replyText.trim(),
      });
      setPosts((prev) =>
        prev.map((p) => (p._id === postId ? { ...p, comments: data.comments } : p))
      );
      setReplyText('');
      setReplyingTo(null);
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to reply');
    }
  };

  return (
    <div className="space-y-4">
      {/* Header + Post Button */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-bold">Campus Feed</h2>
          <p className="text-xs text-slate-400">Memes, campus moments & short reels</p>
        </div>
        <button
          onClick={() => setShowModal(true)}
          className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-sm font-semibold"
        >
          <Plus size={16} /> Post
        </button>
      </div>

      {/* Posts List */}
      {loading ? (
        <p className="text-center text-slate-400 text-sm py-10">Loading feed...</p>
      ) : posts.length === 0 ? (
        <div className="text-center py-12 bg-slate-900/50 rounded-2xl border border-slate-800">
          <p className="text-slate-400 text-sm">No posts yet.</p>
          <button
            onClick={() => setShowModal(true)}
            className="mt-2 text-indigo-400 text-sm font-semibold"
          >
            Drop the first meme →
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {posts.map((post) => {
            const liked = post.likes?.some((id) => id === myId || id._id === myId);
            const showComments = !!openComments[post._id];

            return (
              <div
                key={post._id}
                className="rounded-2xl bg-slate-900 border border-slate-800 overflow-hidden"
              >
                {/* Author Header */}
                <div className="px-4 py-3 flex items-center gap-2.5">
                  <Avatar user={post.author} size="w-8 h-8 text-xs" />
                  <div className="min-w-0">
                    <p className="font-semibold text-sm leading-tight truncate">
                      {post.author?.name}
                    </p>
                  </div>
                </div>

                {/* Caption */}
                {post.caption && (
                  <p className="px-4 pb-3 text-sm text-slate-200 whitespace-pre-line">
                    {post.caption}
                  </p>
                )}

                {/* Media (Image Carousel or Short Video) */}
                {post.mediaType === 'IMAGE' && (post.mediaUrls?.length > 0 || post.mediaUrl) && (
                  <ImageCarousel
                    images={post.mediaUrls?.length ? post.mediaUrls : [post.mediaUrl]}
                    heightClass="max-h-96"
                  />
                )}
                {post.mediaType === 'VIDEO' && post.mediaUrl && (
                  <video
                    src={post.mediaUrl}
                    controls
                    playsInline
                    className="w-full max-h-96 bg-black"
                  />
                )}

                {/* Like, Comment & Share Actions */}
                <div className="px-4 py-2.5 border-t border-slate-800 flex items-center justify-between">
                  <div className="flex items-center gap-5">
                    <button
                      onClick={() => handleLike(post._id)}
                      className={`flex items-center gap-1.5 text-xs font-semibold transition ${
                        liked ? 'text-rose-500' : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      <Heart size={18} fill={liked ? 'currentColor' : 'none'} />
                      <span>{post.likes?.length || 0}</span>
                    </button>

                    <button
                      onClick={() =>
                        setOpenComments((prev) => ({ ...prev, [post._id]: !prev[post._id] }))
                      }
                      className="flex items-center gap-1.5 text-xs font-semibold text-slate-400 hover:text-white"
                    >
                      <MessageSquare size={17} />
                      <span>{post.comments?.length || 0}</span>
                    </button>
                  </div>

                  <button
                    onClick={() => handleShare(post)}
                    className="flex items-center gap-1.5 text-xs font-semibold text-slate-400 hover:text-indigo-400 transition"
                  >
                    {copiedId === post._id ? (
                      <>
                        <Check size={16} className="text-emerald-400" />
                        <span className="text-emerald-400">Copied</span>
                      </>
                    ) : (
                      <>
                        <Share2 size={16} />
                        <span>Share</span>
                      </>
                    )}
                  </button>
                </div>

                {/* Comments Drawer */}
                {showComments && (
                  <div className="px-4 pb-3 pt-2.5 border-t border-slate-800/70 bg-slate-950/40 space-y-3">
                    {post.comments?.length > 0 ? (
                      <div className="space-y-3 max-h-60 overflow-y-auto pr-1">
                        {post.comments.map((c) => {
                          const cLiked = c.likes?.some((id) => id === myId || id._id === myId);
                          return (
                            <div key={c._id} className="space-y-1.5">
                              {/* Comment Row */}
                              <div className="flex items-start justify-between gap-2 text-xs">
                                <div className="flex items-start gap-2 min-w-0">
                                  <Avatar user={c.user} size="w-6 h-6 text-[10px]" />
                                  <div className="min-w-0">
                                    <span className="font-semibold text-slate-200 mr-1.5">
                                      {c.user?.name || 'Student'}
                                    </span>
                                    <span className="text-slate-300 break-words">{c.text}</span>
                                    <div className="flex items-center gap-3 mt-1 text-[11px] text-slate-500">
                                      <button
                                        onClick={() => {
                                          setReplyingTo(replyingTo === c._id ? null : c._id);
                                          setReplyText('');
                                        }}
                                        className="hover:text-indigo-400 font-medium"
                                      >
                                        Reply
                                      </button>
                                      {c.likes?.length > 0 && (
                                        <span>
                                          {c.likes.length} {c.likes.length === 1 ? 'like' : 'likes'}
                                        </span>
                                      )}
                                    </div>
                                  </div>
                                </div>

                                <button
                                  onClick={() => handleLikeComment(post._id, c._id)}
                                  className={`p-1 shrink-0 transition ${
                                    cLiked ? 'text-rose-500' : 'text-slate-500 hover:text-slate-300'
                                  }`}
                                >
                                  <Heart size={13} fill={cLiked ? 'currentColor' : 'none'} />
                                </button>
                              </div>

                              {/* Replies List */}
                              {c.replies?.length > 0 && (
                                <div className="pl-4 ml-3 border-l border-slate-800 space-y-1.5">
                                  {c.replies.map((r, idx) => (
                                    <div key={r._id || idx} className="flex items-start gap-1.5 text-[11px]">
                                      <Avatar user={r.user} size="w-5 h-5 text-[9px]" />
                                      <div className="min-w-0 pt-0.5">
                                        <span className="font-semibold text-slate-200 mr-1.5">
                                          {r.user?.name || 'Student'}
                                        </span>
                                        <span className="text-slate-300 break-words">{r.text}</span>
                                      </div>
                                    </div>
                                  ))}
                                </div>
                              )}

                              {/* Inline Reply Input */}
                              {replyingTo === c._id && (
                                <form
                                  onSubmit={(e) => handleAddReply(e, post._id, c._id)}
                                  className="pl-4 ml-3 flex gap-1.5 pt-1"
                                >
                                  <input
                                    value={replyText}
                                    onChange={(e) => setReplyText(e.target.value)}
                                    placeholder={`Reply to ${c.user?.name || 'comment'}...`}
                                    autoFocus
                                    className="flex-1 px-2.5 py-1 rounded-lg bg-slate-900 border border-slate-800 text-[11px] outline-none focus:border-indigo-500"
                                  />
                                  <button
                                    type="submit"
                                    className="px-2.5 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white"
                                  >
                                    <Send size={11} />
                                  </button>
                                </form>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    ) : (
                      <p className="text-[11px] text-slate-500">No comments yet.</p>
                    )}

                    {/* Main Comment Input */}
                    <form
                      onSubmit={(e) => handleAddComment(e, post._id)}
                      className="flex gap-2 pt-1"
                    >
                      <input
                        value={commentText[post._id] || ''}
                        onChange={(e) =>
                          setCommentText((prev) => ({ ...prev, [post._id]: e.target.value }))
                        }
                        placeholder="Add a comment..."
                        className="flex-1 px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-800 text-xs outline-none focus:border-indigo-500"
                      />
                      <button
                        type="submit"
                        className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white"
                      >
                        <Send size={13} />
                      </button>
                    </form>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Create Post Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-end sm:items-center justify-center p-4">
          <div className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-base">Create Campus Post</h3>
              <button
                onClick={() => setShowModal(false)}
                className="text-slate-400 hover:text-white"
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleCreatePost} className="space-y-3">
              <textarea
                rows={3}
                placeholder="What's happening on campus? Drop a meme caption..."
                value={caption}
                onChange={(e) => setCaption(e.target.value)}
                className="w-full p-3 rounded-xl bg-slate-950 border border-slate-800 text-sm outline-none focus:border-indigo-500"
              />

              <label className="flex items-center gap-2 p-3 rounded-xl bg-slate-950 border border-dashed border-slate-700 text-xs text-slate-400 cursor-pointer">
                <Film size={16} />
                <span className="truncate">
                  {media.length > 0
                    ? `${media.length} file(s) selected`
                    : 'Upload Photos (up to 10) or Short Video'}
                </span>
                <input
                  type="file"
                  accept="image/*,video/*"
                  multiple
                  className="hidden"
                  onChange={(e) => setMedia(Array.from(e.target.files).slice(0, 10))}
                />
              </label>

              <button
                disabled={submitting}
                className="w-full py-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 font-semibold text-sm"
              >
                {submitting ? 'Uploading...' : 'Post to Feed'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
