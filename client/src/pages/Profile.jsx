import { useEffect, useState } from 'react';
import {
  Lock,
  Trash2,
  Mail,
  Phone,
  GraduationCap,
  LogOut,
  Camera,
  Pencil,
  Bookmark,
  Download,
  ExternalLink,
  Sun,
  Moon,
} from 'lucide-react';
import API from '../api';
import Avatar from '../components/Avatar';
import Modal from '../components/Modal';
import ConfirmDialog from '../components/ConfirmDialog';
import { useToast } from '../components/Toast';
import { timeAgo } from '../utils/format';

export default function Profile({
  user: sessionUser,
  onUpdateUser,
  onLogout,
  theme,
  onToggleTheme,
  onNavigateTab,
}) {
  const toast = useToast();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [subTab, setSubTab] = useState('posts'); // 'posts' | 'listings' | 'materials' | 'saved'
  const [uploadingAvatar, setUploadingAvatar] = useState(false);

  const [editOpen, setEditOpen] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);
  const [editForm, setEditForm] = useState({
    name: '',
    bio: '',
    course: '',
    year: '',
    section: '',
    phone: '',
  });

  const [confirmState, setConfirmState] = useState(null); // { kind: 'avatar' | 'post' | 'listing' | 'study', id?, title, message }
  const [confirmBusy, setConfirmBusy] = useState(false);

  const fetchProfile = async () => {
    setLoading(true);
    try {
      const res = await API.get('/profile/me');
      setData(res.data);
      if (res.data?.user) {
        onUpdateUser?.({
          ...sessionUser,
          ...res.data.user,
          id: res.data.user._id || res.data.user.id,
        });
      }
    } catch {
      toast('Could not load profile', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchProfile();
  }, []);

  const openEditModal = () => {
    const u = data?.user;
    if (!u) return;
    setEditForm({
      name: u.name || '',
      bio: u.bio || '',
      course: u.course || '',
      year: u.year || '',
      section: u.section || '',
      phone: u.phone || '',
    });
    setEditOpen(true);
  };

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      const { data: res } = await API.put('/profile/me', editForm);
      setData((prev) => ({ ...prev, user: res.user }));
      onUpdateUser?.({ ...sessionUser, ...res.user, id: res.user._id || res.user.id });
      setEditOpen(false);
      toast('Profile updated', 'success');
    } catch (err) {
      toast(err.response?.data?.message || 'Failed to update profile', 'error');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleAvatarChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingAvatar(true);
    try {
      const fd = new FormData();
      fd.append('avatar', file);
      const res = await API.patch('/profile/avatar', fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setData((prev) => ({ ...prev, user: res.data.user }));
      onUpdateUser?.({
        ...sessionUser,
        ...res.data.user,
        id: res.data.user._id || res.data.user.id,
      });
      toast('Profile photo updated', 'success');
    } catch (err) {
      toast(err.response?.data?.message || 'Failed to upload photo', 'error');
    } finally {
      setUploadingAvatar(false);
      e.target.value = '';
    }
  };

  const handleConfirmedAction = async () => {
    if (!confirmState) return;
    setConfirmBusy(true);
    try {
      if (confirmState.kind === 'avatar') {
        const res = await API.delete('/profile/avatar');
        setData((prev) => ({ ...prev, user: res.data.user }));
        onUpdateUser?.({
          ...sessionUser,
          ...res.data.user,
          id: res.data.user._id || res.data.user.id,
        });
        toast('Profile photo removed', 'success');
      } else {
        const { kind, id } = confirmState;
        await API.delete(`/profile/${kind}/${id}`);
        setData((prev) => ({
          ...prev,
          posts: kind === 'post' ? prev.posts.filter((p) => p._id !== id) : prev.posts,
          listings: kind === 'listing' ? prev.listings.filter((l) => l._id !== id) : prev.listings,
          materials: kind === 'study' ? prev.materials.filter((m) => m._id !== id) : prev.materials,
        }));
        toast('Deleted successfully', 'success');
      }
      setConfirmState(null);
    } catch (err) {
      toast(err.response?.data?.message || 'Action failed', 'error');
    } finally {
      setConfirmBusy(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="uk-card p-6 space-y-4">
          <div className="flex items-center gap-4">
            <div className="w-16 h-16 rounded-full uk-skeleton" />
            <div className="space-y-2 flex-1">
              <div className="h-4 w-40 rounded uk-skeleton" />
              <div className="h-3 w-28 rounded uk-skeleton" />
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (!data?.user) {
    return (
      <div className="uk-card p-8 text-center text-sm" style={{ color: 'var(--rose-ink)' }}>
        Could not load your profile. Try refreshing.
      </div>
    );
  }

  const { user, posts = [], listings = [], materials = [], savedPosts = [], savedMaterials = [] } = data;
  const totalDownloads = materials.reduce((sum, m) => sum + (Number(m.downloads) || 0), 0);
  const totalSaved = savedPosts.length + savedMaterials.length;

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex items-center justify-between">
        <h1 className="font-display font-extrabold text-2xl tracking-tight">Profile</h1>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onToggleTheme}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs uk-btn-ghost"
          >
            {theme === 'dark' ? <Sun size={14} /> : <Moon size={14} />}
            <span className="hidden sm:inline">{theme === 'dark' ? 'Light' : 'Dark'}</span>
          </button>
          <button
            type="button"
            onClick={onLogout}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[10px] text-xs font-semibold border transition hover:bg-[var(--rose-bg)] hover:text-[var(--rose-ink)]"
            style={{ borderColor: 'var(--border)', color: 'var(--ink-soft)' }}
          >
            <LogOut size={14} />
            <span>Log out</span>
          </button>
        </div>
      </div>

      {/* Student Card */}
      <section className="uk-card p-5 space-y-4">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-4 min-w-0">
            <label className="relative shrink-0 cursor-pointer group">
              <Avatar user={user} size={68} />
              {uploadingAvatar && (
                <span className="absolute inset-0 rounded-full bg-black/55 text-white flex items-center justify-center text-xs font-semibold">
                  ...
                </span>
              )}
              <span
                className="absolute -bottom-0.5 -right-0.5 p-1.5 rounded-full border shadow-sm transition group-hover:scale-105"
                style={{
                  background: 'var(--surface)',
                  borderColor: 'var(--border-strong)',
                  color: 'var(--ink)',
                }}
              >
                <Camera size={13} />
              </span>
              <input
                type="file"
                accept="image/*"
                className="hidden"
                disabled={uploadingAvatar}
                onChange={handleAvatarChange}
              />
            </label>

            <div className="min-w-0">
              <h2 className="font-display font-bold text-xl leading-tight truncate">
                {user.name}
              </h2>
              <p className="text-xs font-medium mt-0.5" style={{ color: 'var(--ink-soft)' }}>
                {user.course} · {user.year} · Sec {user.section}
              </p>
              {user.avatar && (
                <button
                  type="button"
                  onClick={() =>
                    setConfirmState({
                      kind: 'avatar',
                      title: 'Remove profile photo?',
                      message: 'Your initials badge will be shown instead.',
                    })
                  }
                  disabled={uploadingAvatar}
                  className="mt-1 text-[11px] font-semibold hover:underline"
                  style={{ color: 'var(--rose-ink)' }}
                >
                  Remove photo
                </button>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={openEditModal}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs uk-btn-ghost shrink-0"
          >
            <Pencil size={13} />
            <span className="hidden sm:inline">Edit</span>
          </button>
        </div>

        {user.bio && (
          <p className="text-sm leading-relaxed" style={{ color: 'var(--ink-soft)' }}>
            {user.bio}
          </p>
        )}

        {/* Stats Strip */}
        <div
          className="grid grid-cols-4 gap-2 pt-3 border-t text-center"
          style={{ borderColor: 'var(--border)' }}
        >
          {[
            { label: 'Posts', value: posts.length },
            { label: 'Listings', value: listings.length },
            { label: 'Notes', value: materials.length },
            { label: 'Downloads', value: totalDownloads },
          ].map((stat) => (
            <div key={stat.label} className="p-2 rounded-xl" style={{ background: 'var(--surface-muted)' }}>
              <p className="font-mono-num font-bold text-base leading-none">{stat.value}</p>
              <p className="text-[11px] mt-1" style={{ color: 'var(--ink-faint)' }}>
                {stat.label}
              </p>
            </div>
          ))}
        </div>

        {/* Private Details */}
        <div
          className="pt-3 border-t space-y-2 text-xs"
          style={{ borderColor: 'var(--border)', color: 'var(--ink-soft)' }}
        >
          <span
            className="inline-flex items-center gap-1.5 text-[11px] font-semibold px-2 py-0.5 rounded-full"
            style={{ background: 'var(--sage-bg)', color: 'var(--sage-ink)' }}
          >
            <Lock size={11} /> Only visible to you
          </span>
          <div className="flex flex-wrap gap-x-5 gap-y-1.5 pt-0.5">
            <span className="inline-flex items-center gap-1.5">
              <GraduationCap size={14} style={{ color: 'var(--ink-faint)' }} />
              {user.course} · {user.year} · Section {user.section}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Mail size={14} style={{ color: 'var(--ink-faint)' }} />
              {user.collegeEmail}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Phone size={14} style={{ color: 'var(--ink-faint)' }} />
              <span className="font-mono-num">{user.phone}</span>
            </span>
          </div>
        </div>
      </section>

      {/* Activity Tabs */}
      <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
        {[
          { id: 'posts', label: `Feed (${posts.length})` },
          { id: 'listings', label: `Listings (${listings.length})` },
          { id: 'materials', label: `Study (${materials.length})` },
          { id: 'saved', label: `Saved (${totalSaved})` },
        ].map((tab) => {
          const active = subTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSubTab(tab.id)}
              className="px-3.5 py-2 rounded-full text-xs font-semibold whitespace-nowrap border transition"
              style={{
                background: active ? 'var(--btn-dark)' : 'var(--surface)',
                color: active ? 'var(--btn-dark-text)' : 'var(--ink-soft)',
                borderColor: active ? 'var(--btn-dark)' : 'var(--border)',
              }}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* My Feed Posts */}
      {subTab === 'posts' && (
        <div className="space-y-2.5">
          {posts.length === 0 ? (
            <div className="uk-card p-8 text-center text-xs" style={{ color: 'var(--ink-faint)' }}>
              You haven’t posted on the feed yet.
            </div>
          ) : (
            posts.map((p) => (
              <div key={p._id} className="uk-card p-3.5 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  {p.mediaType === 'IMAGE' && p.mediaUrl && (
                    <img
                      src={p.mediaUrl}
                      alt=""
                      className="w-11 h-11 rounded-lg object-cover shrink-0 border"
                      style={{ borderColor: 'var(--border)' }}
                    />
                  )}
                  <div className="min-w-0">
                    <p className="text-sm font-semibold truncate">
                      {p.caption || (p.mediaType === 'VIDEO' ? 'Video post' : 'Photo post')}
                    </p>
                    <p className="font-mono-num text-[11px] mt-0.5" style={{ color: 'var(--ink-faint)' }}>
                      {p.likes?.length || 0} likes · {p.comments?.length || 0} comments ·{' '}
                      {timeAgo(p.createdAt)}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setConfirmState({
                      kind: 'post',
                      id: p._id,
                      title: 'Delete post?',
                      message: 'This post will be removed permanently.',
                    })
                  }
                  aria-label="Delete post"
                  className="p-2 rounded-lg transition hover:bg-[var(--rose-bg)] hover:text-[var(--rose-ink)] shrink-0"
                  style={{ color: 'var(--ink-faint)' }}
                >
                  <Trash2 size={15} />
                </button>
              </div>
            ))
          )}
        </div>
      )}

      {/* My Listings */}
      {subTab === 'listings' && (
        <div className="space-y-2.5">
          {listings.length === 0 ? (
            <div className="uk-card p-8 text-center text-xs" style={{ color: 'var(--ink-faint)' }}>
              No Market or Lost & Found listings yet.
            </div>
          ) : (
            listings.map((l) => (
              <div key={l._id} className="uk-card p-3.5 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  {l.image && (
                    <img
                      src={l.image}
                      alt=""
                      className="w-11 h-11 rounded-lg object-cover shrink-0 border"
                      style={{ borderColor: 'var(--border)' }}
                    />
                  )}
                  <div className="min-w-0">
                    <p className="text-sm font-semibold truncate">{l.title}</p>
                    <p className="font-mono-num text-[11px] mt-0.5" style={{ color: 'var(--ink-faint)' }}>
                      {l.subType} · {l.status}
                      {l.category === 'BUY_SELL'
                        ? ` · ${Number(l.price) === 0 ? 'FREE' : `₹${l.price}`}`
                        : ''}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setConfirmState({
                      kind: 'listing',
                      id: l._id,
                      title: 'Delete listing?',
                      message: 'This listing will be removed permanently.',
                    })
                  }
                  aria-label="Delete listing"
                  className="p-2 rounded-lg transition hover:bg-[var(--rose-bg)] hover:text-[var(--rose-ink)] shrink-0"
                  style={{ color: 'var(--ink-faint)' }}
                >
                  <Trash2 size={15} />
                </button>
              </div>
            ))
          )}
        </div>
      )}

      {/* My Study Materials */}
      {subTab === 'materials' && (
        <div className="space-y-2.5">
          {materials.length === 0 ? (
            <div className="uk-card p-8 text-center text-xs" style={{ color: 'var(--ink-faint)' }}>
              No notes or PYQs uploaded yet.
            </div>
          ) : (
            materials.map((m) => (
              <div key={m._id} className="uk-card p-3.5 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm font-semibold truncate">{m.title}</p>
                  <p className="font-mono-num text-[11px] mt-0.5" style={{ color: 'var(--ink-faint)' }}>
                    {m.subject} · {m.semester} · {m.downloads} downloads
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setConfirmState({
                      kind: 'study',
                      id: m._id,
                      title: 'Delete study material?',
                      message: 'Other students will no longer be able to download this file.',
                    })
                  }
                  aria-label="Delete study material"
                  className="p-2 rounded-lg transition hover:bg-[var(--rose-bg)] hover:text-[var(--rose-ink)] shrink-0"
                  style={{ color: 'var(--ink-faint)' }}
                >
                  <Trash2 size={15} />
                </button>
              </div>
            ))
          )}
        </div>
      )}

      {/* Saved Bookmarks */}
      {subTab === 'saved' && (
        <div className="space-y-4">
          {totalSaved === 0 ? (
            <div className="uk-card p-8 text-center space-y-2">
              <Bookmark size={22} className="mx-auto" style={{ color: 'var(--ink-faint)' }} />
              <p className="text-xs" style={{ color: 'var(--ink-faint)' }}>
                Tap the bookmark icon on any Feed post or Study note to save it here.
              </p>
            </div>
          ) : (
            <>
              {savedMaterials.length > 0 && (
                <div className="space-y-2">
                  <h3 className="text-xs font-bold uppercase tracking-wider px-1" style={{ color: 'var(--ink-faint)' }}>
                    Saved study notes
                  </h3>
                  {savedMaterials.map((m) => (
                    <div key={m._id} className="uk-card p-3.5 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-sm font-semibold truncate">{m.title}</p>
                        <p className="font-mono-num text-[11px] mt-0.5" style={{ color: 'var(--ink-faint)' }}>
                          {m.subject} · {m.semester} · by {m.uploadedBy?.name || 'Student'}
                        </p>
                      </div>
                      <a
                        href={m.fileUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 px-3 py-1.5 text-xs uk-btn-ghost shrink-0"
                      >
                        <Download size={13} /> Open
                      </a>
                    </div>
                  ))}
                </div>
              )}

              {savedPosts.length > 0 && (
                <div className="space-y-2">
                  <h3 className="text-xs font-bold uppercase tracking-wider px-1" style={{ color: 'var(--ink-faint)' }}>
                    Saved feed posts
                  </h3>
                  {savedPosts.map((p) => (
                    <div key={p._id} className="uk-card p-3.5 flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        {p.mediaType === 'IMAGE' && p.mediaUrl && (
                          <img
                            src={p.mediaUrl}
                            alt=""
                            className="w-11 h-11 rounded-lg object-cover shrink-0 border"
                            style={{ borderColor: 'var(--border)' }}
                          />
                        )}
                        <div className="min-w-0">
                          <p className="text-sm font-semibold truncate">
                            {p.caption || 'Media post'}
                          </p>
                          <p className="text-[11px] mt-0.5" style={{ color: 'var(--ink-faint)' }}>
                            by {p.author?.name || 'Student'} · {timeAgo(p.createdAt)}
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => onNavigateTab?.('feed')}
                        className="inline-flex items-center gap-1 px-3 py-1.5 text-xs uk-btn-ghost shrink-0"
                      >
                        <ExternalLink size={12} /> Feed
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      )}

      {/* Edit Profile Modal */}
      <Modal
        open={editOpen}
        onClose={() => !savingProfile && setEditOpen(false)}
        title="Edit profile"
        subtitle="Your phone number and email remain private."
      >
        <form onSubmit={handleSaveProfile} className="space-y-3.5">
          <div className="space-y-1">
            <label className="text-xs font-semibold" style={{ color: 'var(--ink-soft)' }}>
              Full name
            </label>
            <input
              value={editForm.name}
              onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
              required
              className="w-full p-2.5 text-sm uk-input"
            />
          </div>

          <div className="space-y-1">
            <label className="text-xs font-semibold" style={{ color: 'var(--ink-soft)' }}>
              Short bio <span style={{ color: 'var(--ink-faint)' }}>({editForm.bio.length}/180)</span>
            </label>
            <textarea
              rows={2}
              maxLength={180}
              placeholder="Clubs, hostel block, interests..."
              value={editForm.bio}
              onChange={(e) => setEditForm({ ...editForm, bio: e.target.value })}
              className="w-full p-2.5 text-sm uk-input resize-none"
            />
          </div>

          <div className="grid grid-cols-3 gap-2">
            <div className="space-y-1">
              <label className="text-xs font-semibold" style={{ color: 'var(--ink-soft)' }}>
                Course
              </label>
              <input
                value={editForm.course}
                onChange={(e) => setEditForm({ ...editForm, course: e.target.value })}
                required
                className="w-full p-2.5 text-sm uk-input"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-semibold" style={{ color: 'var(--ink-soft)' }}>
                Year
              </label>
              <input
                value={editForm.year}
                onChange={(e) => setEditForm({ ...editForm, year: e.target.value })}
                required
                className="w-full p-2.5 text-sm uk-input"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-semibold" style={{ color: 'var(--ink-soft)' }}>
                Section
              </label>
              <input
                value={editForm.section}
                onChange={(e) => setEditForm({ ...editForm, section: e.target.value })}
                required
                className="w-full p-2.5 text-sm uk-input"
              />
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-xs font-semibold" style={{ color: 'var(--ink-soft)' }}>
              Phone (private)
            </label>
            <input
              value={editForm.phone}
              onChange={(e) => setEditForm({ ...editForm, phone: e.target.value })}
              required
              className="w-full p-2.5 text-sm font-mono-num uk-input"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setEditOpen(false)}
              className="px-4 py-2 text-sm uk-btn-ghost"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={savingProfile}
              className="px-5 py-2 text-sm uk-btn-accent"
            >
              {savingProfile ? 'Saving...' : 'Save changes'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={!!confirmState}
        title={confirmState?.title}
        message={confirmState?.message}
        confirmLabel={confirmState?.kind === 'avatar' ? 'Remove' : 'Delete'}
        loading={confirmBusy}
        onCancel={() => setConfirmState(null)}
        onConfirm={handleConfirmedAction}
      />
    </div>
  );
}
