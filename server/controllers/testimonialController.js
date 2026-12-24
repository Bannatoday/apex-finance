const Testimonial = require('../models/Testimonial');
const fs = require('fs');
const path = require('path');
const { testimonialsDir } = require('../middleware/upload');

const MAX_VIDEO_BYTES = 100 * 1024 * 1024;
const ALLOWED_VIDEO_MIMES = ['video/mp4', 'video/webm', 'video/quicktime'];
const ALLOWED_VIDEO_EXTS = ['.mp4', '.webm', '.mov'];

const cleanupStaleChunks = async () => {
  try {
    const entries = await fs.promises.readdir(testimonialsDir);
    const cutoff = Date.now() - 2 * 60 * 60 * 1000;
    await Promise.all(
      entries
        .filter((f) => f.startsWith('.tmp-'))
        .map(async (f) => {
          const full = path.join(testimonialsDir, f);
          const st = await fs.promises.stat(full).catch(() => null);
          if (st && st.mtimeMs < cutoff) {
            await fs.promises.unlink(full).catch(() => {});
          }
        })
    );
  } catch {
    // Non-fatal cleanup
  }
};

// Helper to delete a video file from disk
const deleteVideoFile = (videoUrl) => {
  if (!videoUrl) return;
  const filePath = path.join(__dirname, '..', videoUrl);
  if (fs.existsSync(filePath)) {
    fs.unlinkSync(filePath);
  }
};

// GET /api/testimonials/public — active testimonials sorted by order
exports.getActiveTestimonials = async (req, res) => {
  try {
    const testimonials = await Testimonial.find({ isActive: true })
      .sort({ order: 1, createdAt: -1 })
      .select('name location loanType title videoUrl order');
    res.json(testimonials);
  } catch (err) {
    console.error('Error fetching public testimonials:', err);
    res.status(500).json({ message: 'Failed to fetch testimonials.' });
  }
};

// GET /api/testimonials — all testimonials (admin)
exports.getAllTestimonials = async (req, res) => {
  try {
    const testimonials = await Testimonial.find()
      .sort({ order: 1, createdAt: -1 });
    res.json(testimonials);
  } catch (err) {
    console.error('Error fetching testimonials:', err);
    res.status(500).json({ message: 'Failed to fetch testimonials.' });
  }
};

// POST /api/testimonials — create testimonial with video upload (admin)
exports.createTestimonial = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ message: 'Video file is required.' });
    }

    const { name, location, loanType, title } = req.body;

    if (!name || !name.trim()) {
      // Clean up uploaded file if validation fails
      deleteVideoFile(`uploads/testimonials/${req.file.filename}`);
      return res.status(400).json({ message: 'Client name is required.' });
    }

    // Determine order — place new testimonial at the end
    const maxOrder = await Testimonial.findOne().sort({ order: -1 }).select('order');
    const newOrder = maxOrder ? maxOrder.order + 1 : 0;

    const testimonial = new Testimonial({
      name: name.trim(),
      location: location?.trim() || '',
      loanType: loanType?.trim() || '',
      title: title?.trim() || '',
      videoUrl: `uploads/testimonials/${req.file.filename}`,
      order: newOrder,
    });

    await testimonial.save();
    res.status(201).json(testimonial);
  } catch (err) {
    console.error('Error creating testimonial:', err);
    // Clean up file on error
    if (req.file) {
      deleteVideoFile(`uploads/testimonials/${req.file.filename}`);
    }
    res.status(500).json({ message: 'Failed to create testimonial.' });
  }
};

// PUT /api/testimonials/:id — update testimonial metadata, optionally replace video (admin)
exports.updateTestimonial = async (req, res) => {
  try {
    const testimonial = await Testimonial.findById(req.params.id);
    if (!testimonial) {
      if (req.file) deleteVideoFile(`uploads/testimonials/${req.file.filename}`);
      return res.status(404).json({ message: 'Testimonial not found.' });
    }

    const { name, location, loanType, title, isActive } = req.body;

    if (name !== undefined) testimonial.name = name.trim();
    if (location !== undefined) testimonial.location = location.trim();
    if (loanType !== undefined) testimonial.loanType = loanType.trim();
    if (title !== undefined) testimonial.title = title.trim();
    if (isActive !== undefined) testimonial.isActive = isActive === 'true' || isActive === true;

    // If a new video was uploaded, replace the old one
    if (req.file) {
      deleteVideoFile(testimonial.videoUrl);
      testimonial.videoUrl = `uploads/testimonials/${req.file.filename}`;
    }

    await testimonial.save();
    res.json(testimonial);
  } catch (err) {
    console.error('Error updating testimonial:', err);
    if (req.file) deleteVideoFile(`uploads/testimonials/${req.file.filename}`);
    res.status(500).json({ message: 'Failed to update testimonial.' });
  }
};

// DELETE /api/testimonials/:id — delete testimonial and its video file (admin)
exports.deleteTestimonial = async (req, res) => {
  try {
    const testimonial = await Testimonial.findById(req.params.id);
    if (!testimonial) {
      return res.status(404).json({ message: 'Testimonial not found.' });
    }

    // Delete video file from disk
    deleteVideoFile(testimonial.videoUrl);

    await Testimonial.findByIdAndDelete(req.params.id);
    res.json({ message: 'Testimonial deleted successfully.' });
  } catch (err) {
    console.error('Error deleting testimonial:', err);
    res.status(500).json({ message: 'Failed to delete testimonial.' });
  }
};

