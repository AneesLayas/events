import paramiko
BASTION = {"host": "156.38.56.159", "port": 5601, "user": "anis", "password": "Afl-kudo-5103660"}

def main():
    print("\n  → Upgrading Node.js to v20.x...")
    client = paramiko.SSHClient()
    client.set_missing_host_key_policy(paramiko.AutoAddPolicy())
    client.connect(hostname=BASTION['host'], port=BASTION['port'], username=BASTION['user'], password=BASTION['password'])
    
    # Run Node setup script
    stdin, stdout, stderr = client.exec_command("echo Afl-kudo-5103660 | sudo -S bash -c 'curl -fsSL https://deb.nodesource.com/setup_20.x | bash - && apt-get install -y nodejs'", timeout=120)
    print(stdout.read().decode())
    print(stderr.read().decode())
    
    # Restart the event-organizer service
    print("\n  → Restarting event-organizer service...")
    stdin, stdout, stderr = client.exec_command("echo Afl-kudo-5103660 | sudo -S systemctl restart event-organizer")
    print(stdout.read().decode())
    
    # Check status
    print("\n  → Service Status:")
    stdin, stdout, stderr = client.exec_command("echo Afl-kudo-5103660 | sudo -S systemctl status event-organizer --no-pager -l")
    print(stdout.read().decode())
    
    client.close()

if __name__ == "__main__":
    main()
