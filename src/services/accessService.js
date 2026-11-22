const ApiError = require('../utils/ApiError');

// Admins can manage any product. Sellers can only manage products they own.
const assertCanManageProduct = (product, user) => {
  if (user.role === 'admin') return;
  if (user.role === 'seller' && product.seller.equals(user._id)) return;
  throw new ApiError(403, 'You can only manage your own products');
};

// A seller can see an order only if it contains at least one of their products
const assertCanViewOrder = (order, user) => {
  if (user.role === 'admin') return;
  if (user.role === 'customer' && order.customer.equals(user._id)) return;
  if (user.role === 'seller' && order.items.some((i) => i.seller.equals(user._id))) return;
  throw new ApiError(403, 'You do not have access to this order');
};

// Sellers may change fulfilment only for an order whose items all belong to their store.
// This prevents a seller in a mixed-store order from changing or cancelling another store's items.
const assertCanManageOrder = (order, user) => {
  assertCanViewOrder(order, user);
  if (user.role === 'seller' && order.items.some((i) => !i.seller.equals(user._id))) {
    throw new ApiError(403, 'You cannot manage items that belong to another store');
  }
};

// Sellers see only their own lines of a mixed order, so they never see another seller's items
const sellerView = (order, sellerId) => {
  const data = order.toJSON();
  const mine = data.items.filter((i) => i.seller.toString() === sellerId.toString());
  return {
    ...data,
    items: mine,
    subtotal: mine.reduce((sum, i) => sum + i.lineTotal, 0),
    shippingFee: undefined,
    total: undefined,
    customer: undefined,
    deliveryAddress: undefined,
    payment: undefined,
  };
};

module.exports = { assertCanManageProduct, assertCanViewOrder, assertCanManageOrder, sellerView };
