"""
Event Organizer — Step 4: Configure Nginx & SSL
=================================================
"""
import paramiko

MANAGE = {
    "host":     "156.38.56.159",
    "port":     9054,
    "user":     "manage-vm",
    "password": r"H@D^&LiLBa$yVCcv!!",
}
DOMAIN       = "events.digitalclouds.ly"
APP_PORT     = 3000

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
    print("\n" + "═" * 60 + "\n  STEP 4 — Configure Nginx & SSL\n" + "═" * 60)
    BASTION_INTERNAL_IP = "10.10.0.6"  
    client = paramiko.SSHClient()
    client.set_missing_host_key_policy(paramiko.AutoAddPolicy())
    client.connect(hostname=MANAGE['host'], port=MANAGE['port'], username=MANAGE['user'], password=MANAGE['password'], timeout=30, look_for_keys=False, allow_agent=False)
    print(f"  ✓ Connected to Manage VM")

    try:
        out, _, _ = ssh_exec(client, f"curl -s --connect-timeout 5 -m 10 http://{BASTION_INTERNAL_IP}:{APP_PORT}/ 2>&1", timeout=15, label=f"Test connectivity to bastion")
        if "html" not in out.lower() and "next" not in out.lower():
            for ip in ["10.10.0.6", "10.20.0.6", "172.16.0.6", "192.168.1.6"]:
                test_out, _, _ = ssh_exec(client, f"curl -s --connect-timeout 3 -m 5 http://{ip}:{APP_PORT}/ 2>&1")
                if "html" in test_out.lower() or "next" in test_out.lower():
                    BASTION_INTERNAL_IP = ip
                    print(f"  ✓ Found bastion at {ip}")
                    break

        nginx_config = f"""server {{
    listen 80;
    server_name {DOMAIN};

    access_log /var/log/nginx/{DOMAIN}.access.log;
    error_log  /var/log/nginx/{DOMAIN}.error.log;

    location / {{
        proxy_pass http://{BASTION_INTERNAL_IP}:{APP_PORT};
        proxy_http_version 1.1;

        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $remote_addr;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_set_header X-Client-IP $remote_addr;

        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_cache_bypass $http_upgrade;

        proxy_connect_timeout 120s;
        proxy_send_timeout 120s;
        proxy_read_timeout 120s;
        client_max_body_size 50M;
    }}

    location ~ /\\. {{ deny all; }}
}}"""
        ssh_exec(client, f"cat > /tmp/nginx_{DOMAIN} << 'NGINXEOF'\n{nginx_config}\nNGINXEOF", label="Write Nginx config (temp)")
        ssh_exec(client, f"sudo cp /tmp/nginx_{DOMAIN} /etc/nginx/sites-available/{DOMAIN}", label="Install Nginx config")
        ssh_exec(client, f"sudo ln -sf /etc/nginx/sites-available/{DOMAIN} /etc/nginx/sites-enabled/{DOMAIN}", label="Enable site")

        out, _, rc = ssh_exec(client, "sudo nginx -t 2>&1", label="Test Nginx config")
        if rc == 0: ssh_exec(client, "sudo systemctl reload nginx", label="Reload Nginx")
        else: return print("  ✗ Nginx config test failed!")

        ssh_exec(client, f"sudo certbot --nginx -d {DOMAIN} --non-interactive --agree-tos --email anis@kudo.ly 2>&1", timeout=120, label="Obtain SSL cert")
        ssh_exec(client, f"curl -sI --connect-timeout 5 -m 10 --resolve {DOMAIN}:443:127.0.0.1 https://{DOMAIN}/ 2>&1 | head -10", timeout=15, label="Verify HTTPS")
        print("\n  ✓ Step 4 complete!")
    finally:
        client.close()

if __name__ == "__main__":
    main()
