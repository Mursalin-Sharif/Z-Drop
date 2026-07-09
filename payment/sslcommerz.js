/**
 * ============================================================
 *   SSLCOMMERZ PAYMENT SERVICE (LOCKED)
 * ============================================================
 * ⚠️  This is the ONLY place payment gateway is configured.
 * ⚠️  No admin panel exposes UI to change this.
 * ⚠️  Credentials come strictly from .env file.
 * ============================================================
 */
const SSLCommerzPayment = require('sslcommerz-lts');

const store_id = process.env.SSL_STORE_ID;
const store_passwd = process.env.SSL_STORE_PASSWORD;
const is_live = process.env.SSL_IS_LIVE === 'true';

if (!store_id || !store_passwd) {
    console.warn('⚠️  SSLCommerz credentials missing in .env — payments will fail!');
}

/**
 * Initialize a payment session with SSLCommerz.
 * Returns the GatewayPageURL where the user must be redirected.
 */
async function initPayment({ order, user, shipping }) {
    const tran_id = `ZD_${order._id}_${Date.now()}`;

    const data = {
        total_amount: order.total,
        currency: 'BDT',
        tran_id,

        // Callback URLs (must be publicly accessible in production!)
        success_url: `${process.env.BASE_URL_API}/api/payment/success/${order._id}`,
        fail_url: `${process.env.BASE_URL_API}/api/payment/fail/${order._id}`,
        cancel_url: `${process.env.BASE_URL_API}/api/payment/cancel/${order._id}`,
        ipn_url: `${process.env.BASE_URL_API}/api/payment/ipn`,

        shipping_method: 'Courier',
        product_name: order.items.map(i => i.title).join(', ').slice(0, 200),
        product_category: 'General',
        product_profile: 'general',

        cus_name: shipping.fullName,
        cus_email: shipping.email || user.email,
        cus_add1: shipping.street,
        cus_add2: shipping.area,
        cus_city: shipping.district,
        cus_state: shipping.division,
        cus_postcode: shipping.postcode || '1000',
        cus_country: 'Bangladesh',
        cus_phone: shipping.phone,

        ship_name: shipping.fullName,
        ship_add1: shipping.street,
        ship_add2: shipping.area,
        ship_city: shipping.district,
        ship_state: shipping.division,
        ship_postcode: shipping.postcode || '1000',
        ship_country: 'Bangladesh',
    };

    const sslcz = new SSLCommerzPayment(store_id, store_passwd, is_live);
    const response = await sslcz.init(data);

    if (!response.GatewayPageURL) {
        throw new Error('SSLCommerz init failed: ' + JSON.stringify(response));
    }

    return { gatewayUrl: response.GatewayPageURL, tran_id, raw: response };
}

/**
 * Validate a payment result server-side (security!)
 */
async function validatePayment(val_id) {
    const sslcz = new SSLCommerzPayment(store_id, store_passwd, is_live);
    const validation = await sslcz.validate({ val_id });
    const valid = validation.status === 'VALID' || validation.status === 'VALIDATED';
    return { valid, details: validation };
}

function getConfig() {
    return {
        mode: is_live ? 'LIVE' : 'SANDBOX',
        store_id,
        is_live,
        configured: !!(store_id && store_passwd),
    };
}

module.exports = { initPayment, validatePayment, getConfig };
