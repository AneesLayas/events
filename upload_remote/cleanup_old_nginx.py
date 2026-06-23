"""Clean up old wrong nginx config"""
import paramiko
MANAGE = {"host": "156.38.56.159", "port": 9054, "user": "manage-vm", "password": r"H@D^&LiLBa$yVCcv!!"}

client = paramiko.SSHClient()
client.set_missing_host_key_policy(paramiko.AutoAddPolicy())
client.connect(hostname=MANAGE['host'], port=MANAGE['port'], username=MANAGE['user'], password=MANAGE['password'])

# Remove old wrong domain config
print("  → Removing old events.digitalcloud.ly config...")
client.exec_command("sudo rm -f /etc/nginx/sites-enabled/events.digitalcloud.ly /etc/nginx/sites-available/events.digitalcloud.ly")

import time; time.sleep(1)

stdin, stdout, stderr = client.exec_command("sudo nginx -t 2>&1")
print(stdout.read().decode())

client.exec_command("sudo systemctl reload nginx")
print("  ✓ Cleaned up old config and reloaded nginx")

client.close()
