const mongoose = require('mongoose');
const { roundMoney } = require('../utils/helpers');

const { Schema } = mongoose;

const ORDER_STATUSES = ['placed', 'confirmed', 'packed', 'shipped', 'delivered', 'cancelled'];

// A snapshot of the product at the time of purchase. Later price changes do not affect old orders.
const orderLineSchema = new Schema(
  {
    product: { type: Schema.Types.ObjectId, ref: 'Product', required: true },
    seller: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    name: { type: String, required: true },
    unitPrice: { type: Number, required: true, min: 0 },
    quantity: { type: Number, required: true, min: 1 },
    lineTotal: { type: Number, required: true, min: 0 },
  },
  { _id: false }
);

const addressSchema = new Schema(
  {
    fullName: { type: String, required: true, trim: true },
    phone: { type: String, required: true, trim: true },
    line1: { type: String, required: true, trim: true },
    line2: { type: String, default: '', trim: true },
    city: { type: String, required: true, trim: true },
    state: { type: String, required: true, trim: true },
    postalCode: { type: String, required: true, trim: true },
    country: { type: String, default: 'India', trim: true },
  },
  { _id: false }
);

const orderSchema = new Schema(
  {
    orderNumber: { type: String, required: true, unique: true },
    customer: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    items: { type: [orderLineSchema], validate: [(v) => v.length > 0, 'An order needs at least one item'] },
    subtotal: { type: Number, required: true, min: 0 },
    shippingFee: { type: Number, required: true, min: 0, default: 0 },
    total: { type: Number, required: true, min: 0 },
    deliveryAddress: { type: addressSchema, required: true },
    status: { type: String, enum: ORDER_STATUSES, default: 'placed' },
    statusHistory: [
      {
        status: { type: String, enum: ORDER_STATUSES, required: true },
        at: { type: Date, default: Date.now },
        by: { type: Schema.Types.ObjectId, ref: 'User' },
        _id: false,
      },
    ],
    // Payments are simulated for this project. No real money is charged.
    payment: {
      method: { type: String, default: 'simulated' },
      status: { type: String, enum: ['paid'], default: 'paid' },
      reference: { type: String, required: true },
    },
    cancelledAt: { type: Date },
  },
  { timestamps: true }
);

orderSchema.pre('validate', function () {
  this.subtotal = roundMoney(this.subtotal);
  this.shippingFee = roundMoney(this.shippingFee);
  this.total = roundMoney(this.total);
});

// Index 4: a customer's order history, newest first
orderSchema.index({ customer: 1, createdAt: -1 });
// Index 5: orders by status (admin lists and reports)
orderSchema.index({ status: 1, createdAt: -1 });
// Index 6: find orders that contain a seller's products
orderSchema.index({ 'items.seller': 1, createdAt: -1 });

orderSchema.statics.STATUSES = ORDER_STATUSES;

module.exports = mongoose.model('Order', orderSchema);
