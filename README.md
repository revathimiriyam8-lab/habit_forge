# HabitForge — Habit and Goal Builder

HabitForge is a complete, offline-first personal habit, routine, and goal management platform built with **zero databases** and **zero external AI APIs**.

## Architecture

- **Primary Backend (Python + Django — Zero Database)**: `backend_django/` + `habitforge_api/`
  - Strictly `DATABASES = {}` (no SQLite, PostgreSQL, Django ORM, sessions, or admin).
  - Full REST API covering all 15 HabitForge modules with strict schema/date/time validation and atomic JSON persistence.
- **Specialized Analytics & Report Service (Python + Flask)**: `flask_analytics/app.py`
  - Dedicated localhost service (`127.0.0.1:8002`) computing deterministic daily/weekly/monthly analytics and JSON/CSV reports using Python standard `datetime`, `statistics`, and `csv` libraries.
- **Frontend & Dev Gateway**: React + TypeScript + Tailwind CSS + SVG visualizations served via Vite/Express (`server.ts` on port `3000`), supervising Django & Flask and mirroring state to Browser `localStorage` for offline continuity.
- **Local JSON Storage (`HabitForgeData/`)**:
  ```text
  HabitForgeData/
  ├── settings.json         # Theme, week start, date format, categories, dashboard layout
  ├── habits.json           # Habits, daily completion logs, timer sessions, reminders, activity
  ├── goals.json            # Goals, milestones, daily actions, weekly targets, checkpoints
  ├── routines.json         # Timed routines and daily step completions
  ├── challenges.json       # 7/21/30/custom day personal challenges
  ├── journal/
  │   └── entries.json      # Local journal entries, mood notes, habit & goal reflections
  ├── reports/              # Archived JSON/CSV report snapshots
  └── backups/              # Timestamped local backups & quarantined recovery files
  ```

## Running & Testing

```bash
# Install Python dependencies (if not already installed)
pip install -r requirements.txt

# Run the complete HabitForge platform (Express/Vite + Django + Flask) on port 3000
npm run dev

# Run Python backend & Flask pytest suite
pytest -v tests/python/test_habitforge_backend.py

# Run TypeScript engine tests
npm test

# Type-check & build production frontend
npm run lint
npm run build
```
