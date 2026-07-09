const router = require('express').Router();
const { protect, allow } = require('../middleware/auth');
const upload = require('../middleware/upload');

const authCtrl = require('../controllers/authController');
const productCtrl = require('../controllers/productController');
const categoryCtrl = require('../controllers/categoryController');
const orderCtrl = require('../controllers/orderController');
const paymentCtrl = require('../controllers/paymentController');
const sellerAppCtrl = require('../controllers/sellerAppController');
const userCtrl = require('../controllers/userController');
const cartCtrl = require('../controllers/cartController');
const reviewCtrl = require('../controllers/reviewController');

// ============ AUTH ============
router.post('/auth/register', authCtrl.register);
router.post('/auth/login', authCtrl.login);
router.post('/auth/logout', authCtrl.logout);
router.get('/auth/me', protect, authCtrl.getMe);

// ============ PROFILE ============
router.put('/profile', protect, upload.single('avatar'), authCtrl.updateProfile);
router.post('/profile/password', protect, authCtrl.changePassword);
router.post('/profile/addresses', protect, authCtrl.addAddress);
router.put('/profile/addresses/:addressId', protect, authCtrl.updateAddress);
router.delete('/profile/addresses/:addressId', protect, authCtrl.deleteAddress);

// ============ PRODUCTS ============
router.get('/products', productCtrl.getProducts);
router.get('/products/mine', protect, allow('seller', 'owner'), productCtrl.getMyProducts);
router.get('/products/:id', productCtrl.getProduct);
router.post('/products', protect, allow('seller', 'owner'), upload.array('images', 6), productCtrl.createProduct);
router.put('/products/:id', protect, allow('seller', 'owner'), upload.array('images', 6), productCtrl.updateProduct);
router.delete('/products/:id', protect, allow('seller', 'owner'), productCtrl.deleteProduct);
router.patch('/products/:id/moderate', protect, allow('owner'), productCtrl.moderateProduct);

// ============ CATEGORIES ============
router.get('/categories', categoryCtrl.getCategories);
router.post('/categories', protect, allow('owner', 'admin'), categoryCtrl.createCategory);
router.put('/categories/:id', protect, allow('owner', 'admin'), categoryCtrl.updateCategory);
router.delete('/categories/:id', protect, allow('owner', 'admin'), categoryCtrl.deleteCategory);

// ============ CART ============
router.get('/cart', protect, cartCtrl.getCart);
router.post('/cart', protect, cartCtrl.addToCart);
router.put('/cart/:productId', protect, cartCtrl.updateCartItem);
router.delete('/cart/:productId', protect, cartCtrl.removeFromCart);
router.delete('/cart', protect, cartCtrl.clearCart);

// ============ ORDERS ============
router.post('/orders', protect, orderCtrl.createOrder);
router.get('/orders/my', protect, orderCtrl.getMyOrders);
router.get('/orders/seller', protect, allow('seller', 'owner'), orderCtrl.getSellerOrders);
router.get('/orders/all', protect, allow('owner'), orderCtrl.getAllOrdersForOwner);
router.get('/orders/:id', protect, orderCtrl.getOrder);
router.patch('/orders/:orderId/items/:itemId/shipping', protect, allow('seller', 'owner'), orderCtrl.updateItemShipping);

// ============ PAYMENT (SSLCommerz callbacks) ============
router.post('/payment/success/:orderId', paymentCtrl.paymentSuccess);
router.post('/payment/fail/:orderId', paymentCtrl.paymentFail);
router.post('/payment/cancel/:orderId', paymentCtrl.paymentCancel);
router.post('/payment/ipn', paymentCtrl.paymentIPN);

// ============ SELLER APPLICATIONS ============
router.post('/seller/apply', protect, upload.fields([
    { name: 'nidImage', maxCount: 1 }, { name: 'tradeLicense', maxCount: 1 }, { name: 'shopLogo', maxCount: 1 }
]), sellerAppCtrl.apply);
router.get('/seller/my-application', protect, sellerAppCtrl.myApplication);
router.get('/seller/applications', protect, allow('owner', 'admin'), sellerAppCtrl.listApplications);
router.get('/seller/applications/:id', protect, allow('owner', 'admin'), sellerAppCtrl.getApplication);
router.post('/seller/applications/:id/approve', protect, allow('owner', 'admin'), sellerAppCtrl.approve);
router.post('/seller/applications/:id/reject', protect, allow('owner', 'admin'), sellerAppCtrl.reject);
router.delete('/seller/applications/:id', protect, allow('owner', 'admin'), sellerAppCtrl.deleteApplication);
router.post('/seller/revoke/:userId', protect, allow('owner', 'admin'), sellerAppCtrl.revokeSeller);

// ============ REVIEWS ============
router.get('/reviews/product/:productId', reviewCtrl.getProductReviews);
router.post('/reviews', protect, reviewCtrl.createReview);
router.delete('/reviews/:id', protect, reviewCtrl.deleteReview);
router.post('/reviews/:id/like', protect, reviewCtrl.likeReview);
router.post('/reviews/:id/reply', protect, allow('seller', 'owner'), reviewCtrl.sellerReply);

// ============ USER MGMT ============
router.get('/users', protect, allow('owner', 'admin'), userCtrl.getUsers);
router.patch('/users/:id/toggle', protect, allow('owner', 'admin'), userCtrl.toggleUserStatus);
router.delete('/users/:id', protect, allow('owner', 'admin'), userCtrl.deleteUser);

// ============ OWNER-only ============
router.post('/owner/admins', protect, allow('owner'), userCtrl.createAdmin);
router.delete('/owner/admins/:id', protect, allow('owner'), userCtrl.demoteAdmin);

// ============ STATS ============
router.get('/stats/owner', protect, allow('owner'), userCtrl.ownerStats);
router.get('/stats/admin', protect, allow('owner', 'admin'), userCtrl.adminStats);
router.get('/stats/seller', protect, allow('seller', 'owner'), userCtrl.sellerStats);

module.exports = router;
