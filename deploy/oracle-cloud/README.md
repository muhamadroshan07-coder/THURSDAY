# THURSDAY on Oracle Cloud Always Free

This adds a persistent-VM deployment for the existing FastAPI backend. Keep Render
running until the VM has passed its health checks and the frontend has been switched.

## Account and cost precautions

Oracle's Always Free Ampere A1 allowance currently covers up to 2 OCPUs and 12 GB
RAM per month. Oracle asks for accurate billing/contact information and a payment
card for identity verification; a temporary authorisation hold may occur. A parent
or guardian must manage account registration and any payment method. Do not upgrade
the tenancy or create resources that are not labelled Always Free.

Oracle may reclaim an Always Free VM if CPU, network and (for A1) memory use all
remain below its idle thresholds for seven days. Free capacity in a selected region
is not guaranteed. This is not a commercial uptime guarantee.

## 1. Create the VM

Using an adult-managed Oracle Cloud account:
1. Choose an India home region if available (Mumbai or Hyderabad).
2. Create an Ubuntu 24.04 LTS ARM64 VM using Ampere A1.
3. Stay within the Always Free allowance: no more than 2 OCPUs and 12 GB RAM.
4. Assign a public IPv4 address and install an SSH public key.
5. In the VCN security list or Network Security Group, allow TCP 22 only from a
   trusted administrator IP, and TCP 80/443 from the internet. UDP 443 is optional.
6. Do not create a public ingress rule for port 8000.

## 2. Configure an HTTPS hostname

Use a hostname whose DNS A record points to the VM public IPv4 address. Caddy
obtains and renews the TLS certificate automatically after DNS and ports 80/443
are working. The hostname must be publicly resolvable.

## 3. Bootstrap the VM

SSH to the VM with its Ubuntu account and run:

    sudo apt-get update
    sudo apt-get install -y git
    git clone https://github.com/muhamadroshan07-coder/THURSDAY.git /tmp/THURSDAY
    cd /tmp/THURSDAY
    sudo bash deploy/oracle-cloud/bootstrap.sh

Log out and reconnect so Docker group membership takes effect. Then run:

    sudo rsync -a --delete --exclude='.env' /tmp/THURSDAY/ /opt/thursday/
    sudo chown -R "$USER":docker /opt/thursday
    cp /opt/thursday/deploy/oracle-cloud/env.example /opt/thursday/.env
    chmod 600 /opt/thursday/.env
    nano /opt/thursday/.env

Fill the hostname, contact email and existing provider keys locally on the VM.
Never paste provider keys into chat or commit the real .env file.

Generate the Google token-encryption key on the VM when ready:

    python3 -c 'import base64,secrets; print(base64.urlsafe_b64encode(secrets.token_bytes(32)).decode())'

Put the output into THURSDAY_GOOGLE_TOKEN_KEY and keep it private.

## 4. Start THURSDAY

    cd /opt/thursday
    docker compose config -q
    docker compose up -d --build
    docker compose ps

Inspect logs:

    docker compose logs --tail=100 api
    docker compose logs --tail=100 caddy

Test the API:

    curl -fsS https://YOUR_HOSTNAME/api/status

The API listens only inside the Docker network. Public traffic reaches it through
Caddy over HTTPS. UFW and OCI network rules keep port 8000 closed.

## 5. Enable GitHub auto-deployment

Only after SSH works and the VM is ready, configure repository variables:
- OCI_DEPLOY_ENABLED = true
- OCI_HOST = the VM public IP or SSH hostname
- OCI_USER = ubuntu

Configure repository secrets:
- OCI_SSH_PRIVATE_KEY = a dedicated deployment private key
- OCI_KNOWN_HOSTS = the verified SSH host-key line for the VM

The corresponding public key must be in the Ubuntu user's ~/.ssh/authorized_keys.
Verify the host-key fingerprint through a trusted channel before saving it.
The deployment workflow syncs code into /opt/thursday, excludes .env, and rebuilds
the containers on future pushes.

## 6. Switch the GitHub Pages frontend

After the new HTTPS API passes its health check, add repository variable:
- THURSDAY_API_BASE = https://YOUR_HOSTNAME

The Pages workflow embeds this public API URL into the generated site config.
Push or manually run the Pages workflow. The frontend then switches to the VM.
Keep Render available as a rollback until chat, Google OAuth and voice are tested.

## 7. Google OAuth

Update the Google OAuth client's authorised redirect URI to:

    https://YOUR_HOSTNAME/api/google/callback

Keep the Google client secret and THURSDAY token-encryption key in the VM's
private .env file only. Gmail and Calendar remain read-only.

## Notes

The VM does not use Render's 15-minute sleep model, but Oracle's own idle-reclamation
policy still applies. Keep OS updates, backups and SSH keys under adult supervision.
This setup does not make the VM immune to outages or attacks.
