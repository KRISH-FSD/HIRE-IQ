"""Prepare private storage on the mounted volume before running HireIQ."""
import os
from pathlib import Path
import pwd
import secrets
import sys


def main():
    use_sqlite = not (os.getenv("DATABASE_URL") or os.getenv("MYSQL_URL"))
    storage = Path("/data/hireiq")
    os.umask(0o077)
    if os.geteuid() == 0:
        user = pwd.getpwnam("hireiq")
        if use_sqlite:
            # The volume root belongs to root. Own only our private subdirectory.
            os.umask(0o022)
            storage.parent.mkdir(exist_ok=True)
            os.umask(0o077)
            storage.mkdir(exist_ok=True)
            if storage.is_symlink():
                raise RuntimeError("Expected a directory at /data/hireiq")
            os.chown(storage, user.pw_uid, user.pw_gid, follow_symlinks=False)
        os.setgroups([])
        os.setgid(user.pw_gid)
        os.setuid(user.pw_uid)
        os.environ["HOME"] = user.pw_dir

    if use_sqlite:
        storage.mkdir(exist_ok=True)
        storage.chmod(0o700)
        os.environ["DATABASE_URL"] = f"sqlite:///{storage / 'hireiq.sqlite'}"
        if len(os.getenv("JWT_SECRET_KEY", "").strip()) < 32:
            if os.getenv("JWT_SECRET_KEY"):
                print("Ignoring short JWT_SECRET_KEY. Using a private generated SQLite signing key.")
            key = storage / ".jwt-secret"
            if not key.exists():
                with key.open("x", encoding="ascii") as stream:
                    stream.write(secrets.token_urlsafe(48))
            os.environ["JWT_SECRET_KEY"] = key.read_text(encoding="ascii").strip()
        if os.getenv("RAILWAY_ENVIRONMENT_ID") and os.getenv("RAILWAY_VOLUME_MOUNT_PATH") != "/data":
            print("WARNING: Mount a Railway volume at /data to retain SQLite data across deployments.")

    os.execv(sys.executable, [sys.executable, "/app/app.py"])


if __name__ == "__main__":
    main()
