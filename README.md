# Shoping Goods — Full-stack E-commerce Starter

This project turns the reference homepage into a working starter store with:
- Customer registration and login
- Product search and category filtering
- Shopping cart saved in the browser
- Cash on Delivery checkout and order creation
- Admin dashboard for product create/edit/delete and stock updates
- Admin order list and order status management
- Responsive customer storefront

## Requirements
- Node.js 18 or newer
- npm

## Run locally
1. Extract the ZIP.
2. Open a terminal in the project folder.
3. Install packages:
   ```bash
   npm install
   ```
4. Create your environment file:
   - Windows: copy `.env.example` to `.env`
   - macOS/Linux: `cp .env.example .env`
5. Edit `.env`. Set a long random `JWT_SECRET`, and change the admin email/password.
6. Start:
   ```bash
   npm start
   ```
7. Open `http://localhost:3000`
8. Admin panel: `http://localhost:3000/admin`

The admin user is created from `.env` the first time the server starts. If you change admin credentials later, the existing admin password is not automatically overwritten; change it through a future password-management feature or reset the local data file only if you understand the consequences.

## Where to edit
- `public/index.html` — storefront page structure and text
- `public/styles.css` — colors, layout and responsive design
- `public/app.js` — cart, search, login and checkout behavior
- `public/admin.html` / `public/admin.css` / `public/admin.js` — admin interface
- `server.js` — API, authentication, order and product logic
- `data/store.json` — local product, user and order data (created automatically)

## Important production notes
This is a functional development starter, not yet a production-hardened commerce platform.
- Data is stored in a local JSON file. For a public multi-user deployment, migrate to SQLite or PostgreSQL and use database transactions to prevent stock/order race conditions.
- Configure HTTPS, secure hosting, backups, monitoring and a strong private JWT secret.
- Product images currently use image URLs. Add validated image uploads/storage before public launch.
- COD is implemented. bKash, Nagad, cards and other online payments need merchant accounts and a verified payment gateway integration. Never collect card details directly in this app.
- Add delivery zones/fees, tax/invoice rules, returns policy, privacy policy and terms before launch.
- Use a proper transactional email/SMS provider for order notifications.

## Project editing workflow
Keep this project ZIP as the current source. When you want a change, upload the latest ZIP in this chat and describe the change. I can update the files while preserving the existing project structure.
