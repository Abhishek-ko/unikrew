import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Plus,
  Heart,
  MessageSquare,
  Share2,
  Bookmark,
  Send,
  X,
  Image as ImageIcon,
  Film,
  Trash2,
  Check,
  Flame,
} from 'lucide-react';
import API from '../api';
import Avatar from '../components/Avatar';
import ImageCarousel from '../components/ImageCarousel';
import Modal from '../components/Modal';
import ConfirmDialog from '../components/ConfirmDialog';
import { useToast } from '../components/Toast';
import { normalizeId, studentMeta, timeAgo } from '../utils/format';

const FILTERS = [
  { id: 'latest', label: 'Latest' },
  { id: 'popular', label: 'Popular' },
  { id: 'photos', label: 'Photos' },
  { id: 'videos', label: 'Videos' },
];

export default function Feed({ user, onUpdateUser }) {
  const toast = useToast();
  const myId = normalizeId(user);
  const [posts, setPosts] = useState([]);
  const [filter, setFilter] = useState('latest');
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [caption, setCaption] = useState('');
  const [media, setMedia] = useState([]);
  const [openComments, setOpenComments] = useState({});
  const [expandedReplies, setExpandedReplies] = useState({});
  const [commentText, setCommentText] = useState({});
  const [replyTarget, setReplyTarget] = useState(null);
  const [replyText, setReplyText] = useState('');
  const [copiedId, setCopiedId] = useState(null);
  const [confirmDeletePost, setConfirmDeletePost] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const replyInputRef = useRef(null);
  const savedSet = useMemo(
    () => new Set((user?.savedPosts || []).map((id) => normalizeId(id))),
    [user?.savedPosts]
  );

  // Create object URLs for selected media previews and revoke cleanly
  const previews = useMemo(
    () =>
      media.map((file) => ({
        file,
        url: URL.createObjectURL(file),
        isVideo: file.type.startsWith('video/'),
      })),
    [media]
  );

  useEffect(() => {
    return () => previews.forEach((p) => URL.revokeObjectURL(p.url));
  }, [previews]);

  useEffect(() => {
    if (replyTarget) replyInputRef.current?.focus();
  }, [replyTarget]);

  const fetchPosts = async () => {
    setLoading(true);
    try {
      const { data } = await API.get('/feed', { params: { filter } });
      setPosts(data);
    } catch {
      toast('Could not load campus feed', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPosts();
  }, [filter]);

  const handleFilePick = (e) => {
    const picked = Array.from(e.target.files || []);
    if (picked.length === 0) return;

    const hasVideo = picked.some((f) => f.type.startsWith('video/'));
    const hasImage = picked.some((f) => f.type.startsWith('image/'));
    if (hasVideo && hasImage) {
      toast('Pick either photos or a single video (not both)', 'error');
      e.target.value = '';
      return;
    }
    if (hasVideo) {
      setMedia([picked[0]]);
    } else {
      setMedia((prev) => {
        const cleanPrev = prev.filter((f) => f.type.startsWith('image/'));
        return [...cleanPrev, ...picked].slice(0, 10);
      });
    }
    e.target.value = '';
  };

  const handleCreatePost = async (e) => {
    e.preventDefault();
    if (!caption.trim() && media.length === 0) {
      toast('Write a caption or add a photo/video', 'error');
      return;
    }
    setSubmitting(true);
    try {
      const fd = new FormData();
      fd.append('caption', caption.trim());
      media.forEach((file) => fd.append('media', file));

      const { data } = await API.post('/feed', fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setPosts((prev) => [data, ...prev]);
      setShowModal(false);
      setCaption('');
      setMedia([]);
      toast('Posted to campus feed', 'success');
    } catch (err) {
      toast(err.response?.data?.message || 'Failed to publish post', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeletePost = async () => {
    if (!confirmDeletePost) return;
    setDeleting(true);
    try {
      await API.delete(`/feed/${confirmDeletePost}`);
      setPosts((prev) => prev.filter((p) => p._id !== confirmDeletePost));
      setConfirmDeletePost(null);
      toast('Post deleted', 'success');
    } catch (err) {
      toast(err.response?.data?.message || 'Could not delete post', 'error');
    } finally {
      setDeleting(false);
    }
  };

  const handleLike = async (postId) => {
    // Optimistic update
    setPosts((prev) =>
      prev.map((p) => {
        if (p._id !== postId) return p;
        const already = p.likes?.some((id) => normalizeId(id) === myId);
        const nextLikes = already
          ? p.likes.filter((id) => normalizeId(id) !== myId)
          : [...(p.likes || []), myId];
        return { ...p, likes: nextLikes };
      })
    );

    try {
      const { data } = await API.patch(`/feed/${postId}/like`);
      setPosts((prev) =>
        prev.map((p) => (p._id === postId ? { ...p, likes: data.likes } : p))
      );
    } catch {
      fetchPosts();
      toast('Could not update like', 'error');
    }
  };

  const handleToggleSave = async (postId) => {
    try {
      const { data } = await API.patch(`/feed/${postId}/save`);
      onUpdateUser?.({ ...user, savedPosts: data.savedPosts });
      toast(data.saved ? 'Saved to your profile' : 'Removed from saved', 'success');
    } catch {
      toast('Could not update bookmark', 'error');
    }
  };

  const handleShare = async (post) => {
    const shareText = `${post.author?.name || 'UniKrew'}: "${post.caption || 'Campus post'}"`;
    const shareUrl = `${window.location.origin}${window.location.pathname}#feed?post=${post._id}`;

    if (navigator.share) {
      try {
        await navigator.share({ title: 'UniKrew', text: shareText, url: shareUrl });
        return;
      } catch {
        // cancelled
      }
    }

    try {
      await navigator.clipboard.writeText(`${shareText} — ${shareUrl}`);
      setCopiedId(post._id);
      toast('Link copied to clipboard', 'success');
      setTimeout(() => setCopiedId(null), 2000);
    } catch {
      toast('Could not copy link', 'error');
    }
  };

  const toggleCommentsDrawer = (postId) => {
    setOpenComments((prev) => {
      const nextOpen = !prev[postId];
      if (!nextOpen && replyTarget?.postId === postId) {
        setReplyTarget(null);
        setReplyText('');
      }
      return { ...prev, [postId]: nextOpen };
    });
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
      toast(err.response?.data?.message || 'Failed to add comment', 'error');
    }
  };

  const handleDeleteComment = async (postId, commentId) => {
    try {
      const { data } = await API.delete(`/feed/${postId}/comment/${commentId}`);
      setPosts((prev) =>
        prev.map((p) => (p._id === postId ? { ...p, comments: data.comments } : p))
      );
    } catch (err) {
      toast(err.response?.data?.message || 'Could not delete comment', 'error');
    }
  };

  const handleLikeComment = async (postId, commentId) => {
    try {
      const { data } = await API.patch(`/feed/${postId}/comment/${commentId}/like`);
      setPosts((prev) =>
        prev.map((p) => (p._id === postId ? { ...p, comments: data.comments } : p))
      );
    } catch {
      toast('Could not update like', 'error');
    }
  };

  const openReplyBox = (postId, commentId, targetUser) => {
    setExpandedReplies((prev) => ({ ...prev, [commentId]: true }));
    setReplyTarget({
      postId,
      commentId,
      replyToUserId: normalizeId(targetUser) || null,
      replyToName: targetUser?.name || 'Student',
    });
    setReplyText('');
  };

  const handleAddReply = async (e) => {
    e.preventDefault();
    if (!replyTarget || !replyText.trim()) return;

    const { postId, commentId, replyToUserId } = replyTarget;
    try {
      const { data } = await API.post(`/feed/${postId}/comment/${commentId}/reply`, {
        text: replyText.trim(),
        replyToUserId,
      });
      setPosts((prev) =>
        prev.map((p) => (p._id === postId ? { ...p, comments: data.comments } : p))
      );
      setExpandedReplies((prev) => ({ ...prev, [commentId]: true }));
      setReplyText('');
      setReplyTarget(null);
    } catch (err) {
      toast(err.response?.data?.message || 'Failed to reply', 'error');
    }
  };

  const handleDeleteReply = async (postId, commentId, replyId) => {
    try {
      const { data } = await API.delete(`/feed/${postId}/comment/${commentId}/reply/${replyId}`);
      setPosts((prev) =>
        prev.map((p) => (p._id === postId ? { ...p, comments: data.comments } : p))
      );
    } catch (err) {
      toast(err.response?.data?.message || 'Could not delete reply', 'error');
    }
  };

  const handleLikeReply = async (postId, commentId, replyId) => {
    try {
      const { data } = await API.patch(
        `/feed/${postId}/comment/${commentId}/reply/${replyId}/like`
      );
      setPosts((prev) =>
        prev.map((p) => (p._id === postId ? { ...p, comments: data.comments } : p))
      );
    } catch {
      toast('Could not update like', 'error');
    }
  };

  const getTotalComments = (comments = []) =>
    comments.reduce((total, c) => total + 1 + (c.replies?.length || 0), 0);

  return (
    <div className="space-y-4">
      {/* Page Header */}
      <div className="flex items-end justify-between gap-3">
        <div>
          <h1 className="font-display font-extrabold text-2xl tracking-tight">Campus Feed</h1>
          <p className="text-sm mt-0.5" style={{ color: 'var(--ink-soft)' }}>
            Moments, memes & campus threads
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowModal(true)}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm uk-btn-accent shrink-0"
        >
          <Plus size={16} strokeWidth={2.5} />
          <span>New post</span>
        </button>
      </div>

      {/* Inline Quick Composer Trigger */}
      <button
        type="button"
        onClick={() => setShowModal(true)}
        className="w-full uk-card p-3 flex items-center gap-3 text-left transition hover:border-[var(--border-strong)]"
      >
        <Avatar user={user} size={36} />
        <span className="flex-1 text-sm" style={{ color: 'var(--ink-faint)' }}>
          What’s happening around campus today?
        </span>
        <span
          className="p-2 rounded-lg shrink-0"
          style={{ background: 'var(--surface-muted)', color: 'var(--ink-soft)' }}
        >
          <ImageIcon size={16} />
        </span>
      </button>

      {/* Filter Tabs */}
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
        {FILTERS.map((f) => {
          const active = filter === f.id;
          return (
            <button
              key={f.id}
              type="button"
              onClick={() => setFilter(f.id)}
              className="px-3.5 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap border transition"
              style={{
                background: active ? 'var(--btn-dark)' : 'var(--surface)',
                color: active ? 'var(--btn-dark-text)' : 'var(--ink-soft)',
                borderColor: active ? 'var(--btn-dark)' : 'var(--border)',
              }}
            >
              {f.label}
            </button>
          );
        })}
      </div>

      {/* Feed Content */}
      {loading ? (
        <div className="space-y-4">
          {[1, 2].map((n) => (
            <div key={n} className="uk-card p-4 space-y-3">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-full uk-skeleton" />
                <div className="space-y-1.5 flex-1">
                  <div className="h-3 w-32 rounded uk-skeleton" />
                  <div className="h-2.5 w-20 rounded uk-skeleton" />
                </div>
              </div>
              <div className="h-3 w-5/6 rounded uk-skeleton" />
              <div className="h-52 w-full rounded-xl uk-skeleton" />
            </div>
          ))}
        </div>
      ) : posts.length === 0 ? (
        <div className="uk-card p-10 text-center space-y-3">
          <div
            className="w-11 h-11 mx-auto rounded-full flex items-center justify-center"
            style={{ background: 'var(--accent-soft)', color: 'var(--accent)' }}
          >
            <Flame size={20} />
          </div>
          <div>
            <p className="font-display font-bold text-base">Nothing here yet</p>
            <p className="text-xs mt-0.5" style={{ color: 'var(--ink-soft)' }}>
              {filter === 'latest'
                ? 'Be the first to drop a campus update or meme.'
                : `No ${filter} posts yet. Try another tab or share one!`}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowModal(true)}
            className="px-4 py-2 text-xs uk-btn-primary"
          >
            Write first post
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {posts.map((post) => {
            const isAuthor = normalizeId(post.author) === myId;
            const liked = post.likes?.some((id) => normalizeId(id) === myId);
            const saved = savedSet.has(post._id);
            const showComments = !!openComments[post._id];
            const totalComments = getTotalComments(post.comments);
            const meta = studentMeta(post.author);

            return (
              <article key={post._id} className="uk-card overflow-hidden">
                {/* Post Header */}
                <div className="px-4 pt-3.5 pb-2.5 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Avatar user={post.author} size={36} />
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <p className="font-bold text-sm leading-tight truncate">
                          {post.author?.name || 'Student'}
                        </p>
                        <span
                          className="font-mono-num text-[11px] shrink-0"
                          style={{ color: 'var(--ink-faint)' }}
                        >
                          · {timeAgo(post.createdAt)}
                        </span>
                      </div>
                      {meta && (
                        <p className="text-[11px] truncate" style={{ color: 'var(--ink-faint)' }}>
                          {meta}
                        </p>
                      )}
                    </div>
                  </div>

                  {isAuthor && (
                    <button
                      type="button"
                      onClick={() => setConfirmDeletePost(post._id)}
                      aria-label="Delete post"
                      className="p-1.5 rounded-lg transition hover:bg-[var(--rose-bg)] hover:text-[var(--rose-ink)] shrink-0"
                      style={{ color: 'var(--ink-faint)' }}
                    >
                      <Trash2 size={15} />
                    </button>
                  )}
                </div>

                {/* Caption */}
                {post.caption && (
                  <p className="px-4 pb-3 text-[15px] leading-relaxed whitespace-pre-line break-words">
                    {post.caption}
                  </p>
                )}

                {/* Media */}
                {post.mediaType === 'IMAGE' && (post.mediaUrls?.length > 0 || post.mediaUrl) && (
                  <div className="border-y" style={{ borderColor: 'var(--border)' }}>
                    <ImageCarousel
                      images={post.mediaUrls?.length ? post.mediaUrls : [post.mediaUrl]}
                      heightClass="max-h-[460px]"
                      fit="contain"
                    />
                  </div>
                )}
                {post.mediaType === 'VIDEO' && post.mediaUrl && (
                  <div className="border-y bg-black" style={{ borderColor: 'var(--border)' }}>
                    <video
                      src={post.mediaUrl}
                      controls
                      playsInline
                      preload="metadata"
                      className="w-full max-h-[460px]"
                    />
                  </div>
                )}

                {/* Action Bar */}
                <div className="px-3 py-2 flex items-center justify-between">
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => handleLike(post._id)}
                      className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition hover:bg-[var(--surface-muted)]"
                      style={{ color: liked ? 'var(--accent)' : 'var(--ink-soft)' }}
                    >
                      <Heart size={17} fill={liked ? 'currentColor' : 'none'} />
                      <span className="font-mono-num">{post.likes?.length || 0}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => toggleCommentsDrawer(post._id)}
                      className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition hover:bg-[var(--surface-muted)]"
                      style={{ color: showComments ? 'var(--ink)' : 'var(--ink-soft)' }}
                    >
                      <MessageSquare size={16} />
                      <span className="font-mono-num">{totalComments}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleShare(post)}
                      className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition hover:bg-[var(--surface-muted)]"
                      style={{ color: copiedId === post._id ? 'var(--sage-ink)' : 'var(--ink-soft)' }}
                    >
                      {copiedId === post._id ? <Check size={16} /> : <Share2 size={15} />}
                      <span className="hidden sm:inline">
                        {copiedId === post._id ? 'Copied' : 'Share'}
                      </span>
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleToggleSave(post._id)}
                    aria-label={saved ? 'Remove bookmark' : 'Save post'}
                    className="p-2 rounded-lg transition hover:bg-[var(--surface-muted)]"
                    style={{ color: saved ? 'var(--accent)' : 'var(--ink-faint)' }}
                  >
                    <Bookmark size={16} fill={saved ? 'currentColor' : 'none'} />
                  </button>
                </div>

                {/* Threaded Comments */}
                {showComments && (
                  <div
                    className="px-4 py-3 border-t space-y-3"
                    style={{ background: 'var(--surface-hover)', borderColor: 'var(--border)' }}
                  >
                    {post.comments?.length > 0 ? (
                      <div className="space-y-3.5 max-h-80 overflow-y-auto uk-scroll pr-1">
                        {post.comments.map((c) => {
                          const cLiked = c.likes?.some((id) => normalizeId(id) === myId);
                          const canDelComment =
                            normalizeId(c.user) === myId || isAuthor;
                          const replyCount = c.replies?.length || 0;
                          const isExpanded = !!expandedReplies[c._id];
                          const isReplyingHere =
                            replyTarget?.postId === post._id &&
                            replyTarget?.commentId === c._id;

                          return (
                            <div key={c._id} className="space-y-2">
                              <div className="flex items-start justify-between gap-2">
                                <div className="flex items-start gap-2 min-w-0">
                                  <Avatar user={c.user} size={26} />
                                  <div className="min-w-0">
                                    <p className="text-[13px] leading-snug break-words">
                                      <span className="font-bold mr-1.5">
                                        {c.user?.name || 'Student'}
                                      </span>
                                      <span style={{ color: 'var(--ink-soft)' }}>{c.text}</span>
                                    </p>
                                    <div
                                      className="flex items-center gap-3 mt-1 text-[11px]"
                                      style={{ color: 'var(--ink-faint)' }}
                                    >
                                      <span className="font-mono-num">{timeAgo(c.createdAt)}</span>
                                      <button
                                        type="button"
                                        onClick={() => openReplyBox(post._id, c._id, c.user)}
                                        className="font-semibold hover:text-[var(--ink)]"
                                      >
                                        Reply
                                      </button>
                                      {c.likes?.length > 0 && (
                                        <span className="font-mono-num">
                                          {c.likes.length} {c.likes.length === 1 ? 'like' : 'likes'}
                                        </span>
                                      )}
                                      {canDelComment && (
                                        <button
                                          type="button"
                                          onClick={() => handleDeleteComment(post._id, c._id)}
                                          className="hover:text-[var(--rose-ink)]"
                                        >
                                          Delete
                                        </button>
                                      )}
                                    </div>
                                  </div>
                                </div>

                                <button
                                  type="button"
                                  onClick={() => handleLikeComment(post._id, c._id)}
                                  aria-label="Like comment"
                                  className="p-1 shrink-0 transition"
                                  style={{ color: cLiked ? 'var(--accent)' : 'var(--ink-faint)' }}
                                >
                                  <Heart size={13} fill={cLiked ? 'currentColor' : 'none'} />
                                </button>
                              </div>

                              {replyCount > 0 && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setExpandedReplies((prev) => ({
                                      ...prev,
                                      [c._id]: !prev[c._id],
                                    }))
                                  }
                                  className="ml-8 flex items-center gap-2 text-[11px] font-semibold transition"
                                  style={{ color: 'var(--ink-soft)' }}
                                >
                                  <span
                                    className="w-5 h-px"
                                    style={{ background: 'var(--border-strong)' }}
                                  />
                                  {isExpanded
                                    ? 'Hide replies'
                                    : `View ${replyCount} ${replyCount === 1 ? 'reply' : 'replies'}`}
                                </button>
                              )}

                              {replyCount > 0 && isExpanded && (
                                <div
                                  className="ml-3 pl-4 border-l space-y-2.5"
                                  style={{ borderColor: 'var(--border-strong)' }}
                                >
                                  {c.replies.map((r) => {
                                    const rLiked = r.likes?.some((id) => normalizeId(id) === myId);
                                    const canDelReply =
                                      normalizeId(r.user) === myId || isAuthor;
                                    return (
                                      <div
                                        key={r._id}
                                        className="flex items-start justify-between gap-2"
                                      >
                                        <div className="flex items-start gap-2 min-w-0">
                                          <Avatar user={r.user} size={22} />
                                          <div className="min-w-0">
                                            <p className="text-xs leading-snug break-words">
                                              <span className="font-bold mr-1">
                                                {r.user?.name || 'Student'}
                                              </span>
                                              {r.replyTo?.name && (
                                                <span
                                                  className="font-semibold mr-1"
                                                  style={{ color: 'var(--accent)' }}
                                                >
                                                  @{r.replyTo.name}
                                                </span>
                                              )}
                                              <span style={{ color: 'var(--ink-soft)' }}>
                                                {r.text}
                                              </span>
                                            </p>
                                            <div
                                              className="flex items-center gap-3 mt-0.5 text-[10px]"
                                              style={{ color: 'var(--ink-faint)' }}
                                            >
                                              <span className="font-mono-num">
                                                {timeAgo(r.createdAt)}
                                              </span>
                                              <button
                                                type="button"
                                                onClick={() => openReplyBox(post._id, c._id, r.user)}
                                                className="font-semibold hover:text-[var(--ink)]"
                                              >
                                                Reply
                                              </button>
                                              {r.likes?.length > 0 && (
                                                <span className="font-mono-num">
                                                  {r.likes.length}{' '}
                                                  {r.likes.length === 1 ? 'like' : 'likes'}
                                                </span>
                                              )}
                                              {canDelReply && (
                                                <button
                                                  type="button"
                                                  onClick={() =>
                                                    handleDeleteReply(post._id, c._id, r._id)
                                                  }
                                                  className="hover:text-[var(--rose-ink)]"
                                                >
                                                  Delete
                                                </button>
                                              )}
                                            </div>
                                          </div>
                                        </div>

                                        <button
                                          type="button"
                                          onClick={() => handleLikeReply(post._id, c._id, r._id)}
                                          aria-label="Like reply"
                                          className="p-0.5 shrink-0"
                                          style={{
                                            color: rLiked ? 'var(--accent)' : 'var(--ink-faint)',
                                          }}
                                        >
                                          <Heart size={12} fill={rLiked ? 'currentColor' : 'none'} />
                                        </button>
                                      </div>
                                    );
                                  })}
                                </div>
                              )}

                              {isReplyingHere && (
                                <div className="ml-8 space-y-1.5 pt-0.5">
                                  <div
                                    className="flex items-center justify-between text-[11px]"
                                    style={{ color: 'var(--ink-soft)' }}
                                  >
                                    <span>
                                      Replying to{' '}
                                      <strong style={{ color: 'var(--accent)' }}>
                                        @{replyTarget.replyToName}
                                      </strong>
                                    </span>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setReplyTarget(null);
                                        setReplyText('');
                                      }}
                                      aria-label="Cancel reply"
                                      className="p-0.5 hover:text-[var(--ink)]"
                                    >
                                      <X size={12} />
                                    </button>
                                  </div>
                                  <form onSubmit={handleAddReply} className="flex gap-1.5">
                                    <input
                                      ref={replyInputRef}
                                      value={replyText}
                                      onChange={(e) => setReplyText(e.target.value)}
                                      placeholder={`Reply to @${replyTarget.replyToName}...`}
                                      className="flex-1 px-3 py-1.5 text-xs uk-input"
                                    />
                                    <button
                                      type="submit"
                                      className="px-3 py-1.5 uk-btn-primary text-xs"
                                      aria-label="Send reply"
                                    >
                                      <Send size={12} />
                                    </button>
                                  </form>
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    ) : (
                      <p className="text-xs" style={{ color: 'var(--ink-faint)' }}>
                        No comments yet. Start the thread!
                      </p>
                    )}

                    <form
                      onSubmit={(e) => handleAddComment(e, post._id)}
                      className="flex items-center gap-2 pt-1"
                    >
                      <Avatar user={user} size={28} />
                      <input
                        value={commentText[post._id] || ''}
                        onChange={(e) =>
                          setCommentText((prev) => ({ ...prev, [post._id]: e.target.value }))
                        }
                        placeholder="Add a comment..."
                        className="flex-1 px-3 py-1.5 text-xs uk-input"
                      />
                      <button
                        type="submit"
                        disabled={!commentText[post._id]?.trim()}
                        className="px-3 py-1.5 uk-btn-primary text-xs"
                        aria-label="Post comment"
                      >
                        <Send size={13} />
                      </button>
                    </form>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}

      {/* Create Post Modal */}
      <Modal
        open={showModal}
        onClose={() => !submitting && setShowModal(false)}
        title="New campus post"
        subtitle="Share a moment, meme, or quick update with your campus."
      >
        <form onSubmit={handleCreatePost} className="space-y-4">
          <textarea
            rows={4}
            autoFocus
            placeholder="What's happening on campus?"
            value={caption}
            onChange={(e) => setCaption(e.target.value)}
            className="w-full p-3 text-sm uk-input resize-none"
          />

          {previews.length > 0 && (
            <div className="grid grid-cols-3 gap-2">
              {previews.map((p, idx) => (
                <div
                  key={`${p.file.name}-${idx}`}
                  className="relative rounded-xl overflow-hidden border aspect-square bg-black/5"
                  style={{ borderColor: 'var(--border)' }}
                >
                  {p.isVideo ? (
                    <video src={p.url} className="w-full h-full object-cover" />
                  ) : (
                    <img src={p.url} alt="" className="w-full h-full object-cover" />
                  )}
                  <button
                    type="button"
                    onClick={() => setMedia((prev) => prev.filter((_, i) => i !== idx))}
                    aria-label="Remove media"
                    className="absolute top-1 right-1 p-1 rounded-full bg-black/70 text-white hover:bg-black"
                  >
                    <X size={12} />
                  </button>
                </div>
              ))}
            </div>
          )}

          <div className="flex items-center justify-between gap-2 pt-1">
            <label
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-dashed text-xs font-semibold cursor-pointer hover:bg-[var(--surface-muted)] transition"
              style={{ borderColor: 'var(--border-strong)', color: 'var(--ink-soft)' }}
            >
              <Film size={15} />
              <span>
                {media.length > 0 ? `Add more (${media.length}/10)` : 'Photos or 1 video'}
              </span>
              <input
                type="file"
                accept="image/*,video/*"
                multiple
                className="hidden"
                onChange={handleFilePick}
              />
            </label>

            <button
              type="submit"
              disabled={submitting || (!caption.trim() && media.length === 0)}
              className="px-5 py-2.5 text-sm uk-btn-accent"
            >
              {submitting ? 'Uploading...' : 'Publish'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={!!confirmDeletePost}
        title="Delete post?"
        message="This will permanently remove the post and its comments for everyone."
        confirmLabel="Delete post"
        loading={deleting}
        onCancel={() => setConfirmDeletePost(null)}
        onConfirm={handleDeletePost}
      />
    </div>
  );
}
