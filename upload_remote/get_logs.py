import paramiko
BASTION = {"host": "156.38.56.159", "port": 5601, "user": "anis", "password": "Afl-kudo-5103660"}
client = paramiko.SSHClient()
client.set_missing_host_key_policy(paramiko.AutoAddPolicy())
client.connect(hostname=BASTION['host'], port=BASTION['port'], username=BASTION['user'], password=BASTION['password'])
stdin, stdout, stderr = client.exec_command("echo Afl-kudo-5103660 | sudo -S journalctl -u event-organizer -n 30 --no-pager")
print(stdout.read().decode())
client.close()
