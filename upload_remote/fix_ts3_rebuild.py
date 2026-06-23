"""Upload fixed scanner, rebuild, restart"""
import paramiko, time

BASTION = {"host": "156.38.56.159", "port": 5601, "user": "anis", "password": "Afl-kudo-5103660"}
APP_DIR = "/opt/event-organizer"

client = paramiko.SSHClient()
client.set_missing_host_key_policy(paramiko.AutoAddPolicy())
client.connect(hostname=BASTION['host'], port=BASTION['port'], username=BASTION['user'], password=BASTION['password'])

# Upload fixed file
print("  → Uploading fixed scanner-app.tsx...")
sftp = client.open_sftp()
sftp.put(
    r"C:\Users\anees\OneDrive\Desktop\DigitalClouds\event-organizer\src\components\scanner\scanner-app.tsx",
    f"{APP_DIR}/src/components/scanner/scanner-app.tsx"
)
sftp.close()
print("  ✓ Uploaded")

# Rebuild
print("\n  → Running next build...")
stdin, stdout, stderr = client.exec_command(f"cd {APP_DIR} && npm run build", timeout=600)
for line in stdout: print(line.strip())
err = stderr.read().decode()
if err: print(err[:500])

# Restart
print("\n  → Restarting service...")
stdin, stdout, stderr = client.exec_command(f"echo {BASTION['password']} | sudo -S systemctl restart event-organizer")
stdout.read()
time.sleep(4)

# Status
print("\n  → Service Status:")
stdin, stdout, stderr = client.exec_command(f"echo {BASTION['password']} | sudo -S systemctl status event-organizer --no-pager -l")
for line in stdout: print(line.strip())

# Health check
print("\n  → Health check:")
stdin, stdout, stderr = client.exec_command(f"curl -sI --connect-timeout 5 http://127.0.0.1:3000/ | head -5")
for line in stdout: print(line.strip())

client.close()
