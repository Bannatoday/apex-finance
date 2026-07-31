const mongoose = require('mongoose');

const testimonialSchema = new mongoose.Schema({
  name: {
    type: String,
    required: [true, 'Client name is required'],
    trim: true,
    maxlength: 100,
  },
  location: {
    type: String,
    trim: true,
    maxlength: 100,
    default: '',
  },
  loanType: {
    type: String,
    trim: true,
    maxlength: 100,
    default: '',
  },
  title: {
    type: String,
    trim: true,
    maxlength: 200,
    default: '',
  },
  videoUrl: {
    type: String,
    required: [true, 'Video file is required'],
  },
  isActive: {
    type: Boolean,
    default: true,
  },
  order: {
    type: Number,
    default: 0,
  },
}, {
  timestamps: true,
});

// Index for public queries — active testimonials sorted by order
testimonialSchema.index({ isActive: 1, order: 1 });

module.exports = mongoose.model('Testimonial', testimonialSchema);