// PUT /api/testimonials/reorder — bulk update order (admin)
exports.reorderTestimonials = async (req, res) => {
  try {
    const { orderedIds } = req.body;

    if (!Array.isArray(orderedIds) || orderedIds.length === 0) {
      return res.status(400).json({ message: 'orderedIds array is required.' });
    }

    const bulkOps = orderedIds.map((id, index) => ({
      updateOne: {
        filter: { _id: id },
        update: { order: index },
      }
    }));

    await Testimonial.bulkWrite(bulkOps);
    res.json({ message: 'Testimonials reordered successfully.' });
  } catch (err) {
    console.error('Error reordering testimonials:', err);
    res.status(500).json({ message: 'Failed to reorder testimonials.' });
  }
};

// POST /api/testimonials/chunk — chunked video upload for create or edit (admin)
exports.uploadTestimonialChunk = async (req, res) => {
  const { uploadId, chunkIndex, totalChunks, originalName, mimeType, totalSize, name, location, loanType, title, editingId } = req.body;
  const idx = Number(chunkIndex);
  const total = Number(totalChunks);
  const declaredSize = Number(totalSize);

  if (!req.file) {
    return res.status(400).json({ message: 'Chunk file is required.' });
  }
  if (!uploadId || !/^[a-zA-Z0-9_-]{8,64}$/.test(uploadId)) {
    return res.status(400).json({ message: 'Invalid uploadId.' });
  }
  if (!Number.isInteger(idx) || !Number.isInteger(total) || total < 1 || total > 50 || idx < 0 || idx >= total) {
    return res.status(400).json({ message: 'Invalid chunk index or count.' });
  }
  if (!Number.isFinite(declaredSize) || declaredSize <= 0 || declaredSize > MAX_VIDEO_BYTES) {
    return res.status(400).json({ message: 'File size too large. Maximum size is 100MB.' });
  }

  const ext = path.extname(originalName || '').toLowerCase() || '.mp4';
  if (!ALLOWED_VIDEO_MIMES.includes(mimeType) || !ALLOWED_VIDEO_EXTS.includes(ext)) {
    return res.status(400).json({ message: 'Invalid file type. Only MP4, WebM, and MOV video files are allowed.' });
  }

  const tempPath = path.join(testimonialsDir, `.tmp-${uploadId}`);

  try {
    if (idx === 0) {
      cleanupStaleChunks();
      await fs.promises.writeFile(tempPath, req.file.buffer);
    } else {
      const stat = await fs.promises.stat(tempPath).catch(() => null);
      if (!stat) {
        return res.status(400).json({ message: 'Upload session expired or missing. Please retry.' });
      }
      if (stat.size + req.file.buffer.length > MAX_VIDEO_BYTES) {
        await fs.promises.unlink(tempPath).catch(() => {});
        return res.status(400).json({ message: 'File size too large. Maximum size is 100MB.' });
      }
      await fs.promises.appendFile(tempPath, req.file.buffer);
    }

    if (idx < total - 1) {
      return res.json({ received: idx + 1, totalChunks: total, completed: false });
    }

    // Final chunk received — finalize file and save record
    const finalName = `testimonial-${Date.now()}-${Math.round(Math.random() * 1E9)}${ext}`;
    const finalPath = path.join(testimonialsDir, finalName);
    await fs.promises.rename(tempPath, finalPath);
    const videoRelPath = `uploads/testimonials/${finalName}`;

    if (editingId) {
      const testimonial = await Testimonial.findById(editingId);
      if (!testimonial) {
        deleteVideoFile(videoRelPath);
        return res.status(404).json({ message: 'Testimonial not found.' });
      }
      if (name !== undefined) testimonial.name = name.trim();
      if (location !== undefined) testimonial.location = location.trim();
      if (loanType !== undefined) testimonial.loanType = loanType.trim();
      if (title !== undefined) testimonial.title = title.trim();
      deleteVideoFile(testimonial.videoUrl);
      testimonial.videoUrl = videoRelPath;
      await testimonial.save();
      return res.json({ completed: true, testimonial });
    }

    if (!name || !name.trim()) {
      deleteVideoFile(videoRelPath);
      return res.status(400).json({ message: 'Client name is required.' });
    }

    const maxOrder = await Testimonial.findOne().sort({ order: -1 }).select('order');
    const newOrder = maxOrder ? maxOrder.order + 1 : 0;

    const testimonial = new Testimonial({
      name: name.trim(),
      location: location?.trim() || '',
      loanType: loanType?.trim() || '',
      title: title?.trim() || '',
      videoUrl: videoRelPath,
      order: newOrder,
    });

    await testimonial.save();
    return res.status(201).json({ completed: true, testimonial });
  } catch (err) {
    console.error('Error in chunked testimonial upload:', err);
    await fs.promises.unlink(tempPath).catch(() => {});
    return res.status(500).json({ message: 'Failed to upload video chunk.' });
  }
};
