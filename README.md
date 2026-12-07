# HabitForge — Habit and Goal Builder

HabitForge is a personal productivity and habit-building platform designed to help users develop consistent routines, achieve meaningful goals, and understand their progress through detailed analytics.

It combines habit tracking, goal management, routine planning, journaling, productivity timers, and progress visualization in one organized workspace.

## Features

### Dashboard
- View daily habits and goals.
- Track daily completion progress.
- Display streaks and milestones.
- Review upcoming tasks.
- Monitor overall productivity.

### Habit Management
- Create, edit, and delete habits.
- Set daily, weekly, or custom schedules.
- Configure habit categories.
- Track completion status.
- Maintain habit streaks.
- Add notes to habit entries.

### Goal Management
- Create short-term and long-term goals.
- Set deadlines and milestones.
- Break large goals into smaller tasks.
- Track goal completion percentages.
- Monitor overdue and completed goals.

### Calendar and Routine Planner
- View habits and goals in a calendar.
- Organize daily and weekly routines.
- Plan recurring activities.
- Review historical completion records.

### Analytics and Reports
- Visualize habit consistency.
- Analyze completion rates.
- Compare weekly and monthly performance.
- Track streak history.
- Identify productivity patterns.
- Export progress reports.

### Productivity Tools
- Built-in Pomodoro timer.
- Focus sessions.
- Daily planning.
- Personal journal.
- Custom challenges.
- Milestone tracking.
- Reminder configuration.

### Data Management
- Local project storage.
- Import and export user data.
- JSON backup and restore.
- Persistent browser storage.
- Data reset and management controls.

## Technology Stack

- Python
- Django
- Flask for optional specialized services
- HTML5
- CSS3
- JavaScript
- Chart.js
- Pandas
- NumPy
- Local JSON file storage
- Browser LocalStorage and IndexedDB

## Architecture

HabitForge follows a local-first architecture.

Django provides the primary application structure and server-side functionality. JavaScript manages interactive dashboards, timers, calendar views, and visualizations.

User data is stored locally using JSON files and browser storage. No external database is required.

## Privacy and Storage

- No external AI APIs.
- No API keys required.
- No database server.
- No mandatory cloud synchronization.
- Local data storage.
- User-controlled backups and exports.

## Getting Started

Clone the repository:

```bash
git clone https://github.com/yourusername/habitforge.git
cd habitforge
```

Create a virtual environment:

```bash
python -m venv venv
```

Activate it:

Windows:

```bash
venv\Scripts\activate
```

Linux/macOS:

```bash
source venv/bin/activate
```

Install dependencies:

```bash
pip install -r requirements.txt
```

Run the application:

```bash
python manage.py runserver
```

Open:

```text
http://127.0.0.1:8000/
```

## Project Goals

HabitForge aims to provide a complete personal growth environment where users can build better habits, organize their goals, maintain routines, and measure their progress over time.

## License

This project is intended for educational and development purposes. Add your chosen license before distributing the repository.
