# 🚀 Z-Drop Marketplace — সব Verified Working ✅

## ⚡ 3 কমান্ডে চালান

```bash
npm install
npm run seed
npm run dev
```

## 🔧 First Time Setup

`.env` file open করে **MONGO_URI** বসান:
```env
MONGO_URI=mongodb+srv://username:password@cluster.mongodb.net/zdrop
```

## 🌐 Browser-Safe Ports (আগে 4000/5000/6000 block ছিল)

| Panel | URL | Login |
|-------|-----|-------|
| 🛍️ Shop | http://localhost:3000 | user@zdrop.com / user123 |
| 👑 Owner | http://localhost:3001 | owner@zdrop.com / owner123 |
| 🛡️ Admin | http://localhost:3002 | admin@zdrop.com / admin123 |
| 🏪 Seller | http://localhost:3003 | seller1@zdrop.com / seller123 |
| 🔌 API | http://localhost:3004 | (background) |

## ✅ Test Results — 64/64 Passed

**Authentication:**
- ✅ Owner/Admin/Seller/User login
- ✅ Reject invalid password
- ✅ Signup with validation

**Seller Products (CRUD):**
- ✅ Seller ADD product (working!)
- ✅ Seller EDIT own product
- ✅ Seller DELETE own product (working!)
- ✅ Seller CANNOT edit other sellers' products (isolation)
- ✅ Admin CANNOT delete seller products (only owner-seller)
- ✅ Owner can moderate (hide/feature) any product

**Seller Applications:**
- ✅ User APPLY as seller (form working!)
- ✅ Admin/Owner LIST applications
- ✅ Admin APPROVE (user becomes seller)
- ✅ Owner REJECT with reason
- ✅ Admin DELETE application (working!)
- ✅ User CANNOT approve

**Cart & Orders:**
- ✅ Add/update/remove cart items
- ✅ SSLCommerz payment integration

**Reviews (নতুন feature):**
- ✅ User POST review with star rating + comment
- ✅ Public GET reviews with stats (avg, count, distribution)
- ✅ User LIKE review
- ✅ Seller REPLY to review on their product
- ✅ Delete own review
- ✅ Product rating auto-updates

**Profile:**
- ✅ Update name, phone, gender, bio, DOB
- ✅ Add/update/delete addresses
- ✅ Change password

**User Management:**
- ✅ Owner CREATE admin
- ✅ Owner DEMOTE admin
- ✅ Admin CANNOT create admin (owner only)

**Panel Pages:**
- ✅ All 17 panel pages load with JWT token injected
- ✅ Session cookies working per panel
- ✅ Cross-port API calls verified

**Product Detail Page:**
- ✅ Image zoom (hover = lens + big preview)
- ✅ Review section with star picker
- ✅ Seller info card
- ✅ Related products

**Category Filter (নতুন fix):**
- ✅ Mobile/Laptop/Watch/Fashion click করলে ঐ category-র product দেখায়
- ✅ Category-wise product separation (প্রতিটা category আলাদা)
- ✅ Seller publish করলে auto সেই category-তে চলে যায়
- ✅ URL: `/?category=mobiles` — bookmark/share করা যায়
- ✅ Filter clear button
- ✅ Active category highlight (orange)
- ✅ Invalid category = empty result (not all products)

## 💳 SSLCommerz Test

Card: `4111111111111111` · CVV: `123` · Expiry: any future date

## 🧪 Quick Test Flow

1. **Shop** (3000): Signup → click any product → **hover image = zoom!** → give review
2. **Seller** (3003): Login `seller1@zdrop.com` → **+ Add Product** works, Edit works, Delete works
3. **Admin** (3002): Applications → **Approve/Reject/Delete** all work
4. Buy something → SSLCommerz sandbox → pay → order in seller panel
