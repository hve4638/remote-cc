#!/bin/bash
# remote-cc SSH 서버 설정 스크립트
# 깡통 Ubuntu에서 실행: sudo bash setup-ssh.sh
set -euo pipefail

if [ "$(id -u)" -ne 0 ]; then
  echo "ERROR: root 권한이 필요합니다. sudo bash setup-ssh.sh 로 실행하세요."
  exit 1
fi

echo "=== 1. openssh-server 설치 ==="
apt update && apt install -y openssh-server

echo "=== 2. root SSH 키 생성 ==="
mkdir -p /root/.ssh
chmod 700 /root/.ssh
if [ ! -f /root/.ssh/id_ed25519 ]; then
  ssh-keygen -t ed25519 -f /root/.ssh/id_ed25519 -N ""
else
  echo "키가 이미 존재합니다. 건너뜁니다."
fi

echo "=== 3. 공개키를 authorized_keys에 등록 ==="
cp /root/.ssh/id_ed25519.pub /root/.ssh/authorized_keys
chmod 600 /root/.ssh/authorized_keys

echo "=== 4. sshd 설정 (공개키만 허용, 패스워드 차단) ==="
sed -i 's/^#\?PermitRootLogin.*/PermitRootLogin prohibit-password/' /etc/ssh/sshd_config
sed -i 's/^#\?PasswordAuthentication.*/PasswordAuthentication no/' /etc/ssh/sshd_config
sed -i 's/^#\?PubkeyAuthentication.*/PubkeyAuthentication yes/' /etc/ssh/sshd_config

echo "=== 5. sshd 시작 ==="
systemctl enable ssh
systemctl restart ssh

echo ""
echo "=== 완료 ==="
echo ""
echo "비밀키를 Client로 복사하세요:"
echo ""
cat /root/.ssh/id_ed25519
echo ""
echo ""
echo "PC1에서:"
echo "  1. 위 비밀키를 ~/.ssh/remote-pc2 에 저장"
echo "  2. chmod 600 ~/.ssh/remote-pc2"
echo "  3. ssh -i ~/.ssh/remote-pc2 root@<PC2_IP> echo ok"
echo "  4. claude mcp add remote-pc2 -- ssh -i ~/.ssh/remote-pc2 root@<PC2_IP> /path/to/remote-cc/bin/remote-cc"
