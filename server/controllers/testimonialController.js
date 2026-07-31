const Testimonial = require('../models/Testimonial');
const fs = require('fs');
const path = require('path');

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
