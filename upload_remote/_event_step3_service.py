"""
Event Organizer — Step 3: Create Systemd Service
=================================================
"""
import paramiko, time

BASTION = {
    "host":     "156.38.56.159",
    "port":     5601,
    "user":     "anis",
    "password": "Afl-kudo-5103660",
}
APP_PORT     = 3000
APP_DIR      = "/opt/event-organizer"
SERVICE_NAME = "event-organizer"

def ssh_exec(client, cmd, timeout=60, label=""):
    print(f"\n  → {label}")
    print(f"    $ {cmd[:150]}")
    stdin, stdout, stderr = client.exec_command(cmd, timeout=timeout)
    out = stdout.read().decode("utf-8", errors="replace").strip()
    err = stderr.read().decode("utf-8", errors="replace").strip()
    rc = stdout.channel.recv_exit_status()
    if out:
        for line in out.splitlines()[:15]: print(f"    {line}")
    if err and rc != 0: print(f"    [stderr] {err[:300]}")
    return out, err, rc

def main():
    print("\n" + "═" * 60 + "\n  STEP 3 — Create Systemd Service\n" + "═" * 60)
    client = paramiko.SSHClient()
    client.set_missing_host_key_policy(paramiko.AutoAddPolicy())
    client.connect(hostname=BASTION['host'], port=BASTION['port'], username=BASTION['user'], password=BASTION['password'], timeout=30, look_for_keys=False, allow_agent=False)
    print(f"  ✓ Connected to Bastion VM")

    try:
        npm_path_out, _, _ = ssh_exec(client, "which npm", label="Get NPM path")
        npm_path = npm_path_out.strip() if npm_path_out else "/usr/bin/npm"

        service_file = f"""[Unit]
Description=Event Organizer Next.js Application
After=network.target

[Service]
Type=simple
User=anis
WorkingDirectory={APP_DIR}
Environment=NODE_ENV=production
Environment=PORT={APP_PORT}
ExecStart={npm_path} run start
Restart=always
RestartSec=5
StandardOutput=journal
StandardError=journal
SyslogIdentifier={SERVICE_NAME}

[Install]
WantedBy=multi-user.target
"""
        ssh_exec(client, f"cat > /tmp/{SERVICE_NAME}.service << 'SVCEOF'\n{service_file}SVCEOF", label="Write service file (temp)")
        ssh_exec(client, f"echo {BASTION['password']} | sudo -S cp /tmp/{SERVICE_NAME}.service /etc/systemd/system/{SERVICE_NAME}.service", label="Install service file")
        ssh_exec(client, f"echo {BASTION['password']} | sudo -S systemctl daemon-reload", label="Reload systemd")
        ssh_exec(client, f"echo {BASTION['password']} | sudo -S systemctl enable {SERVICE_NAME}", label="Enable service")
        ssh_exec(client, f"echo {BASTION['password']} | sudo -S systemctl restart {SERVICE_NAME}", label="Start service")

        time.sleep(5)
        ssh_exec(client, f"echo {BASTION['password']} | sudo -S systemctl status {SERVICE_NAME} --no-pager -l 2>&1 | head -15", label="Service status")
        ssh_exec(client, f"curl -s --connect-timeout 5 -m 10 http://127.0.0.1:{APP_PORT}/ 2>&1 | head -10", timeout=15, label="Health check (local HTML)")
        
        print("\n  ✓ Step 3 complete!")
    finally:
        client.close()

if __name__ == "__main__":
    main()
