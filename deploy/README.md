# Deploying Guryo to the Lightsail server

Server: Lightsail instance `guryo-server` (eu-north-1), static IP `guryo-ip`.
SSH key: `~/.ssh/guryo-lightsail.pem` (user `ubuntu`).

1. Build the images locally (from the repo root):
   ```
   docker build --platform linux/amd64 -t guryo-backend:latest ./backend
   docker build --platform linux/amd64 --build-arg INTERNAL_API_URL=http://backend:5000 \
     --build-arg NEXT_PUBLIC_SITE_URL=https://YOUR-ADDRESS -t guryo-frontend:latest ./my-app
   ```
2. Copy them to the server and load:
   ```
   docker save guryo-backend:latest guryo-frontend:latest | gzip | \
     ssh -i ~/.ssh/guryo-lightsail.pem ubuntu@SERVER-IP "gunzip | docker load"
   ```
3. On the server, /opt/guryo holds this folder's files plus `backend.env`
   (a copy of backend/.env.production) and `.env` with `SITE_ADDRESS=your-address`.
   Start or update with: `cd /opt/guryo && docker compose -f docker-compose.prod.yml up -d`
