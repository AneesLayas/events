"""
Event Organizer — Health Check & Status
=================================================
"""
import paramiko, socket

BASTION = {
    "host":     "156.38.56.159",
    "port":     5601,
    "user":     "anis",
    "password": "Afl-kudo-5103660",
}
MANAGE = {
    "host":     "156.38.56.159",
    "port":     9054,
    "user":     "manage-vm",
    "password": r"H@D^&LiLBa$yVCcv!!",
}
DOMAIN = "events.digitalcloud.ly"

def ssh_exec(client, cmd, timeout=30):
    stdin, stdout, stderr = client.exec_command(cmd, timeout=timeout)
    out = stdout.read().decode("utf-8", errors="replace").strip()
    return out, stdout.channel.recv_exit_status()

def main():
    print("═" * 60 + "\n  EVENT ORGANIZER — DEPLOYMENT HEALTH CHECK\n" + "═" * 60)
    
    # --- Bastion VM Checks ---
    print("\n[1] Checking Bastion VM (App Server)...")
    try:
        b_client = paramiko.SSHClient()
        b_client.set_missing_host_key_policy(paramiko.AutoAddPolicy())
        b_client.connect(hostname=BASTION['host'], port=BASTION['port'], username=BASTION['user'], password=BASTION['password'], timeout=10)
        
        out, rc = ssh_exec(b_client, "node -v")
        print(f"  ✓ Node.js Version  : {out if rc == 0 else 'NOT INSTALLED'}")
        
        out, rc = ssh_exec(b_client, "echo Afl-kudo-5103660 | sudo -S systemctl is-active event-organizer")
        print(f"  ✓ App Service      : {'RUNNING' if out == 'active' else 'STOPPED/FAILED'}")
        
        out, rc = ssh_exec(b_client, "curl -sI --connect-timeout 3 http://127.0.0.1:3000 | head -1")
        print(f"  ✓ Local App HTTP   : {out.strip() if out else 'NO RESPONSE'}")
        b_client.close()
    except Exception as e:
        print(f"  ✗ Failed to connect or check Bastion: {e}")

    # --- Manage VM Checks ---
    print("\n[2] Checking Manage VM (Nginx Proxy)...")
    try:
        m_client = paramiko.SSHClient()
        m_client.set_missing_host_key_policy(paramiko.AutoAddPolicy())
        m_client.connect(hostname=MANAGE['host'], port=MANAGE['port'], username=MANAGE['user'], password=MANAGE['password'], timeout=10)
        
        out, rc = ssh_exec(m_client, f"cat /etc/nginx/sites-enabled/{DOMAIN} >/dev/null 2>&1 && echo 'ENABLED' || echo 'MISSING'")
        print(f"  ✓ Nginx Config     : {out}")
        
        out, rc = ssh_exec(m_client, f"sudo nginx -t 2>&1 | grep -i 'syntax is ok' && echo 'VALID' || echo 'INVALID'")
        print(f"  ✓ Nginx Syntax     : {'VALID' if 'VALID' in out else 'INVALID'}")
        
        # Check DNS internally
        out, rc = ssh_exec(m_client, f"dig +short {DOMAIN}")
        dns_ips = out.replace('\n', ', ') if out else 'NONE'
        print(f"  ✓ DNS Resolution   : {dns_ips}")
        
        # Check SSL
        out, rc = ssh_exec(m_client, f"sudo certbot certificates -d {DOMAIN} 2>/dev/null | grep 'Expiry Date'")
        if out:
            print(f"  ✓ SSL Certificate  : INSTALLED ({out.strip()})")
        else:
            print(f"  ✗ SSL Certificate  : NOT INSTALLED")
            
        m_client.close()
    except Exception as e:
        print(f"  ✗ Failed to connect or check Manage VM: {e}")
        
    print("\n" + "═" * 60)

if __name__ == "__main__":
    main()
