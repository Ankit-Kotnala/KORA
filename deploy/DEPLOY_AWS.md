# Deploy KORA to AWS Lightsail

This setup runs the Next.js storefront and Fastify API on one Lightsail instance. Caddy provides HTTPS and routes `/api/*` and `/health` to the API. The app containers are not exposed directly to the internet.

## Before creating AWS resources

- Confirm the AWS Billing console shows the remaining credit and expiry date, and create a budget alert. Lightsail's published 2 GB Linux bundle is currently $12/month, or about $66 for 166 days before taxes, extra usage, and any domain costs. Verify that your account's credits apply before proceeding.
- Use a domain you control. The production Google sign-in callback requires the exact HTTPS domain.
- Rotate any database password or OAuth secret that has been shared outside the AWS secret settings. Never commit `.env` files.
- This site is suitable for a preview deployment. Payment collection and real order placement are not implemented yet.

## 1. Create the Lightsail instance

In the AWS Console, open Lightsail and create a Linux/Unix instance with Ubuntu. The 2 GB plan is the recommended starting point for this project. Choose the region nearest to the MongoDB Atlas cluster when possible.

Attach a Lightsail static IP and point your domain's DNS `A` record to it. Open inbound TCP ports 80 and 443 to the public. Restrict SSH (port 22) to your current IP. Do not open ports 3000 or 4000.

## 2. Install Docker and fetch the app

Install Docker Engine and the Docker Compose plugin using [Docker's official Ubuntu instructions](https://docs.docker.com/engine/install/ubuntu/). Then clone this repository to `/opt/kora` using a GitHub deploy key or another private-repository method.

## 3. Add production settings on the server

Create the protected settings directory and copy the templates:

```bash
sudo mkdir -p /etc/kora
sudo cp /opt/kora/deploy/deploy.env.example /etc/kora/deploy.env
sudo cp /opt/kora/deploy/backend.env.example /etc/kora/backend.env
sudo chmod 600 /etc/kora/*.env
sudo nano /etc/kora/deploy.env
sudo nano /etc/kora/backend.env
```

Replace the example domain in both files. Set the rotated MongoDB URI and production Google OAuth credentials in `backend.env`. Keep `FRONTEND_ORIGIN` equal to `PUBLIC_ORIGIN`; use the same host for the website and API. The callback must be:

```text
https://your-domain.example/api/v1/auth/google/callback
```

Add that exact URL under the OAuth client's **Authorized redirect URIs** in Google Cloud Console. In MongoDB Atlas, allowlist the Lightsail static IP as a `/32`, and give the app's database user only the access it needs to the `KORA` database.

## 4. Build and start

From `/opt/kora`, run:

```bash
sudo docker compose --env-file /etc/kora/deploy.env -f deploy/compose.yml up -d --build
```

Check the services and API health endpoint:

```bash
sudo docker compose --env-file /etc/kora/deploy.env -f deploy/compose.yml ps
curl https://your-domain.example/health
```

The storefront's `NEXT_PUBLIC_API_URL` is supplied during its Docker build, so rebuild the frontend after changing the domain or API URL.

## Updating the deployment

After pushing a change to GitHub, update the server:

```bash
cd /opt/kora
git pull
sudo docker compose --env-file /etc/kora/deploy.env -f deploy/compose.yml up -d --build
```
