const mongoose = require('mongoose');
const { LOW_STOCK_THRESHOLD } = require('../config/business');
const { roundMoney } = require('../utils/helpers');

const { Schema } = mongoose;

const productSchema = new Schema(
  {
    name: { type: String, required: [true, 'Product name is required'], trim: true, maxlength: 150 },
    description: { type: String, default: '', maxlength: 2000 },
    sku: { type: String, trim: true, uppercase: true },
    price: {
      type: Number,
      required: [true, 'Price is required'],
      min: [0.01, 'Price must be greater than zero'],
    },
    category: { type: Schema.Types.ObjectId, ref: 'Category', required: true },
    seller: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    stock: {
      type: Number,
      required: true,
      default: 0,
      min: [0, 'Stock cannot be negative'],
      validate: { validator: Number.isInteger, message: 'Stock must be a whole number' },
    },
    lowStockThreshold: { type: Number, default: LOW_STOCK_THRESHOLD, min: 0 },
    isActive: { type: Boolean, default: true },
    imageUrl: { type: String, default: '' },
  },
  { timestamps: true }
);

// Keep money at 2 decimal places
productSchema.pre('validate', function () {
  if (this.price !== undefined) this.price = roundMoney(this.price);
});

// Index 1: category listing sorted by price (filter + sort queries)
productSchema.index({ category: 1, price: 1 });
// Index 2: a seller's own products, newest first
productSchema.index({ seller: 1, createdAt: -1 });
// Index 3: SKUs must be unique when they are given
productSchema.index({ sku: 1 }, { unique: true, sparse: true });

module.exports = mongoose.model('Product', productSchema);
