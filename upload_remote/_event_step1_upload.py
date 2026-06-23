"""
Event Organizer — Step 1: Package and Upload
=================================================
"""
import paramiko, os, tarfile, tempfile, time

BASTION = {
    "host":     "156.38.56.159",
    "port":     5601,
    "user":     "anis",
    "password": "Afl-kudo-5103660",
}
LOCAL_APP    = r"C:\Users\anees\OneDrive\Desktop\DigitalClouds\event-organizer"
APP_DIR      = "/opt/event-organizer"

def ssh_exec(client, cmd, timeout=60, label=""):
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

def exclude_files(tarinfo):
    exclusions = ["node_modules", ".git", ".next", "dist", ".DS_Store"]
    if any(os.path.basename(tarinfo.name) == excl for excl in exclusions): return None
    return tarinfo

def main():
    print("\n" + "═" * 60 + "\n  STEP 1 — Package, Upload, and Extract\n" + "═" * 60)
    tar_path = os.path.join(tempfile.gettempdir(), "event-organizer.tar.gz")
    print(f"\n  Creating tarball: {tar_path}")
    with tarfile.open(tar_path, "w:gz") as tar:
        tar.add(LOCAL_APP, arcname="event-organizer", filter=exclude_files)
    print(f"  Done — {os.path.getsize(tar_path) / (1024 * 1024):.1f} MB")

    client = paramiko.SSHClient()
    client.set_missing_host_key_policy(paramiko.AutoAddPolicy())
    client.connect(hostname=BASTION['host'], port=BASTION['port'], username=BASTION['user'], password=BASTION['password'], timeout=30, look_for_keys=False, allow_agent=False)
    print(f"  ✓ Connected to Bastion VM")

    try:
        remote_tar = "/tmp/event-organizer.tar.gz"
        print(f"\n  Uploading → {remote_tar} …")
        sftp = client.open_sftp()
        try:
            last_print = [time.time()]
            def progress(sent, total):
                now = time.time()
                if now - last_print[0] > 3:
                    print(f"    … {sent * 100 // total}%  ({sent // 1024}KB / {total // 1024}KB)")
                    last_print[0] = now
            sftp.put(tar_path, remote_tar, callback=progress)
            
            local_env = os.path.join(LOCAL_APP, ".env")
            env_uploaded = False
            if os.path.exists(local_env):
                print(f"  Uploading local .env file...")
                sftp.put(local_env, "/tmp/event-organizer-env")
                env_uploaded = True
        finally:
            sftp.close()
        
        ssh_exec(client, f"echo {BASTION['password']} | sudo -S mkdir -p {APP_DIR}", label="Create app directory")
        ssh_exec(client, f"echo {BASTION['password']} | sudo -S tar -xzf {remote_tar} -C /opt/", label="Extract tarball")
        
        if env_uploaded:
            ssh_exec(client, f"echo {BASTION['password']} | sudo -S cp /tmp/event-organizer-env {APP_DIR}/.env", label="Copy .env file")
            ssh_exec(client, f"rm -f /tmp/event-organizer-env")

        ssh_exec(client, f"echo {BASTION['password']} | sudo -S chown -R anis:anis {APP_DIR}", label="Fix ownership")
        ssh_exec(client, f"rm -f {remote_tar}", label="Clean up tarball")
        ssh_exec(client, f"ls -la {APP_DIR}/ | head -10", label="Verify extraction")
        
        print("\n  ✓ Step 1 complete!")
    finally:
        client.close()

if __name__ == "__main__":
    main()
