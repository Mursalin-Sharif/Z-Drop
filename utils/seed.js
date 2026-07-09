require('dotenv').config();
const { connectDB } = require('../config/mongodb.session');
const User = require('../models/User');
const Category = require('../models/Category');
const Product = require('../models/Product');
const SellerApp = require('../models/SellerApplication');
const Cart = require('../models/Cart');

(async () => {
    await connectDB();
    console.log('🌱 Seeding Z-Drop Marketplace...\n');

    await Promise.all([
        User.deleteMany({}), Category.deleteMany({}), Product.deleteMany({}),
        SellerApp.deleteMany({}), Cart.deleteMany({})
    ]);

    // ============ 4 ROLES ============
    const owner = await User.create({
        name: 'Platform Owner', email: process.env.OWNER_EMAIL || 'owner@zdrop.com',
        password: process.env.OWNER_PASSWORD || 'owner123', role: 'owner', phone: '01700000001'
    });
    console.log('👑 OWNER  → owner@zdrop.com / owner123     → http://localhost:3001');

    const admin = await User.create({
        name: 'Admin User', email: 'admin@zdrop.com', password: 'admin123',
        role: 'admin', phone: '01700000002'
    });
    console.log('🛡️  ADMIN  → admin@zdrop.com / admin123     → http://localhost:3002');

    const seller1 = await User.create({
        name: 'Rahim Uddin', email: 'seller1@zdrop.com', password: 'seller123',
        role: 'seller', phone: '01700000003',
        sellerProfile: { shopName: 'Rahim Electronics', description: 'Best electronics in Dhaka', approvedAt: new Date(), approvedBy: admin._id, totalSales: 0, totalRevenue: 0, rating: 4.5 }
    });
    const seller2 = await User.create({
        name: 'Karim Ahmed', email: 'seller2@zdrop.com', password: 'seller123',
        role: 'seller', phone: '01700000004',
        sellerProfile: { shopName: 'Karim Fashion House', description: 'Trendy fashion for all', approvedAt: new Date(), approvedBy: admin._id, totalSales: 0, totalRevenue: 0, rating: 4.8 }
    });
    console.log('🏪 SELLER → seller1@zdrop.com / seller123   → http://localhost:3003');
    console.log('🏪 SELLER → seller2@zdrop.com / seller123   → http://localhost:3003');

    await User.create({
        name: 'Customer Demo', email: 'user@zdrop.com', password: 'user123',
        role: 'user', phone: '01700000005',
        addresses: [{ label: 'Home', fullName: 'Customer Demo', phone: '01700000005', division: 'Dhaka', district: 'Dhaka', area: 'Mirpur', street: 'Road 5, House 10', postcode: '1216', isDefault: true }]
    });
    console.log('🛍️  USER   → user@zdrop.com / user123        → http://localhost:3000');

    const pendingUser = await User.create({
        name: 'New Applicant', email: 'apply@zdrop.com', password: 'apply123',
        role: 'user', phone: '01700000006'
    });
    await SellerApp.create({
        user: pendingUser._id,
        shopName: 'Test Craft Shop',
        description: 'I want to sell handmade crafts and traditional Bangladeshi products.',
        businessType: 'individual',
        ownerName: 'New Applicant', ownerPhone: '01700000006', ownerNID: '1234567890123',
        address: { division: 'Dhaka', district: 'Dhaka', area: 'Mirpur', street: 'Road 5' },
        bankInfo: { bankName: 'DBBL', branch: 'Mirpur', accountName: 'New Applicant', accountNumber: '1234567890' },
        status: 'pending'
    });
    console.log('📝 PENDING → apply@zdrop.com / apply123     → (awaiting approval)\n');

    // Categories
    const cats = await Category.insertMany([
        { name: 'Mobiles', slug: 'mobiles', icon: '📱', order: 1 },
        { name: 'Laptops', slug: 'laptops', icon: '💻', order: 2 },
        { name: 'Audio', slug: 'audio', icon: '🎧', order: 3 },
        { name: 'Fashion', slug: 'fashion', icon: '👗', order: 4 },
        { name: 'Shoes', slug: 'shoes', icon: '👟', order: 5 },
        { name: 'Watches', slug: 'watches', icon: '⌚', order: 6 },
        { name: 'Beauty', slug: 'beauty', icon: '💄', order: 7 },
        { name: 'Grocery', slug: 'grocery', icon: '🛒', order: 8 },
    ]);
    console.log(`✅ ${cats.length} categories`);

    // Products from both sellers
    const productList = [
        { title: 'Nike Air Max Premium Edition Red', price: 12500, oldPrice: 15000, stock: 50, category: cats[4]._id, seller: seller1._id, badge: 'HOT', isFlashSale: true, mainImage: 'https://images.unsplash.com/photo-1542291026-7eec264c27ff?w=500', images: ['https://images.unsplash.com/photo-1542291026-7eec264c27ff?w=500', 'https://images.unsplash.com/photo-1595950653106-6c9ebd614d3a?w=500'], rating: 4.9, reviewCount: 120, brand: 'Nike', warranty: '6 months', sku: 'NKE-AM-001', description: 'Premium Nike Air Max sneakers with maximum comfort and style. Perfect for daily wear and sports.', specifications: [{key:'Material', value:'Mesh + Rubber'},{key:'Size Range', value:'40-45'},{key:'Color', value:'Red/White'}], features: ['Air cushioning technology', 'Breathable mesh upper', 'Durable rubber sole', 'Perfect for running'] },
        { title: 'Wireless Noise Cancelling Bluetooth Headphones', price: 4200, oldPrice: 5500, stock: 30, category: cats[2]._id, seller: seller1._id, badge: 'SALE', isFlashSale: true, mainImage: 'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=500', images: ['https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=500'], rating: 4.8, reviewCount: 85, brand: 'Sony', warranty: '1 year', description: 'Premium wireless headphones with active noise cancellation.' },
        { title: 'Latest Smartphone 128GB 8GB RAM', price: 18900, oldPrice: 22000, stock: 25, category: cats[0]._id, seller: seller1._id, badge: 'NEW', mainImage: 'https://images.unsplash.com/photo-1592750475338-74b7b21085ab?w=500', images: ['https://images.unsplash.com/photo-1592750475338-74b7b21085ab?w=500'], rating: 4.7, reviewCount: 56, brand: 'Xiaomi', warranty: '1 year', description: 'Latest Android smartphone with dual camera and long battery life.' },
        { title: 'Cotton T-Shirt for Men Regular Fit', price: 450, oldPrice: 750, stock: 500, category: cats[3]._id, seller: seller2._id, mainImage: 'https://images.unsplash.com/photo-1526170375885-4d8ecf77b99f?w=500', images: ['https://images.unsplash.com/photo-1526170375885-4d8ecf77b99f?w=500'], rating: 4.3, reviewCount: 45, brand: 'Local', description: 'Comfortable cotton t-shirt for everyday wear.' },
        { title: 'Smart Watch Fitness Tracker', price: 2100, oldPrice: 3000, stock: 100, category: cats[5]._id, seller: seller2._id, badge: 'HOT', isFlashSale: true, mainImage: 'https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=500', images: ['https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=500'], rating: 4.5, reviewCount: 240, warranty: '6 months', description: 'Track your fitness goals with this smart watch.' },
        { title: 'Sports Sneakers Running Shoes', price: 2450, oldPrice: 3200, stock: 80, category: cats[4]._id, seller: seller2._id, mainImage: 'https://images.unsplash.com/photo-1560343090-f0409e92791a?w=500', images: ['https://images.unsplash.com/photo-1560343090-f0409e92791a?w=500'], rating: 4.6, reviewCount: 92, description: 'Lightweight sports sneakers for running and gym.' },
        { title: 'Premium Perfume 100ml', price: 899, oldPrice: 1500, stock: 200, category: cats[6]._id, seller: seller1._id, badge: 'HOT', mainImage: 'https://images.unsplash.com/photo-1585386959984-a4155224a1ad?w=500', images: ['https://images.unsplash.com/photo-1585386959984-a4155224a1ad?w=500'], rating: 4.9, reviewCount: 312, description: 'Long-lasting premium fragrance for all occasions.' },
        { title: 'Digital Camera 4K 24MP', price: 32500, oldPrice: 38000, stock: 15, category: cats[1]._id, seller: seller1._id, isFlashSale: true, badge: 'NEW', mainImage: 'https://images.unsplash.com/photo-1502920917128-1aa500764cbd?w=500', images: ['https://images.unsplash.com/photo-1502920917128-1aa500764cbd?w=500'], rating: 4.7, reviewCount: 34, brand: 'Canon', warranty: '2 years', description: 'Professional 4K digital camera with 24MP sensor.' },
    ];
    for (const p of productList) {
        p.slug = p.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') + '-' + Math.random().toString(36).slice(2, 6);
        if (p.oldPrice > p.price) p.discount = Math.round(((p.oldPrice - p.price) / p.oldPrice) * 100);
    }
    await Product.insertMany(productList);
    console.log(`✅ ${productList.length} products (across ${new Set(productList.map(p => p.seller.toString())).size} sellers)\n`);

    console.log('🎉 Seed complete!\n');
    console.log('🌐 Panel URLs:');
    console.log('   🛍️  Shop   → http://localhost:3000');
    console.log('   👑 Owner  → http://localhost:3001');
    console.log('   🛡️  Admin  → http://localhost:3002');
    console.log('   🏪 Seller → http://localhost:3003');
    console.log('   🔌 API    → http://localhost:3004/api\n');
    process.exit(0);
})();
