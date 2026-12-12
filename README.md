# OffPay pre-push copy

This update uses the GitHub version of `index.html` as its base. Compare it with your current Mac copy before replacing it if you have unsaved or unpublished changes.

## Preview

1. Unzip this folder and open it in VS Code.
2. To try just the ₹100 checkout demo, open `index.html` directly in a browser.
3. To test signup and feedback, run `node server.mjs` in this folder (Node.js 22 or newer recommended). Then open http://127.0.0.1:8000.
4. Use a sample email like `tester@example.com` and submit some sample feedback. Signups save to `.offpay-data/waitlist.jsonl` and feedback to `.offpay-data/feedback.jsonl`. The web server does not expose these records. Never copy real submissions into GitHub.

## Before a public launch

GitHub Pages only serves the HTML; it does not run the server. If you push just the page, the demo works but both forms stay closed rather than pretending to save. The included server is a local preview backend, not a production payment or contact database.

For real signups, choose a backend and storage you control. Either host the page and API at the same HTTPS origin or configure the HTTPS API URL in the `offpay-api` meta tag (including its `/api` path) and allow the exact frontend origin. The page expects `GET /api/status` to return `{"ready":true}` and both POST routes to return `{"saved":true}` after saving. If adapting the sample server, use a private persistent volume via `OFFPAY_DATA_DIR` outside the Git checkout and configure `OFFPAY_WEB_ORIGIN` for a cross-origin frontend. Add rate limits, duplicate handling, backups, a retention policy, and the appropriate privacy notice before opening forms to the public. Test with sample data first.

There is no bank or UPI connection, and no money moves in this demo. Nothing has been pushed.
