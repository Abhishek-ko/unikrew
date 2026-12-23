import { useEffect, useMemo, useState } from 'react';
import {
  Plus,
  Search,
  MapPin,
  MessageCircle,
  CheckCircle2,
  X,
  ImagePlus,
  Trash2,
  ShieldAlert,
  ShoppingBag,
  SearchCheck,
} from 'lucide-react';
import API from '../api';
import Avatar from '../components/Avatar';
import ImageCarousel from '../components/ImageCarousel';
import Modal from '../components/Modal';
import ConfirmDialog from '../components/ConfirmDialog';
import { useToast } from '../components/Toast';
import { normalizeId, studentMeta, timeAgo } from '../utils/format';

const SUBTYPE_LABELS = {
  ALL: 'All',
  BOOKS: 'Books',
  ELECTRONICS: 'Electronics',
  HOSTEL: 'Hostel',
  OTHER: 'Other',
  LOST: 'Lost',
  FOUND: 'Found',
};

function getBadgeStyle(subType) {
  if (subType === 'LOST') return { background: 'var(--rose-bg)', color: 'var(--rose-ink)' };
  if (subType === 'FOUND') return { background: 'var(--sage-bg)', color: 'var(--sage-ink)' };
  if (subType === 'BOOKS') return { background: 'var(--sage-bg)', color: 'var(--sage-ink)' };
  if (subType === 'ELECTRONICS') return { background: 'var(--blue-bg)', color: 'var(--blue-ink)' };
  if (subType === 'HOSTEL') return { background: 'var(--amber-bg)', color: 'var(--amber-ink)' };
  return { background: 'var(--surface-muted)', color: 'var(--ink-soft)' };
}

