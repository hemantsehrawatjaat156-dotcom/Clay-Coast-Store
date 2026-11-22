const mongoose = require('mongoose');

const categorySchema = new mongoose.Schema(
  {
    name: { type: String, required: [true, 'Category name is required'], unique: true, trim: true, maxlength: 60 },
    slug: { type: String, unique: true },
    description: { type: String, default: '', maxlength: 300 },
  },
  { timestamps: true }
);

// Builds a URL-friendly slug like "home-and-kitchen" from the name
categorySchema.pre('validate', function () {
  if (this.isModified('name') || !this.slug) {
    this.slug = this.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  }
});

module.exports = mongoose.model('Category', categorySchema);
