const mongoose = require('mongoose');
const { MAX_QTY_PER_ITEM } = require('../config/business');

const { Schema } = mongoose;

// One cart per customer. Prices are NOT stored here. They are read from the product at checkout.
const cartSchema = new Schema(
  {
    customer: { type: Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
    items: [
      {
        product: { type: Schema.Types.ObjectId, ref: 'Product', required: true },
        quantity: {
          type: Number,
          required: true,
          min: [1, 'Quantity must be at least 1'],
          max: [MAX_QTY_PER_ITEM, `At most ${MAX_QTY_PER_ITEM} units of one product can be added`],
        },
        _id: false,
      },
    ],
  },
  { timestamps: true }
);

module.exports = mongoose.model('Cart', cartSchema);
