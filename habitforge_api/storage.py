"""
Thread-safe Atomic Local JSON File Storage for HabitForge.
Zero Database: reads and writes strictly under HabitForgeData/:
- settings.json
- habits.json
- goals.json
- routines.json
- challenges.json
- journal/entries.json
- reports/
- backups/

Includes automatic corruption quarantine & recovery.
"""
from __future__ import annotations

import json
import os
import secrets
import shutil
import threading
import time
from datetime import datetime
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

from django.conf import settings as django_settings

from .engine import create_sample_store
from .validators import resolve_confined_file, validate_store_integrity

_LOCK = threading.RLock()


def generate_id(prefix: str = "hf") -> str:
    ts = int(time.time() * 1000)
    rand = secrets.token_hex(4)
    return f"{prefix}_{ts:x}_{rand}"


class LocalJsonStorage:
    def __init__(self, data_root: Optional[Path] = None) -> None:
        self.data_root = Path(data_root or django_settings.DATA_ROOT).resolve()
        self.journal_dir = self.data_root / "journal"
        self.reports_dir = self.data_root / "reports"
        self.backups_dir = self.data_root / "backups"

    def ensure_dirs(self) -> None:
        for d in (self.data_root, self.journal_dir, self.reports_dir, self.backups_dir):
            d.mkdir(parents=True, exist_ok=True)

    def _atomic_write_json(self, file_path: Path, payload: Any) -> None:
        self.ensure_dirs()
        tmp_path = file_path.with_suffix(file_path.suffix + f".{secrets.token_hex(4)}.tmp")
        with open(tmp_path, "w", encoding="utf-8") as f:
            json.dump(payload, f, indent=2, ensure_ascii=False)
            f.flush()
            os.fsync(f.fileno())
        os.replace(tmp_path, file_path)

    def _read_json_with_recovery(self, file_path: Path, fallback: Any) -> Tuple[Any, bool]:
        """Returns (data, recovered_from_corruption)."""
        if not file_path.exists():
            return fallback, False
        try:
            with open(file_path, "r", encoding="utf-8") as f:
                return json.load(f), False
        except (json.JSONDecodeError, OSError):
            # Quarantine corrupted file into backups/ so user data is never silently lost
            self.ensure_dirs()
            stamp = datetime.utcnow().strftime("%Y%m%dT%H%M%SZ")
            quarantine = self.backups_dir / f"corrupt_{file_path.name}_{stamp}.bak"
            try:
                shutil.copy2(file_path, quarantine)
            except OSError:
                pass
            self._atomic_write_json(file_path, fallback)
            return fallback, True

    def write_store(self, store: Dict[str, Any]) -> None:
        with _LOCK:
            self.ensure_dirs()
            self._atomic_write_json(self.data_root / "settings.json", store.get("settings") or {})
            self._atomic_write_json(
                self.data_root / "habits.json",
                {
                    "habits": store.get("habits") or [],
                    "logs": store.get("logs") or [],
                    "activities": store.get("activities") or [],
                    "timerSessions": store.get("timerSessions") or [],
                    "reminders": store.get("reminders") or [],
                },
            )
            self._atomic_write_json(self.data_root / "goals.json", store.get("goals") or [])
            self._atomic_write_json(self.data_root / "routines.json", store.get("routines") or [])
            self._atomic_write_json(self.data_root / "challenges.json", store.get("challenges") or [])
            self._atomic_write_json(self.journal_dir / "entries.json", store.get("journal") or [])

    def load_store(self) -> Dict[str, Any]:
        with _LOCK:
            self.ensure_dirs()
            settings_path = self.data_root / "settings.json"
            habits_path = self.data_root / "habits.json"
            if not settings_path.exists() or not habits_path.exists():
                sample = create_sample_store()
                self.write_store(sample)
                return sample

            fallback = create_sample_store()
            settings_data, _ = self._read_json_with_recovery(settings_path, fallback["settings"])
            habits_bundle, _ = self._read_json_with_recovery(
                habits_path,
                {
                    "habits": fallback["habits"],
                    "logs": fallback["logs"],
                    "activities": fallback["activities"],
                    "timerSessions": fallback["timerSessions"],
                    "reminders": fallback["reminders"],
                },
            )
            goals_data, _ = self._read_json_with_recovery(self.data_root / "goals.json", fallback["goals"])
            routines_data, _ = self._read_json_with_recovery(self.data_root / "routines.json", fallback["routines"])
            challenges_data, _ = self._read_json_with_recovery(self.data_root / "challenges.json", fallback["challenges"])
            journal_data, _ = self._read_json_with_recovery(self.journal_dir / "entries.json", fallback["journal"])

            if not isinstance(habits_bundle, dict):
                habits_bundle = {}

            return {
                "version": 1,
                "settings": settings_data if isinstance(settings_data, dict) else fallback["settings"],
                "habits": habits_bundle.get("habits") if isinstance(habits_bundle.get("habits"), list) else [],
                "logs": habits_bundle.get("logs") if isinstance(habits_bundle.get("logs"), list) else [],
                "goals": goals_data if isinstance(goals_data, list) else [],
                "routines": routines_data if isinstance(routines_data, list) else [],
                "challenges": challenges_data if isinstance(challenges_data, list) else [],
                "journal": journal_data if isinstance(journal_data, list) else [],
                "timerSessions": habits_bundle.get("timerSessions") if isinstance(habits_bundle.get("timerSessions"), list) else [],
                "reminders": habits_bundle.get("reminders") if isinstance(habits_bundle.get("reminders"), list) else [],
                "activities": habits_bundle.get("activities") if isinstance(habits_bundle.get("activities"), list) else [],
            }

    def list_backups(self) -> List[Dict[str, Any]]:
        with _LOCK:
            self.ensure_dirs()
            items: List[Dict[str, Any]] = []
            for path in sorted(self.backups_dir.glob("*.json"), reverse=True):
                stat = path.stat()
                data, _ = self._read_json_with_recovery(path, {})
                items.append(
                    {
                        "filename": path.name,
                        "createdAt": datetime.utcfromtimestamp(stat.st_mtime).isoformat() + "Z",
                        "sizeBytes": stat.st_size,
                        "habitCount": len(data.get("habits", [])) if isinstance(data, dict) else 0,
                        "goalCount": len(data.get("goals", [])) if isinstance(data, dict) else 0,
                    }
                )
            return items

    def create_backup(self) -> Tuple[str, List[Dict[str, Any]]]:
        with _LOCK:
            store = self.load_store()
            stamp = datetime.utcnow().strftime("%Y-%m-%dT%H-%M-%S-%fZ")
            filename = f"habitforge_backup_{stamp}.json"
            self._atomic_write_json(self.backups_dir / filename, store)
            return filename, self.list_backups()

    def restore_backup(self, filename: str) -> Tuple[Optional[Dict[str, Any]], Optional[str]]:
        with _LOCK:
            target = resolve_confined_file(self.backups_dir, filename)
            if target is None:
                return None, "Invalid backup filename."
            if not target.exists():
                return None, "Backup file not found."
            try:
                with open(target, "r", encoding="utf-8") as f:
                    data = json.load(f)
            except (json.JSONDecodeError, OSError):
                return None, "Backup file is unreadable or corrupt JSON."

            check = validate_store_integrity(data)
            if not check["valid"]:
                return None, "Backup failed integrity validation: " + "; ".join(check["errors"])

            self.write_store(data)
            return data, None

    def list_reports(self) -> List[Dict[str, Any]]:
        with _LOCK:
            self.ensure_dirs()
            out: List[Dict[str, Any]] = []
            for path in sorted(
                list(self.reports_dir.glob("*.json")) + list(self.reports_dir.glob("*.csv")),
                key=lambda p: p.name,
                reverse=True,
            ):
                stat = path.stat()
                fmt = "csv" if path.suffix == ".csv" else "json"
                rtype = "weekly"
                for candidate in ("weekly", "monthly", "habits", "goals"):
                    if path.name.startswith(f"report_{candidate}_"):
                        rtype = candidate
                        break
                out.append(
                    {
                        "filename": path.name,
                        "type": rtype,
                        "format": fmt,
                        "createdAt": datetime.utcfromtimestamp(stat.st_mtime).isoformat() + "Z",
                        "sizeBytes": stat.st_size,
                    }
                )
            return out

    def save_report(self, report_type: str, fmt: str, content: Any) -> Tuple[str, List[Dict[str, Any]]]:
        with _LOCK:
            self.ensure_dirs()
            stamp = datetime.utcnow().strftime("%Y-%m-%dT%H-%M-%S-%fZ")
            ext = "csv" if fmt == "csv" else "json"
            filename = f"report_{report_type}_{stamp}.{ext}"
            target = self.reports_dir / filename
            if ext == "csv":
                tmp = target.with_suffix(".csv.tmp")
                with open(tmp, "w", encoding="utf-8") as f:
                    f.write(str(content or ""))
                    f.flush()
                    os.fsync(f.fileno())
                os.replace(tmp, target)
            else:
                self._atomic_write_json(target, content if content is not None else {})
            return filename, self.list_reports()

    def integrity_audit(self) -> Dict[str, Any]:
        with _LOCK:
            store = self.load_store()
            validation = validate_store_integrity(store)
            files = []
            for rel in (
                "settings.json",
                "habits.json",
                "goals.json",
                "routines.json",
                "challenges.json",
                "journal/entries.json",
            ):
                full = self.data_root / rel
                exists = full.exists()
                files.append(
                    {
                        "file": f"HabitForgeData/{rel}",
                        "exists": exists,
                        "sizeBytes": full.stat().st_size if exists else 0,
                    }
                )
            return {**validation, "files": files}

    def load_accounts(self) -> List[Dict[str, Any]]:
        with _LOCK:
            self.ensure_dirs()
            accounts_path = self.data_root / "accounts.json"
            data, _ = self._read_json_with_recovery(accounts_path, [])
            if not isinstance(data, list):
                return []
            return [a for a in data if isinstance(a, dict)]

    def save_accounts(self, accounts: List[Dict[str, Any]]) -> None:
        with _LOCK:
            self.ensure_dirs()
            self._atomic_write_json(self.data_root / "accounts.json", accounts)

    def has_accounts(self) -> bool:
        return len(self.load_accounts()) > 0


def get_storage() -> LocalJsonStorage:
    return LocalJsonStorage()
