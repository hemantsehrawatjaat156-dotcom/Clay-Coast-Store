// Loads sample data so the API can be tested straight away.
// WARNING: this drops the existing database first.
require('dotenv').config({ quiet: true });
const mongoose = require('mongoose');
const connectDB = require('../src/config/db');
const User = require('../src/models/User');
const Category = require('../src/models/Category');
const Product = require('../src/models/Product');
const Cart = require('../src/models/Cart');

const PASSWORD = process.env.DEMO_PASSWORD || 'DemoPassword@2026';

const seed = async () => {
  await connectDB();
  await mongoose.connection.db.dropDatabase();
  await Promise.all(Object.values(mongoose.models).map((m) => m.init()));

  // Users are created with create() so the password hashing hook runs
  await User.create({ name: 'Store Admin', email: 'admin@store.com', password: PASSWORD, role: 'admin' });
  const sellerA = await User.create({ name: 'Ravi Electronics', email: 'seller1@store.com', password: PASSWORD, role: 'seller', storeName: 'TechNest' });
  const sellerB = await User.create({ name: 'Meena Books', email: 'seller2@store.com', password: PASSWORD, role: 'seller', storeName: 'PageTurner Books' });

  const customers = [];
  for (let i = 1; i <= 3; i++) {
    const c = await User.create({ name: `Customer ${i}`, email: `customer${i}@store.com`, password: PASSWORD, role: 'customer', phone: `90000000${i}0` });
    customers.push(c);
    await Cart.create({ customer: c._id, items: [] });
  }

  const electronics = await Category.create({ name: 'Electronics', description: 'Gadgets and accessories' });
  const books = await Category.create({ name: 'Books', description: 'Printed books' });
  const clothing = await Category.create({ name: 'Clothing', description: 'Everyday wear' });
  const home = await Category.create({ name: 'Home & Living', description: 'Thoughtful pieces for the home' });

  await Product.insertMany([
    { name: 'Studio Wireless Headphones', description: 'Comfort-fit wireless headphones with rich, balanced sound', sku: 'TN-AUD-01', price: 2499, category: electronics._id, seller: sellerA._id, stock: 18, imageUrl: 'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?auto=format&fit=crop&w=800&q=85' },
    { name: 'Minimal Dial Watch', description: 'A clean everyday watch with a soft leather strap', sku: 'TN-WCH-02', price: 3299, category: electronics._id, seller: sellerA._id, stock: 11, imageUrl: 'https://images.unsplash.com/photo-1523275335684-37898b6baf30?auto=format&fit=crop&w=800&q=85' },
    { name: 'Everyday Camera', description: 'A compact camera for capturing everyday moments', sku: 'TN-CAM-03', price: 5499, category: electronics._id, seller: sellerA._id, stock: 7, imageUrl: 'https://images.unsplash.com/photo-1516035069371-29a1b244cc32?auto=format&fit=crop&w=800&q=85' },
    { name: 'Wireless Headset', description: 'Lightweight over-ear headphones for work and travel', sku: 'TN-AUD-04', price: 1899, category: electronics._id, seller: sellerA._id, stock: 23, imageUrl: 'https://images.unsplash.com/photo-1583394838336-acd977736f90?auto=format&fit=crop&w=800&q=85' },
    { name: 'Clean Code', description: 'A handbook of agile software craftsmanship', sku: 'PT-BK-01', price: 450, category: books._id, seller: sellerB._id, stock: 60, imageUrl: 'https://images.unsplash.com/photo-1512820790803-83ca734da794?auto=format&fit=crop&w=800&q=85' },
    { name: 'Node.js Design Patterns', description: 'Practical patterns for Node.js applications', sku: 'PT-BK-02', price: 650, category: books._id, seller: sellerB._id, stock: 12, imageUrl: 'https://images.unsplash.com/photo-1544947950-fa07a98d237f?auto=format&fit=crop&w=800&q=85' },
    { name: 'The Creative Journal', description: 'A clothbound notebook for notes, plans, and ideas', sku: 'PT-BK-03', price: 350, category: books._id, seller: sellerB._id, stock: 32, imageUrl: 'https://images.unsplash.com/photo-1531346878377-a5be20888e57?auto=format&fit=crop&w=800&q=85' },
    { name: 'Cotton Crew T-Shirt', description: 'Soft, breathable cotton for everyday comfort', sku: 'PT-TS-01', price: 499, category: clothing._id, seller: sellerB._id, stock: 24, imageUrl: 'https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?auto=format&fit=crop&w=800&q=85' },
    { name: 'Classic Denim Jacket', description: 'An easy layer made for all-season wear', sku: 'PT-JK-02', price: 1799, category: clothing._id, seller: sellerB._id, stock: 9, imageUrl: 'https://images.unsplash.com/photo-1543076447-215ad9ba6923?auto=format&fit=crop&w=800&q=85' },
    { name: 'Ceramic Table Lamp', description: 'Warm ambient light with a sculptural ceramic base', sku: 'TN-HM-01', price: 2199, category: home._id, seller: sellerA._id, stock: 8, imageUrl: 'https://images.unsplash.com/photo-1507473885765-e6ed057f782c?auto=format&fit=crop&w=800&q=85' },
    { name: 'Woven Storage Basket', description: 'Handy woven storage for a calmer, tidier space', sku: 'PT-HM-02', price: 899, category: home._id, seller: sellerB._id, stock: 16, imageUrl: 'https://images.unsplash.com/photo-1490312278390-ab64016e0aa9?auto=format&fit=crop&w=800&q=85' },
    { name: 'Everyday Sneakers', description: 'A versatile pair for easy everyday outings', sku: 'TN-SH-01', price: 1999, category: clothing._id, seller: sellerA._id, stock: 14, imageUrl: 'https://images.unsplash.com/photo-1542291026-7eec264c27ff?auto=format&fit=crop&w=800&q=85' },
  ]);

  console.log('Seed complete.');
  console.log(`Admin:    admin@store.com / ${PASSWORD}`);
  console.log(`Seller:   seller1@store.com / ${PASSWORD} (TechNest)`);
  console.log(`Seller:   seller2@store.com / ${PASSWORD} (PageTurner Books)`);
  console.log(`Customer: customer1@store.com / ${PASSWORD}`);
  await mongoose.disconnect();
};

seed().catch(async (err) => {
  console.error('Seeding failed:', err);
  await mongoose.disconnect();
  process.exit(1);
});
