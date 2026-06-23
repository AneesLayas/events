import paramiko
BASTION = {"host": "156.38.56.159", "port": 5601, "user": "anis", "password": "Afl-kudo-5103660"}

def main():
    print("\n  → Fixing Build Errors...")
    client = paramiko.SSHClient()
    client.set_missing_host_key_policy(paramiko.AutoAddPolicy())
    client.connect(hostname=BASTION['host'], port=BASTION['port'], username=BASTION['user'], password=BASTION['password'])
    
    # 1. Clear node_modules and install ioredis
    print("  → Cleaning npm cache and reinstalling dependencies...")
    cmd = "echo Afl-kudo-5103660 | sudo -S bash -c 'cd /opt/event-organizer && rm -rf node_modules package-lock.json && npm install ioredis && npm install'"
    stdin, stdout, stderr = client.exec_command(cmd, timeout=600)
    for line in stdout: print(line.strip())
    
    # 2. Re-run Build
    print("\n  → Running Next.js Build...")
    cmd_build = "echo Afl-kudo-5103660 | sudo -S bash -c 'cd /opt/event-organizer && npx prisma generate && npm run build'"
    stdin, stdout, stderr = client.exec_command(cmd_build, timeout=600)
    for line in stdout: print(line.strip())
    for line in stderr: print(line.strip())
    
    # 3. Restart Service
    print("\n  → Restarting event-organizer service...")
    client.exec_command("echo Afl-kudo-5103660 | sudo -S systemctl restart event-organizer")
    
    # 4. Check Status
    print("\n  → Service Status:")
    stdin, stdout, stderr = client.exec_command("echo Afl-kudo-5103660 | sudo -S systemctl status event-organizer --no-pager -l")
    for line in stdout: print(line.strip())
    
    client.close()

if __name__ == "__main__":
    main()