export default function Listings({ category, user, onStartChat }) {
  const toast = useToast();
  const myId = normalizeId(user);
  const isMarket = category === 'BUY_SELL';
  const subTypes = isMarket
    ? ['BOOKS', 'ELECTRONICS', 'HOSTEL', 'OTHER']
    : ['LOST', 'FOUND'];

  const [items, setItems] = useState([]);
  const [filter, setFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [sort, setSort] = useState('newest');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const [form, setForm] = useState({
    subType: subTypes[0],
    title: '',
    description: '',
    price: '',
    location: '',
    images: [],
  });

  const previews = useMemo(
    () => form.images.map((file) => ({ file, url: URL.createObjectURL(file) })),
    [form.images]
  );

  useEffect(() => {
    return () => previews.forEach((p) => URL.revokeObjectURL(p.url));
  }, [previews]);

  // Reset filters & default subType when switching between Market and Lost & Found
  useEffect(() => {
    setFilter('ALL');
    setStatusFilter('ALL');
    setSearch('');
    setSort('newest');
    setForm({
      subType: category === 'BUY_SELL' ? 'BOOKS' : 'LOST',
      title: '',
      description: '',
      price: '',
      location: '',
      images: [],
    });
  }, [category]);

  const fetchItems = async () => {
    setLoading(true);
    try {
      const params = { category, sort };
      if (filter !== 'ALL') params.subType = filter;
      if (statusFilter !== 'ALL') params.status = statusFilter;
      if (search.trim()) params.q = search.trim();
      const { data } = await API.get('/listings', { params });
      setItems(data);
    } catch {
      toast('Could not load listings', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const timer = setTimeout(fetchItems, search ? 260 : 0);
    return () => clearTimeout(timer);
  }, [category, filter, statusFilter, sort, search]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isMarket && Number(form.price) < 0) {
      toast('Price cannot be negative', 'error');
      return;
    }
    setSubmitting(true);
    try {
      const fd = new FormData();
      fd.append('category', category);
      fd.append('subType', form.subType);
      fd.append('title', form.title.trim());
      fd.append('description', form.description.trim());
      if (isMarket) fd.append('price', form.price === '' ? '0' : form.price);
      fd.append('location', form.location.trim());
      form.images.forEach((file) => fd.append('images', file));

      const { data } = await API.post('/listings', fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setItems((prev) => [data, ...prev]);
      setShowModal(false);
      setForm({
        subType: subTypes[0],
        title: '',
        description: '',
        price: '',
        location: '',
        images: [],
      });
      toast(isMarket ? 'Item listed on Market' : 'Report posted to Lost & Found', 'success');
    } catch (err) {
      toast(err.response?.data?.message || 'Failed to publish', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleStatus = async (id) => {
    try {
      const { data } = await API.patch(`/listings/${id}/status`);
      setItems((prev) =>
        prev.map((item) => (item._id === id ? { ...item, status: data.status } : item))
      );
      toast(
        data.status === 'COMPLETED'
          ? isMarket
            ? 'Marked as sold'
            : 'Marked as claimed'
          : 'Marked active again',
        'success'
      );
    } catch (err) {
      toast(err.response?.data?.message || 'Failed to update status', 'error');
    }
  };

  const handleDelete = async () => {
    if (!confirmDeleteId) return;
    setDeleting(true);
    try {
      await API.delete(`/listings/${confirmDeleteId}`);
      setItems((prev) => prev.filter((item) => item._id !== confirmDeleteId));
      setConfirmDeleteId(null);
      toast('Listing deleted', 'success');
    } catch (err) {
      toast(err.response?.data?.message || 'Failed to delete listing', 'error');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-end justify-between gap-3">
        <div>
          <h1 className="font-display font-extrabold text-2xl tracking-tight">
            {isMarket ? 'Marketplace' : 'Lost & Found'}
          </h1>
          <p className="text-sm mt-0.5" style={{ color: 'var(--ink-soft)' }}>
            {isMarket
              ? 'Pass down books, gadgets & hostel essentials'
              : 'Find misplaced IDs, keys, bottles & more'}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowModal(true)}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm uk-btn-accent shrink-0"
        >
          <Plus size={16} strokeWidth={2.5} />
          <span>{isMarket ? 'Sell item' : 'Report item'}</span>
        </button>
      </div>

      {/* Search + Sort Bar */}
      <div className="flex flex-col sm:flex-row gap-2">
        <div className="relative flex-1">
          <Search
            size={16}
            className="absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
            style={{ color: 'var(--ink-faint)' }}
          />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={
              isMarket
                ? 'Search drafter, headphones, books...'
                : 'Search ID card, keys, bottle, block...'
            }
            className="w-full pl-10 pr-8 py-2.5 text-sm uk-input"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch('')}
              aria-label="Clear search"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded"
              style={{ color: 'var(--ink-faint)' }}
            >
              <X size={14} />
            </button>
          )}
        </div>

        <div className="flex gap-2">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            aria-label="Filter by status"
            className="px-3 py-2.5 text-xs font-semibold uk-input"
          >
            <option value="ALL">All status</option>
            <option value="ACTIVE">Available</option>
            <option value="COMPLETED">{isMarket ? 'Sold' : 'Claimed'}</option>
          </select>

          {isMarket && (
            <select
              value={sort}
              onChange={(e) => setSort(e.target.value)}
              aria-label="Sort listings"
              className="px-3 py-2.5 text-xs font-semibold uk-input"
            >
              <option value="newest">Newest</option>
              <option value="price_asc">Price: Low–High</option>
              <option value="price_desc">Price: High–Low</option>
            </select>
          )}
        </div>
      </div>

      {/* Category Pills */}
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
        {['ALL', ...subTypes].map((tab) => {
          const active = filter === tab;
          return (
            <button
              key={tab}
              type="button"
              onClick={() => setFilter(tab)}
              className="px-3.5 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap border transition"
              style={{
                background: active ? 'var(--btn-dark)' : 'var(--surface)',
                color: active ? 'var(--btn-dark-text)' : 'var(--ink-soft)',
                borderColor: active ? 'var(--btn-dark)' : 'var(--border)',
              }}
            >
              {SUBTYPE_LABELS[tab] || tab}
            </button>
          );
        })}
      </div>

      {/* Subtle Campus Meetup Tip */}
      <div
        className="flex items-center gap-2 px-3.5 py-2.5 rounded-xl border text-xs"
        style={{
          background: 'var(--surface-muted)',
          borderColor: 'var(--border)',
          color: 'var(--ink-soft)',
        }}
      >
        <ShieldAlert size={14} className="shrink-0" style={{ color: 'var(--amber-ink)' }} />
        <span>
          {isMarket
            ? 'Meet in busy daytime campus spots like the library, canteen, or hostel lobby before paying.'
            : 'Verify ownership with a small detail (serial number, sticker, lockscreen) before handing over items.'}
        </span>
      </div>

      {/* Listings Grid */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="uk-card overflow-hidden">
              <div className="h-44 uk-skeleton" />
              <div className="p-4 space-y-2.5">
                <div className="h-4 w-2/3 rounded uk-skeleton" />
                <div className="h-3 w-full rounded uk-skeleton" />
                <div className="h-3 w-1/2 rounded uk-skeleton" />
              </div>
            </div>
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="uk-card p-10 text-center space-y-3">
          <div
            className="w-11 h-11 mx-auto rounded-full flex items-center justify-center"
            style={{ background: 'var(--accent-soft)', color: 'var(--accent)' }}
          >
            {isMarket ? <ShoppingBag size={20} /> : <SearchCheck size={20} />}
          </div>
          <div>
            <p className="font-display font-bold text-base">No listings match</p>
            <p className="text-xs mt-0.5" style={{ color: 'var(--ink-soft)' }}>
              {search || filter !== 'ALL' || statusFilter !== 'ALL'
                ? 'Try clearing your search or switching filters.'
                : isMarket
                  ? 'Got an old book or gadget lying around? List it here.'
                  : 'All clear — nothing lost or found posted right now.'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowModal(true)}
            className="px-4 py-2 text-xs uk-btn-primary"
          >
            {isMarket ? 'Post first item' : 'Post a report'}
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {items.map((item) => {
            const isOwner = normalizeId(item.createdBy) === myId;
            const isDone = item.status === 'COMPLETED';
            const imgs = item.images?.length ? item.images : item.image ? [item.image] : [];

            return (
              <article
                key={item._id}
                className={`uk-card overflow-hidden flex flex-col transition ${
                  isDone ? 'opacity-75' : ''
                }`}
              >
                {imgs.length > 0 && (
                  <div className="relative border-b" style={{ borderColor: 'var(--border)' }}>
                    <ImageCarousel images={imgs} heightClass="h-52" />
                    {isDone && (
                      <div className="absolute inset-0 bg-black/45 flex items-center justify-center pointer-events-none">
                        <span className="font-mono-num text-xs font-bold tracking-widest uppercase px-3 py-1 rounded-full bg-white text-[#1B1B18]">
                          {isMarket ? 'SOLD' : 'CLAIMED'}
                        </span>
                      </div>
                    )}
                  </div>
                )}

                <div className="p-4 flex-1 flex flex-col gap-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap mb-1.5">
                        <span
                          className="text-[10px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wide"
                          style={getBadgeStyle(item.subType)}
                        >
                          {SUBTYPE_LABELS[item.subType] || item.subType}
                        </span>
                        {imgs.length === 0 && isDone && (
                          <span
                            className="text-[10px] font-bold px-2 py-0.5 rounded-full uppercase"
                            style={{ background: 'var(--surface-muted)', color: 'var(--ink-soft)' }}
                          >
                            {isMarket ? 'SOLD' : 'CLAIMED'}
                          </span>
                        )}
                        <span
                          className="font-mono-num text-[11px]"
                          style={{ color: 'var(--ink-faint)' }}
                        >
                          {timeAgo(item.createdAt)}
                        </span>
                      </div>
                      <h3 className="font-display font-bold text-base leading-snug">
                        {item.title}
                      </h3>
                    </div>

                    {isMarket && (
                      <span
                        className="font-mono-num text-base font-bold shrink-0 px-2 py-0.5 rounded-lg"
                        style={
                          Number(item.price) === 0
                            ? { background: 'var(--sage-bg)', color: 'var(--sage-ink)' }
                            : { color: 'var(--ink)' }
                        }
                      >
                        {Number(item.price) === 0 ? 'FREE' : `₹${item.price}`}
                      </span>
                    )}
                  </div>

                  <p
                    className="text-sm leading-relaxed line-clamp-3 flex-1"
                    style={{ color: 'var(--ink-soft)' }}
                  >
                    {item.description}
                  </p>

                  {item.location && (
                    <div
                      className="flex items-center gap-1.5 text-xs"
                      style={{ color: 'var(--ink-faint)' }}
                    >
                      <MapPin size={13} className="shrink-0" />
                      <span className="truncate">{item.location}</span>
                    </div>
                  )}

                  {/* Footer */}
                  <div
                    className="pt-3 mt-1 border-t flex items-center justify-between gap-2"
                    style={{ borderColor: 'var(--border)' }}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <Avatar user={item.createdBy} size={28} />
                      <div className="min-w-0">
                        <p className="text-xs font-bold truncate leading-tight">
                          {item.createdBy?.name || 'Student'}
                        </p>
                        {studentMeta(item.createdBy) && (
                          <p
                            className="text-[10px] truncate"
                            style={{ color: 'var(--ink-faint)' }}
                          >
                            {studentMeta(item.createdBy)}
                          </p>
                        )}
                      </div>
                    </div>

                    {isOwner ? (
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleToggleStatus(item._id)}
                          className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition ${
                            isDone ? 'uk-btn-ghost' : 'uk-btn-primary'
                          }`}
                        >
                          <CheckCircle2 size={13} />
                          {isDone
                            ? 'Reopen'
                            : isMarket
                              ? 'Mark sold'
                              : 'Mark claimed'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(item._id)}
                          aria-label="Delete listing"
                          className="p-1.5 rounded-lg transition hover:bg-[var(--rose-bg)] hover:text-[var(--rose-ink)]"
                          style={{ color: 'var(--ink-faint)' }}
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onStartChat(item.createdBy._id, item._id)}
                        disabled={isDone}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs uk-btn-primary shrink-0"
                      >
                        <MessageCircle size={13} />
                        {isDone ? (isMarket ? 'Sold' : 'Claimed') : 'Chat'}
                      </button>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Create Listing Modal */}
      <Modal
        open={showModal}
        onClose={() => !submitting && setShowModal(false)}
        title={isMarket ? 'Sell an item' : 'Post Lost / Found report'}
        subtitle={
          isMarket
            ? 'Set price to 0 if you want to give it away for free.'
            : 'Include where you last saw or found it for faster replies.'
        }
      >
        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div className="grid grid-cols-2 gap-2">
            <div className="space-y-1">
              <label className="text-xs font-semibold" style={{ color: 'var(--ink-soft)' }}>
                Category
              </label>
              <select
                value={form.subType}
                onChange={(e) => setForm({ ...form, subType: e.target.value })}
                className="w-full p-2.5 text-sm uk-input"
              >
                {subTypes.map((st) => (
                  <option key={st} value={st}>
                    {SUBTYPE_LABELS[st] || st}
                  </option>
                ))}
              </select>
            </div>

            {isMarket && (
              <div className="space-y-1">
                <label className="text-xs font-semibold" style={{ color: 'var(--ink-soft)' }}>
                  Price (₹)
                </label>
                <input
                  type="number"
                  min="0"
                  placeholder="0 for free"
                  value={form.price}
                  onChange={(e) => setForm({ ...form, price: e.target.value })}
                  required
                  className="w-full p-2.5 text-sm font-mono-num uk-input"
                />
              </div>
            )}
          </div>

          <div className="space-y-1">
            <label className="text-xs font-semibold" style={{ color: 'var(--ink-soft)' }}>
              Title
            </label>
            <input
              placeholder={
                isMarket ? 'e.g. Engineering Drafter (barely used)' : 'e.g. Blue Milton bottle'
              }
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              required
              className="w-full p-2.5 text-sm uk-input"
            />
          </div>

          <div className="space-y-1">
            <label className="text-xs font-semibold" style={{ color: 'var(--ink-soft)' }}>
              {isMarket ? 'Pickup spot' : 'Location lost / found'}
            </label>
            <input
              placeholder={
                isMarket ? 'e.g. Hostel Block B, Gate 2' : 'e.g. Library 2nd Floor reading hall'
              }
              value={form.location}
              onChange={(e) => setForm({ ...form, location: e.target.value })}
              required={!isMarket}
              className="w-full p-2.5 text-sm uk-input"
            />
          </div>

          <div className="space-y-1">
            <label className="text-xs font-semibold" style={{ color: 'var(--ink-soft)' }}>
              Details
            </label>
            <textarea
              rows={3}
              placeholder="Condition, age, identifying marks, best time to meet..."
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              required
              className="w-full p-2.5 text-sm uk-input resize-none"
            />
          </div>

          {previews.length > 0 && (
            <div className="grid grid-cols-4 gap-2">
              {previews.map((p, idx) => (
                <div
                  key={`${p.file.name}-${idx}`}
                  className="relative aspect-square rounded-lg overflow-hidden border"
                  style={{ borderColor: 'var(--border)' }}
                >
                  <img src={p.url} alt="" className="w-full h-full object-cover" />
                  <button
                    type="button"
                    onClick={() =>
                      setForm((prev) => ({
                        ...prev,
                        images: prev.images.filter((_, i) => i !== idx),
                      }))
                    }
                    aria-label="Remove image"
                    className="absolute top-1 right-1 p-1 rounded-full bg-black/70 text-white"
                  >
                    <X size={11} />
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
              <ImagePlus size={15} />
              <span>
                {form.images.length > 0
                  ? `Add photos (${form.images.length}/10)`
                  : 'Add photos (up to 10)'}
              </span>
              <input
                type="file"
                accept="image/*"
                multiple
                className="hidden"
                onChange={(e) => {
                  const picked = Array.from(e.target.files || []);
                  setForm((prev) => ({
                    ...prev,
                    images: [...prev.images, ...picked].slice(0, 10),
                  }));
                  e.target.value = '';
                }}
              />
            </label>

            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2.5 text-sm uk-btn-accent"
            >
              {submitting ? 'Uploading...' : 'Publish'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={!!confirmDeleteId}
        title="Delete listing?"
        message="This will remove the listing permanently from UniKrew."
        confirmLabel="Delete"
        loading={deleting}
        onCancel={() => setConfirmDeleteId(null)}
        onConfirm={handleDelete}
      />
    </div>
  );
}
