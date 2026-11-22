// Business rules in one place, so they are easy to find and change
module.exports = {
  MAX_QTY_PER_ITEM: 10,            // a customer can add at most 10 units of one product
  FREE_SHIPPING_THRESHOLD: 500,    // orders at or above this subtotal ship free
  SHIPPING_FEE: 49,                // flat fee for smaller orders
  LOW_STOCK_THRESHOLD: 5,          // default alert level for a product
  // Order status flow. Keys are the current status, values are the allowed next statuses.
  STATUS_TRANSITIONS: {
    placed: ['confirmed', 'cancelled'],
    confirmed: ['packed', 'cancelled'],
    packed: ['shipped'],
    shipped: ['delivered'],
    delivered: [],
    cancelled: [],
  },
  // Customers may only cancel while the seller has not packed the order yet
  CUSTOMER_CANCELLABLE: ['placed', 'confirmed'],
};
