"""
Event Organizer — Step 2: Build Application
=================================================
"""
import paramiko

BASTION = {
    "host":     "156.38.56.159",
    "port":     5601,
    "user":     "anis",
    "password": "Afl-kudo-5103660",
}
APP_DIR = "/opt/event-organizer"

def ssh_exec(client, cmd, timeout=600, label=""):
    print(f"\n  → {label}")
    print(f"    $ {cmd[:150]}{'…' if len(cmd) > 150 else ''}")
    stdin, stdout, stderr = client.exec_command(cmd, timeout=timeout)
    out = stdout.read().decode("utf-8", errors="replace").strip()
    err = stderr.read().decode("utf-8", errors="replace").strip()
    rc = stdout.channel.recv_exit_status()
    if out:
        for line in out.splitlines()[:15]: print(f"    {line}")
    if err and rc != 0:
        print(f"    [stderr] {err[:300]}")
    return out, err, rc

def main():
    print("\n" + "═" * 60 + "\n  STEP 2 — Setup Node and Build Next.js\n" + "═" * 60)
    client = paramiko.SSHClient()
    client.set_missing_host_key_policy(paramiko.AutoAddPolicy())
    client.connect(hostname=BASTION['host'], port=BASTION['port'], username=BASTION['user'], password=BASTION['password'], timeout=30, look_for_keys=False, allow_agent=False)
    print(f"  ✓ Connected to Bastion VM")

    try:
        ssh_exec(client, "node -v || (curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash - && sudo apt-get install -y nodejs)", timeout=120, label="Ensure Node.js v20 is installed")
        ssh_exec(client, "node -v && npm -v", label="Check Node/NPM versions")
        
        print("\n  This step may take several minutes. Please wait...")
        ssh_exec(client, f"cd {APP_DIR} && npm install", timeout=600, label="Install npm dependencies")
        ssh_exec(client, f"cd {APP_DIR} && npx prisma generate", timeout=120, label="Generate Prisma Client")
        ssh_exec(client, f"cd {APP_DIR} && npm run build", timeout=900, label="Build Next.js Application")
        
        print("\n  ✓ Step 2 complete!")
    finally:
        client.close()

if __name__ == "__main__":
    main()
