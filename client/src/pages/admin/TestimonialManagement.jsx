import { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { HiPlus, HiTrash, HiPencil, HiX, HiEye, HiEyeOff, HiArrowUp, HiArrowDown, HiUpload, HiVideoCamera, HiCheck } from 'react-icons/hi';
import api from '../../api';

const fadeInUp = { hidden: { opacity: 0, y: 20 }, visible: { opacity: 1, y: 0, transition: { duration: 0.4 } } };
const stagger = { hidden: {}, visible: { transition: { staggerChildren: 0.08 } } };

const API_BASE = import.meta.env.VITE_API_URL?.replace('/api', '') || '';
const CHUNK_SIZE = 4 * 1024 * 1024; // 4MB chunks for resilient high-latency uploads

const formatMB = (bytes) => (bytes / (1024 * 1024)).toFixed(1);

export default function TestimonialManagement() {
  const [testimonials, setTestimonials] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState(null);
  const [saving, setSaving] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploadStats, setUploadStats] = useState(null);
  const [dragFile, setDragFile] = useState(null);
  const fileInputRef = useRef(null);

  // Form state
  const [form, setForm] = useState({ name: '', location: '', loanType: '', title: '' });
  const [videoFile, setVideoFile] = useState(null);
  const [videoPreview, setVideoPreview] = useState(null);

  const fetchTestimonials = async () => {
    try {
      const res = await api.get('/testimonials');
      setTestimonials(res.data);
    } catch (err) {
      console.error('Failed to fetch testimonials:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchTestimonials(); }, []);

  const resetForm = () => {
    setForm({ name: '', location: '', loanType: '', title: '' });
    setVideoFile(null);
    setVideoPreview(null);
    setEditing(null);
    setUploadProgress(0);
    setUploadStats(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const openCreateModal = () => {
    resetForm();
    setShowModal(true);
  };

  const openEditModal = (t) => {
    setEditing(t);
    setForm({ name: t.name, location: t.location || '', loanType: t.loanType || '', title: t.title || '' });
    setVideoFile(null);
    setVideoPreview(null);
    setUploadProgress(0);
    setUploadStats(null);
    setShowModal(true);
  };

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (file) {
      setVideoFile(file);
      setVideoPreview(URL.createObjectURL(file));
    }
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setDragFile(null);
    const file = e.dataTransfer.files?.[0];
    if (file && file.type.startsWith('video/')) {
      setVideoFile(file);
      setVideoPreview(URL.createObjectURL(file));
    }
  };

  const uploadVideoInChunks = async (file) => {
    const totalChunks = Math.ceil(file.size / CHUNK_SIZE);
    const uploadId = `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
    const startTime = Date.now();

    for (let idx = 0; idx < totalChunks; idx++) {
      const start = idx * CHUNK_SIZE;
      const end = Math.min(start + CHUNK_SIZE, file.size);
      const blob = file.slice(start, end);

      let attempt = 0;
      while (true) {
        try {
          const fd = new FormData();
          fd.append('uploadId', uploadId);
          fd.append('chunkIndex', String(idx));
          fd.append('totalChunks', String(totalChunks));
          fd.append('originalName', file.name);
          fd.append('mimeType', file.type || 'video/mp4');
          fd.append('totalSize', String(file.size));
          if (idx === totalChunks - 1) {
            fd.append('name', form.name);
            fd.append('location', form.location);
            fd.append('loanType', form.loanType);
            fd.append('title', form.title);
            if (editing) fd.append('editingId', editing._id);
          }
          fd.append('chunk', blob, file.name);

          await api.post('/testimonials/chunk', fd, {
            headers: { 'Content-Type': 'multipart/form-data' },
            onUploadProgress: (progressEvent) => {
              const chunkTotal = progressEvent.total || (end - start);
              const chunkLoaded = Math.min(progressEvent.loaded, chunkTotal);
              const totalLoaded = start + (end - start) * (chunkLoaded / chunkTotal);
              const pct = Math.min(100, Math.round((totalLoaded * 100) / file.size));
              const elapsedSec = Math.max(0.5, (Date.now() - startTime) / 1000);
              const speedBps = totalLoaded / elapsedSec;
              const remainingSec = speedBps > 0 ? Math.max(0, Math.round((file.size - totalLoaded) / speedBps)) : 0;

              setUploadProgress(pct);
              setUploadStats({
                loadedBytes: totalLoaded,
                totalBytes: file.size,
                speedBps,
                etaSeconds: remainingSec,
                chunkLabel: `Part ${idx + 1}/${totalChunks}`,
              });
            },
          });
          break;
        } catch (err) {
          attempt++;
          const status = err.response?.status;
          if (attempt >= 3 || (status && status >= 400 && status < 500)) {
            throw err;
          }
          await new Promise((r) => setTimeout(r, 1000 * attempt));
        }
      }
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!editing && !videoFile) return;

    setSaving(true);
    setUploadProgress(0);
    setUploadStats(null);

    try {
      if (videoFile) {
        await uploadVideoInChunks(videoFile);
      } else {
        const fd = new FormData();
        fd.append('name', form.name);
        fd.append('location', form.location);
        fd.append('loanType', form.loanType);
        fd.append('title', form.title);
        await api.put(`/testimonials/${editing._id}`, fd, {
          headers: { 'Content-Type': 'multipart/form-data' },
        });
      }

      setShowModal(false);
      resetForm();
      fetchTestimonials();
    } catch (err) {
      console.error('Failed to save testimonial:', err);
      alert(err.response?.data?.message || 'Failed to save testimonial.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Are you sure you want to delete this testimonial? The video will be permanently removed.')) return;
    try {
      await api.delete(`/testimonials/${id}`);
      fetchTestimonials();
    } catch (err) {
      console.error('Failed to delete:', err);
    }
  };

  const handleToggleActive = async (t) => {
    try {
      const fd = new FormData();
      fd.append('isActive', (!t.isActive).toString());
      await api.put(`/testimonials/${t._id}`, fd, { headers: { 'Content-Type': 'multipart/form-data' } });
      fetchTestimonials();
    } catch (err) {
      console.error('Failed to toggle:', err);
    }
  };

  const handleReorder = async (index, direction) => {
    const items = [...testimonials];
    const swapIdx = index + direction;
    if (swapIdx < 0 || swapIdx >= items.length) return;

    [items[index], items[swapIdx]] = [items[swapIdx], items[index]];
    setTestimonials(items);

    try {
      await api.put('/testimonials/reorder', { orderedIds: items.map(t => t._id) });
    } catch (err) {
      console.error('Failed to reorder:', err);
      fetchTestimonials();
    }
  };

  const getVideoSrc = (videoUrl) => {
    if (!videoUrl) return '';
    return `${API_BASE}/${videoUrl}`;
  };

  if (loading) {
    return (
      <div className="space-y-6">
        {[1, 2, 3].map(i => <div key={i} className="h-48 skeleton rounded-xl" />)}
      </div>
    );
  }

  return (
    <div>
      {/* Header */}
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-2xl font-heading font-bold text-dark">Video Testimonials</h1>
          <p className="text-muted text-sm mt-1">{testimonials.length} testimonial{testimonials.length !== 1 ? 's' : ''} total</p>
        </div>
        <button
          onClick={openCreateModal}
          className="flex items-center gap-2 px-5 py-2.5 bg-primary text-white rounded-lg font-medium text-sm hover:bg-primary-dark transition-colors shadow-sm"
        >
          <HiPlus className="w-5 h-5" /> Add Testimonial
        </button>
      </div>

      {/* Testimonials Grid */}
      {testimonials.length === 0 ? (
        <div className="text-center py-20">
          <HiVideoCamera className="w-16 h-16 text-gray-300 mx-auto mb-4" />
          <h3 className="text-lg font-semibold text-dark mb-2">No Testimonials Yet</h3>
          <p className="text-muted mb-6">Upload your first video testimonial to get started.</p>
          <button onClick={openCreateModal} className="px-5 py-2.5 bg-primary text-white rounded-lg font-medium text-sm hover:bg-primary-dark transition-colors">
            <HiPlus className="w-4 h-4 inline mr-1" /> Add Testimonial
          </button>
        </div>
      ) : (
        <motion.div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6" initial="hidden" animate="visible" variants={stagger}>
          {testimonials.map((t, idx) => (
            <motion.div
              key={t._id}
              variants={fadeInUp}
              className={`bg-white rounded-xl overflow-hidden shadow-sm border transition-all duration-300 hover:shadow-lg ${
                t.isActive ? 'border-gray-100' : 'border-red-200 opacity-70'
              }`}
            >
              {/* Video Preview */}
              <div className="relative aspect-video bg-gray-900">
                <video
                  src={getVideoSrc(t.videoUrl)}
                  className="absolute inset-0 w-full h-full object-cover"
                  preload="metadata"
                  muted
                  playsInline
                  onMouseOver={(e) => e.target.play()}
                  onMouseOut={(e) => { e.target.pause(); e.target.currentTime = 0; }}
                />
                {!t.isActive && (
                  <div className="absolute top-2 left-2 bg-red-500 text-white text-[10px] font-bold px-2 py-0.5 rounded">
                    HIDDEN
                  </div>
                )}
                <div className="absolute top-2 right-2 bg-black/60 text-white text-[10px] font-medium px-2 py-0.5 rounded">
                  #{idx + 1}
                </div>
              </div>

              {/* Info */}
              <div className="p-4">
                <h3 className="font-semibold text-dark text-sm truncate">{t.name}</h3>
                {t.location && <p className="text-muted text-xs mt-0.5">{t.location}</p>}
                {t.loanType && <p className="text-primary text-xs font-medium mt-1">{t.loanType}</p>}
                {t.title && <p className="text-muted text-xs mt-1 line-clamp-2">{t.title}</p>}

                {/* Actions */}
                <div className="flex items-center gap-1.5 mt-4 pt-3 border-t border-gray-100">
                  <button
                    onClick={() => handleReorder(idx, -1)}
                    disabled={idx === 0}
                    className="p-1.5 rounded-lg text-gray-400 hover:text-dark hover:bg-gray-100 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
                    title="Move up"
                  >
                    <HiArrowUp className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => handleReorder(idx, 1)}
                    disabled={idx === testimonials.length - 1}
                    className="p-1.5 rounded-lg text-gray-400 hover:text-dark hover:bg-gray-100 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
                    title="Move down"
                  >
                    <HiArrowDown className="w-4 h-4" />
                  </button>
                  <div className="flex-1" />
                  <button
                    onClick={() => handleToggleActive(t)}
                    className={`p-1.5 rounded-lg transition-colors ${
                      t.isActive ? 'text-green-500 hover:bg-green-50' : 'text-gray-400 hover:bg-gray-100'
                    }`}
                    title={t.isActive ? 'Hide from website' : 'Show on website'}
                  >
                    {t.isActive ? <HiEye className="w-4 h-4" /> : <HiEyeOff className="w-4 h-4" />}
                  </button>
                  <button
                    onClick={() => openEditModal(t)}
                    className="p-1.5 rounded-lg text-gray-400 hover:text-blue-600 hover:bg-blue-50 transition-colors"
                    title="Edit"
                  >
                    <HiPencil className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => handleDelete(t._id)}
                    className="p-1.5 rounded-lg text-gray-400 hover:text-red-600 hover:bg-red-50 transition-colors"
                    title="Delete"
                  >
                    <HiTrash className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </motion.div>
          ))}
        </motion.div>
      )}

      {/* Create/Edit Modal */}
      <AnimatePresence>
        {showModal && (
          <motion.div
            className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => { if (!saving) { setShowModal(false); resetForm(); } }}
          >
            <motion.div
              className="bg-white rounded-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto shadow-2xl"
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between p-6 border-b border-gray-100">
                <h2 className="text-lg font-heading font-bold text-dark">
                  {editing ? 'Edit Testimonial' : 'Add Testimonial'}
                </h2>
                <button
                  onClick={() => { if (!saving) { setShowModal(false); resetForm(); } }}
                  className="p-2 rounded-lg text-gray-400 hover:text-dark hover:bg-gray-100 transition-colors"
                >
                  <HiX className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleSubmit} className="p-6 space-y-5">
                {/* Video Upload */}
                <div>
                  <label className="block text-sm font-medium text-dark mb-2">
                    Video {!editing && <span className="text-red-500">*</span>}
                  </label>
                  <div
                    className={`relative border-2 border-dashed rounded-xl p-6 text-center transition-colors ${
                      dragFile ? 'border-primary bg-primary/5' : 'border-gray-200 hover:border-primary/50'
                    }`}
                    onDragOver={(e) => { e.preventDefault(); setDragFile(true); }}
                    onDragLeave={() => setDragFile(false)}
                    onDrop={handleDrop}
                    onClick={() => fileInputRef.current?.click()}
                  >
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="video/mp4,video/webm,video/quicktime"
                      onChange={handleFileChange}
                      className="hidden"
                    />
                    {videoPreview ? (
                      <div className="space-y-3">
                        <video src={videoPreview} className="w-full rounded-lg max-h-40 object-cover" muted preload="metadata" />
                        <p className="text-xs text-muted">{videoFile?.name} ({(videoFile?.size / (1024 * 1024)).toFixed(1)} MB)</p>
                        <button
                          type="button"
                          onClick={(e) => { e.stopPropagation(); setVideoFile(null); setVideoPreview(null); if (fileInputRef.current) fileInputRef.current.value = ''; }}
                          className="text-xs text-red-500 hover:underline"
                        >
                          Remove
                        </button>
                      </div>
                    ) : editing ? (
                      <div className="space-y-2">
                        <video src={getVideoSrc(editing.videoUrl)} className="w-full rounded-lg max-h-40 object-cover" muted preload="metadata" />
                        <p className="text-xs text-muted">Current video — click or drop to replace</p>
                      </div>
                    ) : (
                      <div className="space-y-2 cursor-pointer">
                        <HiUpload className="w-10 h-10 text-gray-300 mx-auto" />
                        <p className="text-sm text-muted">Click or drag & drop a video file</p>
                        <p className="text-xs text-gray-400">MP4, WebM, or MOV — max 100MB</p>
                      </div>
                    )}
                  </div>
                </div>

                {/* Name */}
                <div>
                  <label className="block text-sm font-medium text-dark mb-1">Client Name <span className="text-red-500">*</span></label>
                  <input
                    type="text"
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    required
                    maxLength={100}
                    placeholder="e.g. James Rodriguez"
                    className="w-full px-4 py-2.5 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-colors"
                  />
                </div>

                {/* Location */}
                <div>
                  <label className="block text-sm font-medium text-dark mb-1">Location</label>
                  <input
                    type="text"
                    value={form.location}
                    onChange={(e) => setForm({ ...form, location: e.target.value })}
                    maxLength={100}
                    placeholder="e.g. Miami, FL"
                    className="w-full px-4 py-2.5 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-colors"
                  />
                </div>

                {/* Loan Type */}
                <div>
                  <label className="block text-sm font-medium text-dark mb-1">Loan Type</label>
                  <input
                    type="text"
                    value={form.loanType}
                    onChange={(e) => setForm({ ...form, loanType: e.target.value })}
                    maxLength={100}
                    placeholder="e.g. Business Loan"
                    className="w-full px-4 py-2.5 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-colors"
                  />
                </div>

                {/* Title */}
                <div>
                  <label className="block text-sm font-medium text-dark mb-1">Title / Quote</label>
                  <input
                    type="text"
                    value={form.title}
                    onChange={(e) => setForm({ ...form, title: e.target.value })}
                    maxLength={200}
                    placeholder="e.g. How Apex Finance helped me fund my restaurant"
                    className="w-full px-4 py-2.5 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-colors"
                  />
                </div>

                {/* Upload Progress */}
                {saving && uploadProgress > 0 && (
                  <div className="space-y-1.5">
                    <div className="flex justify-between text-xs text-muted">
                      <span>
                        {uploadStats
                          ? `${uploadStats.chunkLabel} • ${formatMB(uploadStats.loadedBytes)} / ${formatMB(uploadStats.totalBytes)} MB (${formatMB(uploadStats.speedBps)} MB/s)`
                          : 'Uploading...'}
                      </span>
                      <span>
                        {uploadStats && uploadStats.etaSeconds > 0 && uploadProgress < 100
                          ? `~${uploadStats.etaSeconds}s left • ${uploadProgress}%`
                          : `${uploadProgress}%`}
                      </span>
                    </div>
                    <div className="h-2 bg-gray-100 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-primary rounded-full transition-all duration-300"
                        style={{ width: `${uploadProgress}%` }}
                      />
                    </div>
                  </div>
                )}

                {/* Actions */}
                <div className="flex gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => { setShowModal(false); resetForm(); }}
                    disabled={saving}
                    className="flex-1 px-4 py-2.5 border border-gray-200 rounded-lg text-sm font-medium text-dark hover:bg-gray-50 transition-colors disabled:opacity-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={saving || (!editing && !videoFile)}
                    className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 bg-primary text-white rounded-lg text-sm font-medium hover:bg-primary-dark transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {saving ? (
                      <>
                        <svg className="animate-spin w-4 h-4" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" /><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z" /></svg>
                        {uploadProgress < 100 ? 'Uploading...' : 'Saving...'}
                      </>
                    ) : (
                      <>
                        <HiCheck className="w-4 h-4" />
                        {editing ? 'Update' : 'Add Testimonial'}
                      </>
                    )}
                  </button>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
