const express = require('express');
const Stripe = require('stripe');
const db = require('../database');
const { authenticateToken } = require('../middleware/auth');

const router = express.Router();
const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);

const PLANS = {
  monthly: { priceId: process.env.STRIPE_PRICE_MONTHLY, label: 'Monthly' },
  yearly: { priceId: process.env.STRIPE_PRICE_YEARLY, label: 'Yearly' }
};

// Get or create a Stripe customer for the logged-in user
async function getOrCreateCustomer(userId) {
  return new Promise((resolve, reject) => {
    db.get("SELECT * FROM users WHERE id = ?", [userId], async (err, user) => {
      if (err || !user) return reject(err || new Error('User not found'));

      if (user.stripe_customer_id) {
        return resolve(user.stripe_customer_id);
      }

      const customer = await stripe.customers.create({
        email: user.email,
        name: user.name,
        metadata: { userId: String(user.id) }
      });

      db.run("UPDATE users SET stripe_customer_id = ? WHERE id = ?", [customer.id, user.id], (err2) => {
        if (err2) return reject(err2);
        resolve(customer.id);
      });
    });
  });
}

// Create a Stripe Checkout session for a subscription
router.post('/create-checkout-session', authenticateToken, async (req, res) => {
  try {
    const { plan } = req.body; // 'monthly' or 'yearly'
    const selected = PLANS[plan];
    if (!selected || !selected.priceId) {
      return res.status(400).json({ error: 'Invalid plan selected' });
    }

    const customerId = await getOrCreateCustomer(req.user.id);

    const session = await stripe.checkout.sessions.create({
      customer: customerId,
      mode: 'subscription',
      line_items: [{ price: selected.priceId, quantity: 1 }],
      success_url: `${process.env.CLIENT_URL || 'http://localhost:3000'}/profile?checkout=success`,
      cancel_url: `${process.env.CLIENT_URL || 'http://localhost:3000'}/pricing?checkout=canceled`,
      metadata: { userId: String(req.user.id), plan }
    });

    res.json({ url: session.url });
  } catch (err) {
    console.error('Checkout session error:', err.message);
    res.status(500).json({ error: err.message });
  }
});

// Stripe billing portal — lets user manage/cancel their subscription
router.post('/create-portal-session', authenticateToken, async (req, res) => {
  try {
    const customerId = await getOrCreateCustomer(req.user.id);
    const session = await stripe.billingPortal.sessions.create({
      customer: customerId,
      return_url: `${process.env.CLIENT_URL || 'http://localhost:3000'}/profile`
    });
    res.json({ url: session.url });
  } catch (err) {
    console.error('Portal session error:', err.message);
    res.status(500).json({ error: err.message });
  }
});

// Get current user's subscription status
router.get('/subscription-status', authenticateToken, (req, res) => {
  db.get(
    "SELECT subscription_status, subscription_plan, subscription_period_end FROM users WHERE id = ?",
    [req.user.id],
    (err, row) => {
      if (err || !row) return res.status(500).json({ error: 'Could not fetch subscription' });
      res.json({
        status: row.subscription_status || 'free',
        plan: row.subscription_plan || null,
        periodEnd: row.subscription_period_end || null
      });
    }
  );
});

// Webhook — Stripe calls this to notify of subscription events
// NOTE: must receive the RAW body, not JSON. See server.js changes.
router.post('/webhook', async (req, res) => {
  const sig = req.headers['stripe-signature'];
  let event;

  try {
    event = stripe.webhooks.constructEvent(req.body, sig, process.env.STRIPE_WEBHOOK_SECRET);
  } catch (err) {
    console.error('Webhook signature verification failed:', err.message);
    return res.status(400).send(`Webhook Error: ${err.message}`);
  }

  const updateUserByCustomer = (customerId, fields) => {
    const keys = Object.keys(fields);
    const setClause = keys.map(k => `${k} = ?`).join(', ');
    const values = keys.map(k => fields[k]);
    db.run(
      `UPDATE users SET ${setClause} WHERE stripe_customer_id = ?`,
      [...values, customerId],
      (err) => { if (err) console.error('DB update failed:', err.message); }
    );
  };

  switch (event.type) {
    case 'checkout.session.completed': {
      const session = event.data.object;
      const subscription = await stripe.subscriptions.retrieve(session.subscription);
      updateUserByCustomer(session.customer, {
        stripe_subscription_id: subscription.id,
        subscription_status: subscription.status,
        subscription_plan: session.metadata?.plan || null,
        subscription_period_end: new Date(subscription.current_period_end * 1000).toISOString()
      });
      break;
    }
    case 'customer.subscription.updated': {
      const sub = event.data.object;
      updateUserByCustomer(sub.customer, {
        subscription_status: sub.status,
        subscription_period_end: new Date(sub.current_period_end * 1000).toISOString()
      });
      break;
    }
    case 'customer.subscription.deleted': {
      const sub = event.data.object;
      updateUserByCustomer(sub.customer, {
        subscription_status: 'canceled',
        subscription_plan: null
      });
      break;
    }
    case 'invoice.payment_failed': {
      const invoice = event.data.object;
      updateUserByCustomer(invoice.customer, { subscription_status: 'past_due' });
      break;
    }
  }

  res.json({ received: true });
});

module.exports = router;