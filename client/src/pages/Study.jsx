import { useEffect, useMemo, useState } from 'react';
import {
  Plus,
  Search,
  FileText,
  Download,
  ExternalLink,
  Bookmark,
  X,
  UploadCloud,
  BookOpen,
} from 'lucide-react';
import API from '../api';
import Avatar from '../components/Avatar';
import ImageCarousel from '../components/ImageCarousel';
import Modal from '../components/Modal';
import { useToast } from '../components/Toast';
import { formatBytes, normalizeId, studentMeta, timeAgo } from '../utils/format';

const TYPE_LABELS = {
  ALL: 'All',
  NOTES: 'Notes',
  PYQ: 'PYQs',
  LAB: 'Lab',
  OTHER: 'Other',
};

const SEMESTERS = ['ALL', 'Sem 1', 'Sem 2', 'Sem 3', 'Sem 4', 'Sem 5', 'Sem 6', 'Sem 7', 'Sem 8'];

function getTypeStyle(type) {
  if (type === 'PYQ') return { background: 'var(--amber-bg)', color: 'var(--amber-ink)' };
  if (type === 'LAB') return { background: 'var(--blue-bg)', color: 'var(--blue-ink)' };
  if (type === 'NOTES') return { background: 'var(--sage-bg)', color: 'var(--sage-ink)' };
  return { background: 'var(--surface-muted)', color: 'var(--ink-soft)' };
}

function isImageUrl(url = '') {
  return /\.(png|jpe?g|webp|gif|bmp)(\?.*)?$/i.test(url) || url.includes('/image/upload/');
}

