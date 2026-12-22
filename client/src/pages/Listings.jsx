import { useEffect, useState } from 'react';
import { Plus, MapPin, MessageCircle, CheckCircle2, X, ImagePlus } from 'lucide-react';
import API from '../api';
import ImageCarousel from '../components/ImageCarousel';


  export default function Listings({ category, user, onStartChat }) {

  const isMarket = category === 'BUY_SELL';
  const subTypes = isMarket
    ? ['BOOKS', 'ELECTRONICS', 'HOSTEL', 'OTHER']
    : ['LOST', 'FOUND'];

  const [items, setItems] = useState([]);
  const [filter, setFilter] = useState('ALL');
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [form, setForm] = useState({
    subType: subTypes[0],
    title: '',
    description: '',
    price: '',
    location: '',
    images: [],
  });

  const fetchItems = async () => {
    setLoading(true);
    try {
      const params = { category };
      if (filter !== 'ALL') params.subType = filter;
      const { data } = await API.get('/listings', { params });
      setItems(data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  // Reset filter & default subType when switching between Market and Lost & Found
  useEffect(() => {
    setFilter('ALL');
    setForm((prev) => ({ ...prev, subType: isMarket ? 'BOOKS' : 'LOST' }));
  }, [category]);

  useEffect(() => {
    fetchItems();
  }, [category, filter]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const fd = new FormData();
      fd.append('category', category);
      fd.append('subType', form.subType);
      fd.append('title', form.title);
      fd.append('description', form.description);
      if (isMarket) fd.append('price', form.price);
      fd.append('location', form.location);
      form.images.forEach((file) => fd.append('images', file));


      const { data } = await API.post('/listings', fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setItems([data, ...items]);
      setShowModal(false);
      setForm({
        subType: subTypes[0],
        title: '',
        description: '',
        price: '',
        location: '',
        images: [],
      });
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to post');
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleStatus = async (id) => {
    try {
      const { data } = await API.patch(`/listings/${id}/status`);
      setItems(items.map((item) => (item._id === id ? { ...item, status: data.status } : item)));
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to update status');
    }
  };

  return (
    <div className="space-y-4">
      {/* Header + Post Button */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-bold">{isMarket ? 'Campus Market' : 'Lost & Found'}</h2>
          <p className="text-xs text-slate-400">
            {isMarket ? 'Buy & sell with verified students' : 'Report lost or found items on campus'}
          </p>
        </div>
        <button
          onClick={() => setShowModal(true)}
          className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-sm font-semibold"
        >
          <Plus size={16} /> Post
        </button>
      </div>

      {/* Filter Pills */}
      <div className="flex gap-2 overflow-x-auto pb-1">
        {['ALL', ...subTypes].map((tab) => (
          <button
            key={tab}
            onClick={() => setFilter(tab)}
            className={`px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition ${
              filter === tab
                ? 'bg-indigo-600 text-white'
                : 'bg-slate-900 text-slate-400 border border-slate-800'
            }`}
          >
            {tab}
          </button>
        ))}
      </div>

      {/* Listings Feed */}
      {loading ? (
        <p className="text-center text-slate-400 text-sm py-10">Loading...</p>
      ) : items.length === 0 ? (
        <div className="text-center py-12 bg-slate-900/50 rounded-2xl border border-slate-800">
          <p className="text-slate-400 text-sm">No items posted yet.</p>
          <button onClick={() => setShowModal(true)} className="mt-2 text-indigo-400 text-sm font-semibold">
            Be the first to post →
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {items.map((item) => {
            const isOwner = item.createdBy?._id === user.id || item.createdBy?._id === user._id;
            const isDone = item.status === 'COMPLETED';
            return (
              <div key={item._id} className="rounded-2xl bg-slate-900 border border-slate-800 overflow-hidden">
                {item.image && (
                  <ImageCarousel images={item.images?.length ? item.images : item.image ? [item.image] : []} heightClass="h-52" />

                )}
                <div className="p-4 space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span
                        className={`inline-block text-[10px] font-bold px-2 py-0.5 rounded-full mb-1 ${
                          item.subType === 'LOST'
                            ? 'bg-red-500/20 text-red-300'
                            : item.subType === 'FOUND'
                            ? 'bg-emerald-500/20 text-emerald-300'
                            : 'bg-indigo-500/20 text-indigo-300'
                        }`}
                      >
                        {item.subType}
                      </span>
                      <h3 className="font-bold text-base leading-tight">{item.title}</h3>
                    </div>
                    {isMarket && (
                      <span className="text-lg font-extrabold text-emerald-400">₹{item.price}</span>
                    )}
                  </div>

                  <p className="text-sm text-slate-300">{item.description}</p>

                  {item.location && (
                    <div className="flex items-center gap-1 text-xs text-slate-400">
                      <MapPin size={13} /> {item.location}
                    </div>
                  )}

                  {/* Footer: Student Badge + Action */}
                  <div className="pt-3 mt-2 border-t border-slate-800 flex items-center justify-between">
                    <div className="text-xs">
                      <p className="font-semibold text-slate-200">{item.createdBy?.name}</p>
                      
                    </div>

                    {isOwner ? (
                      <button
                        onClick={() => handleToggleStatus(item._id)}
                        className={`flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-semibold ${
                          isDone
                            ? 'bg-emerald-500/20 text-emerald-300'
                            : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
                        }`}
                      >
                        <CheckCircle2 size={14} />
                        {isDone ? (isMarket ? 'Sold' : 'Claimed') : isMarket ? 'Mark Sold' : 'Mark Claimed'}
                      </button>
                    ) : (
                      <button
                        onClick={() => onStartChat(item.createdBy._id, item._id)}
                        disabled={isDone}
                        className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-40 text-xs font-semibold"
                      >
                        <MessageCircle size={14} /> {isDone ? (isMarket ? 'Sold' : 'Claimed') : 'Chat'}
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Create Listing Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-end sm:items-center justify-center p-4">
          <div className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-base">
                {isMarket ? 'Sell an Item' : 'Post Lost / Found Item'}
              </h3>
              <button onClick={() => setShowModal(false)} className="text-slate-400 hover:text-white">
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-3">
              <select
                value={form.subType}
                onChange={(e) => setForm({ ...form, subType: e.target.value })}
                className="w-full p-3 rounded-xl bg-slate-950 border border-slate-800 text-sm outline-none"
              >
                {subTypes.map((st) => (
                  <option key={st} value={st}>{st}</option>
                ))}
              </select>

              <input
                placeholder="Title (e.g., Engineering Drafter / Blue Water Bottle)"
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                required
                className="w-full p-3 rounded-xl bg-slate-950 border border-slate-800 text-sm outline-none"
              />

              {isMarket && (
                <input
                  type="number"
                  placeholder="Price in ₹"
                  value={form.price}
                  onChange={(e) => setForm({ ...form, price: e.target.value })}
                  required
                  className="w-full p-3 rounded-xl bg-slate-950 border border-slate-800 text-sm outline-none"
                />
              )}

              <input
                placeholder={isMarket ? 'Pickup Location (e.g., Hostel Block B)' : 'Where was it lost/found? (e.g., Library 2nd Floor)'}
                value={form.location}
                onChange={(e) => setForm({ ...form, location: e.target.value })}
                required={!isMarket}
                className="w-full p-3 rounded-xl bg-slate-950 border border-slate-800 text-sm outline-none"
              />

              <textarea
                rows={3}
                placeholder="Description / Specifications..."
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                required
                className="w-full p-3 rounded-xl bg-slate-950 border border-slate-800 text-sm outline-none"
              />

              <label className="flex items-center gap-2 p-3 rounded-xl bg-slate-950 border border-dashed border-slate-700 text-xs text-slate-400 cursor-pointer">
  <ImagePlus size={16} />
  <span>
    {form.images.length > 0
      ? `${form.images.length} photo(s) selected`
      : 'Upload Photos (up to 10 images)'}
  </span>
  <input
    type="file"
    accept="image/*"
    multiple
    className="hidden"
    onChange={(e) =>
      setForm({ ...form, images: Array.from(e.target.files).slice(0, 10) })
    }
  />
</label>


              <button
                disabled={submitting}
                className="w-full py-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 font-semibold text-sm"
              >
                {submitting ? 'Uploading...' : 'Publish Post'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
