import { useEffect, useState } from 'react';
import { Plus, Search, FileText, Download, X, UploadCloud } from 'lucide-react';
import API from '../api';
import ImageCarousel from '../components/ImageCarousel';

export default function Study() {
  const types = ['NOTES', 'PYQ', 'LAB', 'OTHER'];

  const [materials, setMaterials] = useState([]);
  const [filter, setFilter] = useState('ALL');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [form, setForm] = useState({
    title: '',
    subject: '',
    semester: '',
    type: 'NOTES',
    files: [],
  });

  const fetchMaterials = async () => {
    setLoading(true);
    try {
      const params = {};
      if (filter !== 'ALL') params.type = filter;
      if (search.trim()) params.q = search.trim();
      const { data } = await API.get('/study', { params });
      setMaterials(data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchMaterials();
    }, 300);
    return () => clearTimeout(timer);
  }, [filter, search]);

  const handleUpload = async (e) => {
    e.preventDefault();
    if (form.files.length === 0) return alert('Please select a PDF or image file');

    setSubmitting(true);
    try {
      const fd = new FormData();
      fd.append('title', form.title);
      fd.append('subject', form.subject);
      fd.append('semester', form.semester);
      fd.append('type', form.type);
      form.files.forEach((file) => fd.append('files', file));

      const { data } = await API.post('/study', fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setMaterials([data, ...materials]);
      setShowModal(false);
      setForm({ title: '', subject: '', semester: '', type: 'NOTES', files: [] });
    } catch (err) {
      alert(err.response?.data?.message || 'Upload failed');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDownload = async (item) => {
    window.open(item.fileUrl, '_blank', 'noopener,noreferrer');
    try {
      const { data } = await API.patch(`/study/${item._id}/download`);
      setMaterials((prev) =>
        prev.map((m) => (m._id === item._id ? { ...m, downloads: data.downloads } : m))
      );
    } catch (err) {
      console.error(err);
    }
  };

  return (
    <div className="space-y-4">
      {/* Header + Upload Button */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-bold">Study Material</h2>
          <p className="text-xs text-slate-400">Notes, PYQs & lab manuals from seniors</p>
        </div>
        <button
          onClick={() => setShowModal(true)}
          className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-sm font-semibold"
        >
          <Plus size={16} /> Upload
        </button>
      </div>

      {/* Search Bar */}
      <div className="relative">
        <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500" />
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search subject or title (e.g., DBMS, DSA)..."
          className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-slate-900 border border-slate-800 text-sm outline-none focus:border-indigo-500"
        />
      </div>

      {/* Filter Pills */}
      <div className="flex gap-2 overflow-x-auto pb-1">
        {['ALL', ...types].map((tab) => (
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

      {/* Materials List */}
      {loading ? (
        <p className="text-center text-slate-400 text-sm py-10">Loading notes...</p>
      ) : materials.length === 0 ? (
        <div className="text-center py-12 bg-slate-900/50 rounded-2xl border border-slate-800">
          <p className="text-slate-400 text-sm">No study material found.</p>
          <button onClick={() => setShowModal(true)} className="mt-2 text-indigo-400 text-sm font-semibold">
            Upload the first note →
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {materials.map((item) => (
            <div
              key={item._id}
              className="p-4 rounded-2xl bg-slate-900 border border-slate-800 space-y-3"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-3 min-w-0">
                  <div className="p-2.5 rounded-xl bg-indigo-500/15 text-indigo-400 shrink-0">
                    <FileText size={20} />
                  </div>
                  <div className="min-w-0">
                    <span className="inline-block text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-800 text-indigo-300 mb-1">
                      {item.type} • {item.semester}
                    </span>
                    <h3 className="font-bold text-sm leading-snug truncate">{item.title}</h3>
                    <p className="text-xs text-slate-400 mt-0.5">{item.subject}</p>
                  </div>
                </div>
              </div>

              {item.fileUrls?.length > 1 && (
                <div className="rounded-xl overflow-hidden">
                  <ImageCarousel images={item.fileUrls} heightClass="h-48" />
                </div>
              )}

              <div className="pt-2.5 border-t border-slate-800 flex items-center justify-between gap-2">
                <div className="text-xs min-w-0">
                  <p className="font-semibold text-slate-200 truncate">{item.uploadedBy?.name}</p>
                  <p className="text-slate-500 text-[11px]">
                    {item.downloads} {item.downloads === 1 ? 'download' : 'downloads'}
                  </p>
                </div>

                <button
                  onClick={() => handleDownload(item)}
                  className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-xs font-semibold shrink-0"
                >
                  <Download size={14} /> Download
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Upload Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-end sm:items-center justify-center p-4">
          <div className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-base">Upload Study Material</h3>
              <button onClick={() => setShowModal(false)} className="text-slate-400 hover:text-white">
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleUpload} className="space-y-3">
              <select
                value={form.type}
                onChange={(e) => setForm({ ...form, type: e.target.value })}
                className="w-full p-3 rounded-xl bg-slate-950 border border-slate-800 text-sm outline-none"
              >
                {types.map((t) => (
                  <option key={t} value={t}>{t}</option>
                ))}
              </select>

              <input
                placeholder="Title (e.g., Unit 1-3 DBMS Handwritten Notes)"
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                required
                className="w-full p-3 rounded-xl bg-slate-950 border border-slate-800 text-sm outline-none"
              />

              <div className="grid grid-cols-2 gap-2">
                <input
                  placeholder="Subject (e.g., DBMS)"
                  value={form.subject}
                  onChange={(e) => setForm({ ...form, subject: e.target.value })}
                  required
                  className="p-3 rounded-xl bg-slate-950 border border-slate-800 text-sm outline-none"
                />
                <input
                  placeholder="Semester (e.g., Sem 5)"
                  value={form.semester}
                  onChange={(e) => setForm({ ...form, semester: e.target.value })}
                  required
                  className="p-3 rounded-xl bg-slate-950 border border-slate-800 text-sm outline-none"
                />
              </div>

              <label className="flex items-center gap-2 p-3 rounded-xl bg-slate-950 border border-dashed border-slate-700 text-xs text-slate-400 cursor-pointer">
                <UploadCloud size={16} />
                <span className="truncate">
                  {form.files.length > 0
                    ? `${form.files.length} file(s) selected`
                    : 'Select PDF or up to 10 Images'}
                </span>
                <input
                  type="file"
                  accept=".pdf,image/*"
                  multiple
                  className="hidden"
                  onChange={(e) =>
                    setForm({ ...form, files: Array.from(e.target.files).slice(0, 10) })
                  }
                />
              </label>

              <button
                disabled={submitting}
                className="w-full py-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 font-semibold text-sm"
              >
                {submitting ? 'Uploading...' : 'Publish Material'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
