# KORA Render deployment

This repository is configured for a **public preview** on Render. It creates a Next.js storefront and a Fastify API in Singapore. The storefront proxies API requests through its own domain, which keeps account cookies and Google OAuth on the storefront origin.

## Before you deploy

- Rotate the MongoDB password that was shared during setup. Create a separate MongoDB user for staging with access only to `KORA_STAGING`; do not connect this preview to customer/production data.
- Add the Render Singapore outbound IP ranges shown in the API service's **Connect → Outbound** panel to MongoDB Atlas **Network Access**. Avoid `0.0.0.0/0`.
- Push the reviewed deployment files and the application branch to GitHub. Keep `.env` files out of Git; only the `.env.example` files belong in the repository.

## Create the preview

1. In Render, choose **New → Blueprint**, connect `Ankit-Kotnala/MyBusiProd`, and select the branch containing `render.yaml`.
2. Review the two services. Both are set to the Free plan and Singapore. Render will ask for `MONGODB_URI`; enter the newly rotated, staging-only MongoDB connection string in the secret field.
3. Deploy the Blueprint. If Render assigns the storefront a URL other than `https://mybusiprod-kora-web.onrender.com`, update `FRONTEND_ORIGIN` on the API service to the exact storefront origin (scheme and host only), then redeploy the API.
4. Confirm `https://mybusiprod-kora-api.onrender.com/health` returns `{"status":"ok",...}` and open the storefront URL. Test sign-in, profile/address saving, saved items, and the bag with staging data.

## Google sign-in

Google OAuth is optional. After the storefront URL exists, add these variables to the API service in Render:

- `GOOGLE_CLIENT_ID`
- `GOOGLE_CLIENT_SECRET`
- `GOOGLE_REDIRECT_URI=https://<storefront-host>/api/v1/auth/google/callback`

Use that exact callback URL in Google Cloud Console's **Authorized redirect URIs**, and add the storefront origin under **Authorized JavaScript origins** if the OAuth client requests it. Save and redeploy the API. Because the backend callback is reached through the storefront rewrite, the redirect URI uses the storefront host.

## Production boundary

This deploy is for previewing the site. Render Free services sleep after 15 minutes without traffic and may take about a minute to wake; Render says Free instances are not for production. The app's payment helper accepts Razorpay **test** keys only, and test payments do not charge money or create real fulfilled orders. Do not add Razorpay live keys or advertise the preview as a live store. Product/catalog, inventory, policies, email delivery, payment webhooks, refunds, and fulfilment still need launch review.

For a production launch, switch to paid compute, use a separate production database, a domain and verified Google OAuth callback, backups/restore checks and monitoring, and finish the commerce readiness work in `COMMERCE_PLAN.md`. Render's current compute plans list `starter` (0.5 CPU / 512 MB) and `standard` (1 CPU / 2 GB); choose based on measured build/runtime needs and confirm current charges before approving a paid deployment. Free is the default here so creating the preview does not opt into paid compute.
