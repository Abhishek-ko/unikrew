import { useEffect, useState } from 'react';
import { Lock, Trash2, Mail, Phone, GraduationCap, LogOut, Camera } from 'lucide-react';
import API from '../api';

export default function Profile({ onLogout }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [subTab, setSubTab] = useState('posts'); // 'posts' | 'listings' | 'materials'
  const [uploadingAvatar, setUploadingAvatar] = useState(false);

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
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to upload photo');
    } finally {
      setUploadingAvatar(false);
      e.target.value = '';
    }
  };

    const handleRemoveAvatar = async () => {
    if (!window.confirm('Remove your profile photo?')) return;
    setUploadingAvatar(true);
    try {
      const res = await API.delete('/profile/avatar');
      setData((prev) => ({ ...prev, user: res.data.user }));
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to remove photo');
    } finally {
      setUploadingAvatar(false);
    }
  };


  const fetchProfile = async () => {
    setLoading(true);
    try {
      const res = await API.get('/profile/me');
      setData(res.data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchProfile();
  }, []);

  const handleDelete = async (type, id) => {
    if (!window.confirm('Delete this permanently?')) return;
    try {
      await API.delete(`/profile/${type}/${id}`);
      setData((prev) => ({
        ...prev,
        posts: type === 'post' ? prev.posts.filter((p) => p._id !== id) : prev.posts,
        listings: type === 'listing' ? prev.listings.filter((l) => l._id !== id) : prev.listings,
        materials: type === 'study' ? prev.materials.filter((m) => m._id !== id) : prev.materials,
      }));
    } catch (err) {
      alert(err.response?.data?.message || 'Delete failed');
    }
  };

  if (loading) {
    return <p className="text-center text-slate-400 text-sm py-12">Loading profile...</p>;
  }

  if (!data?.user) {
    return <p className="text-center text-red-400 text-sm py-12">Could not load profile.</p>;
  }

  const { user, posts, listings, materials } = data;

  return (
    <div className="space-y-5">
      {/* Private Student Card */}
      <div className="p-5 rounded-2xl bg-slate-900 border border-slate-800 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            {/* Clickable Profile Photo */}
            <label className="relative w-14 h-14 rounded-full bg-indigo-600 flex items-center justify-center font-black text-lg uppercase shrink-0 cursor-pointer">
              {user.avatar ? (
                <img
                  src={user.avatar}
                  alt={user.name}
                  className="w-14 h-14 rounded-full object-cover"
                />
              ) : (
                user.name?.charAt(0)
              )}
              {uploadingAvatar && (
                <span className="absolute inset-0 rounded-full bg-black/60 flex items-center justify-center text-[10px] font-semibold normal-case">
                  ...
                </span>
              )}
              <span className="absolute -bottom-0.5 -right-0.5 p-1.5 rounded-full bg-slate-950 border border-slate-700 text-indigo-400">
                <Camera size={12} />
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
              <h2 className="font-bold text-lg leading-tight truncate">{user.name}</h2>
              <span className="inline-flex items-center gap-1 text-[11px] text-emerald-400 mt-0.5">
                <Lock size={11} /> Details private • Photo shows on Feed
              </span>
              {user.avatar && (
  <button
    type="button"
    onClick={handleRemoveAvatar}
    disabled={uploadingAvatar}
    className="block mt-1 text-[11px] font-medium text-red-400 hover:text-red-300 disabled:opacity-50"
  >
    Remove photo
  </button>
)}

            </div>
          </div>

          <button
            onClick={onLogout}
            className="p-2 rounded-xl bg-slate-800 text-slate-300 hover:text-red-400 shrink-0"
            title="Logout"
          >
            <LogOut size={17} />
          </button>
        </div>

        <div className="pt-3 border-t border-slate-800 space-y-2 text-xs text-slate-300">
          <div className="flex items-center gap-2">
            <GraduationCap size={15} className="text-indigo-400 shrink-0" />
            <span>
              {user.course} • {user.year} • Section {user.section}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <Mail size={15} className="text-indigo-400 shrink-0" />
            <span className="truncate">{user.collegeEmail}</span>
          </div>
          <div className="flex items-center gap-2">
            <Phone size={15} className="text-indigo-400 shrink-0" />
            <span>{user.phone}</span>
          </div>
        </div>
      </div>

      {/* Activity Tabs */}
      <div className="grid grid-cols-3 gap-2">
        {[
          { id: 'posts', label: `Feed (${posts.length})` },
          { id: 'listings', label: `Listings (${listings.length})` },
          { id: 'materials', label: `Study (${materials.length})` },
        ].map((tab) => (
          <button
            key={tab.id}
            onClick={() => setSubTab(tab.id)}
            className={`py-2 rounded-xl text-xs font-semibold transition ${
              subTab === tab.id
                ? 'bg-indigo-600 text-white'
                : 'bg-slate-900 text-slate-400 border border-slate-800'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* My Feed Posts */}
      {subTab === 'posts' && (
        <div className="space-y-2.5">
          {posts.length === 0 ? (
            <p className="text-center text-xs text-slate-500 py-8">No feed posts yet.</p>
          ) : (
            posts.map((p) => (
              <div
                key={p._id}
                className="p-3.5 rounded-2xl bg-slate-900 border border-slate-800 flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <p className="text-sm font-medium truncate">
                    {p.caption || 'Media post'}
                  </p>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    {p.likes?.length || 0} likes • {p.comments?.length || 0} comments
                  </p>
                </div>
                <button
                  onClick={() => handleDelete('post', p._id)}
                  className="p-2 rounded-xl bg-red-500/10 text-red-400 hover:bg-red-500/20 shrink-0"
                >
                  <Trash2 size={15} />
                </button>
              </div>
            ))
          )}
        </div>
      )}

      {/* My Market & Lost/Found Listings */}
      {subTab === 'listings' && (
        <div className="space-y-2.5">
          {listings.length === 0 ? (
            <p className="text-center text-xs text-slate-500 py-8">No listings yet.</p>
          ) : (
            listings.map((l) => (
              <div
                key={l._id}
                className="p-3.5 rounded-2xl bg-slate-900 border border-slate-800 flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <p className="text-sm font-medium truncate">{l.title}</p>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    {l.subType} • {l.status}
                    {l.category === 'BUY_SELL' ? ` • ₹${l.price}` : ''}
                  </p>
                </div>
                <button
                  onClick={() => handleDelete('listing', l._id)}
                  className="p-2 rounded-xl bg-red-500/10 text-red-400 hover:bg-red-500/20 shrink-0"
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
            <p className="text-center text-xs text-slate-500 py-8">No study materials uploaded yet.</p>
          ) : (
            materials.map((m) => (
              <div
                key={m._id}
                className="p-3.5 rounded-2xl bg-slate-900 border border-slate-800 flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <p className="text-sm font-medium truncate">{m.title}</p>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    {m.subject} • {m.semester} • {m.downloads} downloads
                  </p>
                </div>
                <button
                  onClick={() => handleDelete('study', m._id)}
                  className="p-2 rounded-xl bg-red-500/10 text-red-400 hover:bg-red-500/20 shrink-0"
                >
                  <Trash2 size={15} />
                </button>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}
