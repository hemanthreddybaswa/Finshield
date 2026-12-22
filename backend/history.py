"""Local SQLite archive. Each write holds one immutable experiment snapshot."""
import json
import os
import sqlite3
from contextlib import contextmanager
from pathlib import Path

DEFAULT = Path(__file__).resolve().parents[1] / "data" / "finshield.sqlite3"


@contextmanager
def connection():
    path = Path(os.environ.get("FINSHIELD_DB", DEFAULT))
    path.parent.mkdir(parents=True, exist_ok=True)
    db = sqlite3.connect(path, timeout=10)
    db.row_factory = sqlite3.Row
    try:
        with db:
            db.execute("""CREATE TABLE IF NOT EXISTS experiments (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                name TEXT NOT NULL, kind TEXT NOT NULL, version TEXT NOT NULL,
                created TEXT DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
                settings TEXT NOT NULL, summary TEXT NOT NULL, result TEXT NOT NULL
            )""")
            yield db
    finally:
        db.close()


def unpack(row):
    item = dict(row)
    for field in ("settings", "summary", "result"):
        if field in item:
            item[field] = json.loads(item[field])
    return item


def save(name, kind, version, settings, summary, result):
    with connection() as db:
        cursor = db.execute("""INSERT INTO experiments
            (name,kind,version,settings,summary,result) VALUES (?,?,?,?,?,?)""",
            (name, kind, version, json.dumps(settings), json.dumps(summary), json.dumps(result)))
        return cursor.lastrowid


def recent():
    with connection() as db:
        return [unpack(r) for r in db.execute("""SELECT id,name,kind,version,created,
            settings,summary FROM experiments ORDER BY id DESC""")]


def read(item_id):
    with connection() as db:
        row = db.execute("SELECT * FROM experiments WHERE id=?", (item_id,)).fetchone()
        return unpack(row) if row else None


def remove(item_id):
    with connection() as db:
        return db.execute("DELETE FROM experiments WHERE id=?", (item_id,)).rowcount
