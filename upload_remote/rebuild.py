import paramiko
BASTION = {"host": "156.38.56.159", "port": 5601, "user": "anis", "password": "Afl-kudo-5103660"}

def main():
    print("\n  → Running Next.js Production Build...")
    client = paramiko.SSHClient()
    client.set_missing_host_key_policy(paramiko.AutoAddPolicy())
    client.connect(hostname=BASTION['host'], port=BASTION['port'], username=BASTION['user'], password=BASTION['password'])
    
    # Run Next.js Build
    stdin, stdout, stderr = client.exec_command("echo Afl-kudo-5103660 | sudo -S bash -c 'cd /opt/event-organizer && npm run build'", timeout=600)
    for line in stdout: print(line.strip())
    for line in stderr: print(line.strip())
    
    print("\n  → Restarting event-organizer service...")
    client.exec_command("echo Afl-kudo-5103660 | sudo -S systemctl restart event-organizer")
    
    print("\n  → Service Status:")
    stdin, stdout, stderr = client.exec_command("echo Afl-kudo-5103660 | sudo -S systemctl status event-organizer --no-pager -l")
    for line in stdout: print(line.strip())
    
    client.close()

if __name__ == "__main__":
    main()