export default function Study({ user, onUpdateUser }) {
  const toast = useToast();
  const [materials, setMaterials] = useState([]);
  const [filter, setFilter] = useState('ALL');
  const [semester, setSemester] = useState('ALL');
  const [sort, setSort] = useState('newest');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [form, setForm] = useState({
    title: '',
    subject: '',
    semester: 'Sem 1',
    type: 'NOTES',
    files: [],
  });

  const savedSet = useMemo(
    () => new Set((user?.savedMaterials || []).map((id) => normalizeId(id))),
    [user?.savedMaterials]
  );

  const fetchMaterials = async () => {
    setLoading(true);
    try {
      const params = { sort };
      if (filter !== 'ALL') params.type = filter;
      if (semester !== 'ALL') params.semester = semester;
      if (search.trim()) params.q = search.trim();
      const { data } = await API.get('/study', { params });
      setMaterials(data);
    } catch {
      toast('Could not load study materials', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const timer = setTimeout(fetchMaterials, search ? 260 : 0);
    return () => clearTimeout(timer);
  }, [filter, semester, sort, search]);

  const handleUpload = async (e) => {
    e.preventDefault();
    if (form.files.length === 0) {
      toast('Select a PDF or image files first', 'error');
      return;
    }

    setSubmitting(true);
    try {
      const fd = new FormData();
      fd.append('title', form.title.trim());
      fd.append('subject', form.subject.trim());
      fd.append('semester', form.semester.trim());
      fd.append('type', form.type);
      form.files.forEach((file) => fd.append('files', file));

      const { data } = await API.post('/study', fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setMaterials((prev) => [data, ...prev]);
      setShowModal(false);
      setForm({ title: '', subject: '', semester: 'Sem 1', type: 'NOTES', files: [] });
      toast('Uploaded to Study Vault', 'success');
    } catch (err) {
      toast(err.response?.data?.message || 'Upload failed', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleOpen = async (item, urlOverride) => {
    const target = urlOverride || item.fileUrl;
    window.open(target, '_blank', 'noopener,noreferrer');
    try {
      const { data } = await API.patch(`/study/${item._id}/download`);
      setMaterials((prev) =>
        prev.map((m) => (m._id === item._id ? { ...m, downloads: data.downloads } : m))
      );
    } catch {
      // non-fatal
    }
  };

  const handleToggleSave = async (materialId) => {
    try {
      const { data } = await API.patch(`/study/${materialId}/save`);
      onUpdateUser?.({ ...user, savedMaterials: data.savedMaterials });
      toast(data.saved ? 'Saved to your profile' : 'Removed from saved', 'success');
    } catch {
      toast('Could not update bookmark', 'error');
    }
  };

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-end justify-between gap-3">
        <div>
          <h1 className="font-display font-extrabold text-2xl tracking-tight">Study Vault</h1>
          <p className="text-sm mt-0.5" style={{ color: 'var(--ink-soft)' }}>
            Handwritten notes, past papers & lab manuals from seniors
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowModal(true)}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm uk-btn-accent shrink-0"
        >
          <Plus size={16} strokeWidth={2.5} />
          <span>Upload</span>
        </button>
      </div>

      {/* Search & Filters */}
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
            placeholder="Search subject or topic (DBMS, DSA, OS)..."
            className="w-full pl-10 pr-8 py-2.5 text-sm uk-input"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch('')}
              aria-label="Clear search"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1"
              style={{ color: 'var(--ink-faint)' }}
            >
              <X size={14} />
            </button>
          )}
        </div>

        <div className="flex gap-2">
          <select
            value={semester}
            onChange={(e) => setSemester(e.target.value)}
            aria-label="Filter by semester"
            className="px-3 py-2.5 text-xs font-semibold uk-input"
          >
            {SEMESTERS.map((sem) => (
              <option key={sem} value={sem}>
                {sem === 'ALL' ? 'All sems' : sem}
              </option>
            ))}
          </select>

          <select
            value={sort}
            onChange={(e) => setSort(e.target.value)}
            aria-label="Sort study material"
            className="px-3 py-2.5 text-xs font-semibold uk-input"
          >
            <option value="newest">Newest</option>
            <option value="popular">Most downloaded</option>
          </select>
        </div>
      </div>

      {/* Type Pills */}
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
        {['ALL', 'NOTES', 'PYQ', 'LAB', 'OTHER'].map((tab) => {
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
              {TYPE_LABELS[tab]}
            </button>
          );
        })}
      </div>

      {/* Materials Grid */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="uk-card p-4 space-y-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl uk-skeleton" />
                <div className="flex-1 space-y-1.5">
                  <div className="h-3.5 w-3/4 rounded uk-skeleton" />
                  <div className="h-2.5 w-1/3 rounded uk-skeleton" />
                </div>
              </div>
              <div className="h-8 w-full rounded-lg uk-skeleton" />
            </div>
          ))}
        </div>
      ) : materials.length === 0 ? (
        <div className="uk-card p-10 text-center space-y-3">
          <div
            className="w-11 h-11 mx-auto rounded-full flex items-center justify-center"
            style={{ background: 'var(--sage-bg)', color: 'var(--sage-ink)' }}
          >
            <BookOpen size={20} />
          </div>
          <div>
            <p className="font-display font-bold text-base">No study material found</p>
            <p className="text-xs mt-0.5" style={{ color: 'var(--ink-soft)' }}>
              {search || filter !== 'ALL' || semester !== 'ALL'
                ? 'Try broadening your search or semester filter.'
                : 'Share your notes or past papers to help your batch!'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowModal(true)}
            className="px-4 py-2 text-xs uk-btn-primary"
          >
            Upload first note
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {materials.map((item) => {
            const saved = savedSet.has(item._id);
            const allUrls = item.fileUrls?.length ? item.fileUrls : [item.fileUrl];
            const showCarousel = allUrls.length > 1 && allUrls.every((u) => isImageUrl(u) && !u.toLowerCase().endsWith('.pdf'));

            return (
              <article key={item._id} className="uk-card p-4 flex flex-col gap-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-start gap-3 min-w-0">
                    <div
                      className="p-2.5 rounded-xl shrink-0"
                      style={getTypeStyle(item.type)}
                    >
                      <FileText size={20} />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap mb-1">
                        <span
                          className="text-[10px] font-bold px-2 py-0.5 rounded-full uppercase"
                          style={getTypeStyle(item.type)}
                        >
                          {TYPE_LABELS[item.type] || item.type}
                        </span>
                        <span
                          className="font-mono-num text-[10px] font-semibold px-2 py-0.5 rounded-full"
                          style={{ background: 'var(--surface-muted)', color: 'var(--ink-soft)' }}
                        >
                          {item.semester}
                        </span>
                        <span
                          className="font-mono-num text-[10px]"
                          style={{ color: 'var(--ink-faint)' }}
                        >
                          {timeAgo(item.createdAt)}
                        </span>
                      </div>
                      <h3 className="font-display font-bold text-[15px] leading-snug">
                        {item.title}
                      </h3>
                      <p className="text-xs font-medium mt-0.5" style={{ color: 'var(--ink-soft)' }}>
                        {item.subject}
                        {allUrls.length > 1 ? ` · ${allUrls.length} files` : ''}
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleToggleSave(item._id)}
                    aria-label={saved ? 'Remove bookmark' : 'Bookmark material'}
                    className="p-1.5 rounded-lg transition hover:bg-[var(--surface-muted)] shrink-0"
                    style={{ color: saved ? 'var(--accent)' : 'var(--ink-faint)' }}
                  >
                    <Bookmark size={16} fill={saved ? 'currentColor' : 'none'} />
                  </button>
                </div>

                {showCarousel && (
                  <div className="rounded-xl overflow-hidden border" style={{ borderColor: 'var(--border)' }}>
                    <ImageCarousel images={allUrls} heightClass="h-44" fit="cover" />
                  </div>
                )}

                {allUrls.length > 1 && !showCarousel && (
                  <div className="flex flex-wrap gap-1.5">
                    {allUrls.map((url, idx) => (
                      <button
                        key={url}
                        type="button"
                        onClick={() => handleOpen(item, url)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border text-[11px] font-semibold hover:bg-[var(--surface-muted)] transition"
                        style={{ borderColor: 'var(--border)', color: 'var(--ink-soft)' }}
                      >
                        <ExternalLink size={11} /> File {idx + 1}
                      </button>
                    ))}
                  </div>
                )}

                <div
                  className="pt-3 mt-auto border-t flex items-center justify-between gap-2"
                  style={{ borderColor: 'var(--border)' }}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <Avatar user={item.uploadedBy} size={26} />
                    <div className="min-w-0">
                      <p className="text-xs font-bold truncate leading-tight">
                        {item.uploadedBy?.name || 'Student'}
                      </p>
                      <p className="font-mono-num text-[10px]" style={{ color: 'var(--ink-faint)' }}>
                        {item.downloads} {item.downloads === 1 ? 'download' : 'downloads'}
                        {studentMeta(item.uploadedBy) ? ` · ${item.uploadedBy.year}` : ''}
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleOpen(item)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs uk-btn-primary shrink-0"
                  >
                    <Download size={13} />
                    <span>Open</span>
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Upload Modal */}
      <Modal
        open={showModal}
        onClose={() => !submitting && setShowModal(false)}
        title="Upload study material"
        subtitle="PDF or up to 10 images (10 MB max per file)."
      >
        <form onSubmit={handleUpload} className="space-y-3.5">
          <div className="grid grid-cols-2 gap-2">
            <div className="space-y-1">
              <label className="text-xs font-semibold" style={{ color: 'var(--ink-soft)' }}>
                Type
              </label>
              <select
                value={form.type}
                onChange={(e) => setForm({ ...form, type: e.target.value })}
                className="w-full p-2.5 text-sm uk-input"
              >
                <option value="NOTES">Notes</option>
                <option value="PYQ">PYQs</option>
                <option value="LAB">Lab manual</option>
                <option value="OTHER">Other</option>
              </select>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-semibold" style={{ color: 'var(--ink-soft)' }}>
                Semester
              </label>
              <select
                value={form.semester}
                onChange={(e) => setForm({ ...form, semester: e.target.value })}
                className="w-full p-2.5 text-sm uk-input"
              >
                {SEMESTERS.filter((s) => s !== 'ALL').map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-xs font-semibold" style={{ color: 'var(--ink-soft)' }}>
              Title
            </label>
            <input
              placeholder="e.g. Unit 1–3 DBMS handwritten notes"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              required
              className="w-full p-2.5 text-sm uk-input"
            />
          </div>

          <div className="space-y-1">
            <label className="text-xs font-semibold" style={{ color: 'var(--ink-soft)' }}>
              Subject
            </label>
            <input
              placeholder="e.g. DBMS, Operating Systems, Engineering Maths"
              value={form.subject}
              onChange={(e) => setForm({ ...form, subject: e.target.value })}
              required
              className="w-full p-2.5 text-sm uk-input"
            />
          </div>

          <label
            className="flex items-center justify-center gap-2 p-4 rounded-xl border border-dashed text-xs font-semibold cursor-pointer hover:bg-[var(--surface-muted)] transition"
            style={{ borderColor: 'var(--border-strong)', color: 'var(--ink-soft)' }}
          >
            <UploadCloud size={17} />
            <span>
              {form.files.length > 0
                ? `Add more files (${form.files.length}/10)`
                : 'Choose PDF or note photos'}
            </span>
            <input
              type="file"
              accept=".pdf,image/*"
              multiple
              className="hidden"
              onChange={(e) => {
                const picked = Array.from(e.target.files || []);
                setForm((prev) => ({
                  ...prev,
                  files: [...prev.files, ...picked].slice(0, 10),
                }));
                e.target.value = '';
              }}
            />
          </label>

          {form.files.length > 0 && (
            <div className="space-y-1.5 max-h-36 overflow-y-auto uk-scroll">
              {form.files.map((f, idx) => (
                <div
                  key={`${f.name}-${idx}`}
                  className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-xs border"
                  style={{ background: 'var(--surface-muted)', borderColor: 'var(--border)' }}
                >
                  <span className="truncate font-medium">{f.name}</span>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="font-mono-num" style={{ color: 'var(--ink-faint)' }}>
                      {formatBytes(f.size)}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setForm((prev) => ({
                          ...prev,
                          files: prev.files.filter((_, i) => i !== idx),
                        }))
                      }
                      aria-label="Remove file"
                      className="hover:text-[var(--rose-ink)]"
                    >
                      <X size={13} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting || form.files.length === 0}
            className="w-full py-2.5 text-sm uk-btn-accent"
          >
            {submitting ? 'Uploading...' : 'Publish to Study Vault'}
          </button>
        </form>
      </Modal>
    </div>
  );
}
