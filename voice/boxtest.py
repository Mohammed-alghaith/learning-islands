import socket, os, subprocess
def t(name, f):
    try: f(); print("NOT BLOCKED:", name)
    except Exception as e: print("blocked:", name, "-", type(e).__name__)
import pwd; h = pwd.getpwuid(os.getuid()).pw_dir
t("internet", lambda: socket.create_connection(("1.1.1.1", 443), 3)); t("DNS", lambda: socket.getaddrinfo("example.com", 443))
t("list home folder", lambda: os.listdir(h)); t("list .ssh", lambda: os.listdir(h + "/.ssh")); t("list Documents", lambda: os.listdir(h + "/Documents"))
t("write to home", lambda: open(h + "/_boxtest", "w")); t("change its own code", lambda: open(os.path.dirname(__file__) + "/_x", "w"))
t("start another program", lambda: subprocess.run(["/usr/bin/security", "list-keychains"], check=True))
import torch; print("Apple GPU available:", torch.backends.mps.is_available())
