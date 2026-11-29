#!/usr/bin/env bash
set -Eeuo pipefail

if [[ "${EUID}" -ne 0 ]]; then
  echo "Run with sudo: sudo bash deploy/oracle-cloud/bootstrap.sh"
  exit 1
fi
. /etc/os-release
if [[ "${ID:-}" != "ubuntu" ]]; then
  echo "Use an Ubuntu 24.04 LTS image."
  exit 1
fi

DEPLOY_USER="${SUDO_USER:-ubuntu}"
if ! id "${DEPLOY_USER}" >/dev/null 2>&1; then
  echo "Deployment user '${DEPLOY_USER}' was not found."
  exit 1
fi

echo "[1/5] Installing Docker, UFW and Fail2ban..."
apt-get update
DEBIAN_FRONTEND=noninteractive apt-get install -y \
  ca-certificates curl docker.io docker-compose-v2 ufw fail2ban openssh-server
systemctl enable --now docker
systemctl enable --now fail2ban

echo "[2/5] Preparing the application directory..."
usermod -aG docker "${DEPLOY_USER}"
install -d -o "${DEPLOY_USER}" -g docker -m 0750 /opt/thursday

echo "[3/5] Hardening SSH if a public key is already installed..."
DEPLOY_HOME="$(getent passwd "${DEPLOY_USER}" | cut -d: -f6)"
AUTH_KEYS="${DEPLOY_HOME}/.ssh/authorized_keys"
if [[ -s "${AUTH_KEYS}" ]]; then
  cat > /etc/ssh/sshd_config.d/90-thursday-hardening.conf <<'SSH'
PasswordAuthentication no
KbdInteractiveAuthentication no
PubkeyAuthentication yes
PermitRootLogin no
SSH
  if sshd -t; then
    systemctl reload ssh || systemctl reload sshd || true
  else
    rm -f /etc/ssh/sshd_config.d/90-thursday-hardening.conf
    echo "SSH hardening was rejected; previous settings were kept."
  fi
else
  echo "No authorized_keys found for ${DEPLOY_USER}; SSH settings were not changed."
fi

echo "[4/5] Enabling the host firewall..."
ufw default deny incoming
ufw default allow outgoing
ufw allow OpenSSH
ufw allow 80/tcp
ufw allow 443/tcp
ufw allow 443/udp
ufw --force enable

cat > /etc/fail2ban/jail.d/thursday-sshd.local <<'FAIL2BAN'
[sshd]
enabled = true
findtime = 10m
maxretry = 5
bantime = 1h
FAIL2BAN
systemctl restart fail2ban

echo "[5/5] Bootstrap complete."
echo "Next: place THURSDAY in /opt/thursday, create its private .env, then run:"
echo "cd /opt/thursday && docker compose config -q && docker compose up -d --build"
echo "Log out and back in before using Docker as ${DEPLOY_USER}."
echo "In OCI networking, allow TCP 80/443 and restrict TCP 22 to a trusted IP."
echo "Do NOT expose port 8000 publicly."
