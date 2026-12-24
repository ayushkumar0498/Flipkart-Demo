# Flipkart · Unofficial college demo

A guest shopping demo with direct UPI only. The store starts with payments paused. Open /#admin as the verified site owner and set an admin password of at least 12 characters. Configure a receiving UPI ID in Payments. Leaving it empty pauses new orders. Existing orders retain their original payee. Check credits independently before confirming in Orders. A submitted reference is not proof of payment. No automated shipping or refunds. Guest history is tied to the current browser's site data.

Local development requires Node 24. Run npm ci, npm run setup and npm run dev. Configure LOCAL_ADMIN_PASSWORD in .dev.vars for local administration only. Never expose the development server. Run node --test tests/store.test.mjs for the SQLite integration tests. Hosted administration uses ADMIN_EMAIL in site settings and the authenticated platform identity.
