const Product = require('../models/Product');
const InventoryLog = require('../models/InventoryLog');
const ApiError = require('../utils/ApiError');
const { appEvents, EVENTS } = require('../events/appEvents');

// Takes stock only if enough is left. The check and the decrement happen in ONE
// database operation, so two buyers can never both take the last unit.
const takeStock = (productId, quantity) =>
  Product.findOneAndUpdate(
    { _id: productId, stock: { $gte: quantity }, isActive: true },
    { $inc: { stock: -quantity } },
    { returnDocument: 'after' }
  );

const putStockBack = (productId, quantity) =>
  Product.findByIdAndUpdate(productId, { $inc: { stock: quantity } }, { returnDocument: 'after' });

const emitIfLow = (product) => {
  if (product.stock <= product.lowStockThreshold) {
    appEvents.emit(EVENTS.STOCK_LOW, {
      productId: product._id,
      name: product.name,
      seller: product.seller,
      stock: product.stock,
      threshold: product.lowStockThreshold,
    });
  }
};

// Reserves every line of an order. If one line fails, the lines already taken are put back.
const reserveStock = async (lines, orderId, userId) => {
  const taken = [];
  try {
    for (const line of lines) {
      const product = await takeStock(line.product, line.quantity);
      if (!product) {
        const current = await Product.findById(line.product).select('name stock isActive');
        if (!current || !current.isActive) {
          throw new ApiError(409, `${line.name} is no longer available`);
        }
        throw new ApiError(409, `Only ${current.stock} unit(s) of ${current.name} are left`);
      }
      taken.push({ line, product });
    }
  } catch (err) {
    // Undo the lines that were already taken, then pass the error on
    for (const { line } of taken) await putStockBack(line.product, line.quantity);
    throw err;
  }

  // Everything was reserved, so write the audit log and send low-stock alerts
  for (const { line, product } of taken) {
    await InventoryLog.create({
      product: line.product,
      change: -line.quantity,
      reason: 'order_placed',
      balanceAfter: product.stock,
      order: orderId,
      changedBy: userId,
    });
    emitIfLow(product);
  }
};

// Puts stock back for a cancelled order and records it in the log
const restoreStock = async (lines, orderId, userId) => {
  for (const line of lines) {
    const product = await putStockBack(line.product, line.quantity);
    await InventoryLog.create({
      product: line.product,
      change: line.quantity,
      reason: 'order_cancelled',
      balanceAfter: product ? product.stock : 0,
      order: orderId,
      changedBy: userId,
    });
  }
};

// Manual stock change by a seller or admin, e.g. after receiving a delivery
const adjustStock = async (product, change, user) => {
  const filter = { _id: product._id };
  if (change < 0) filter.stock = { $gte: -change }; // never let stock go below zero

  const updated = await Product.findOneAndUpdate(filter, { $inc: { stock: change } }, { returnDocument: 'after' });
  if (!updated) throw new ApiError(409, 'Stock cannot go below zero');

  await InventoryLog.create({
    product: product._id,
    change,
    reason: 'manual_adjustment',
    balanceAfter: updated.stock,
    changedBy: user._id,
  });
  emitIfLow(updated);
  return updated;
};

module.exports = { reserveStock, restoreStock, adjustStock };
