const express = require('express');
const router = express.Router();
const testimonialController = require('../controllers/testimonialController');
const auth = require('../middleware/auth');
const { testimonialVideoUpload, testimonialChunkUpload } = require('../middleware/upload');

// Public route
router.get('/public', testimonialController.getActiveTestimonials);

// Admin routes (auth protected)
router.get('/', auth, testimonialController.getAllTestimonials);
router.post('/chunk', auth, testimonialChunkUpload, testimonialController.uploadTestimonialChunk);
router.post('/', auth, testimonialVideoUpload, testimonialController.createTestimonial);
router.put('/reorder', auth, testimonialController.reorderTestimonials);
router.put('/:id', auth, testimonialVideoUpload, testimonialController.updateTestimonial);
router.delete('/:id', auth, testimonialController.deleteTestimonial);

module.exports = router;
