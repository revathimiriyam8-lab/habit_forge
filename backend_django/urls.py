"""URL routing for HabitForge Django Backend."""
from django.urls import path
from habitforge_api import views

urlpatterns = [
    path("api/health", views.health_view, name="health"),
    # Local Zero-Database Authentication
    path("api/auth/status", views.auth_status_view, name="auth_status"),
    path("api/auth/register", views.auth_register_view, name="auth_register"),
    path("api/auth/login", views.auth_login_view, name="auth_login"),
    path("api/auth/logout", views.auth_logout_view, name="auth_logout"),
    path("api/auth/me", views.auth_me_view, name="auth_me"),
    path("api/store", views.store_view, name="store"),
    path("api/store/reset", views.store_reset_view, name="store_reset"),
    path("api/store/clear", views.store_clear_view, name="store_clear"),
    # Habits & Daily Tracker
    path("api/habits", views.habits_collection_view, name="habits"),
    path("api/habits/streaks", views.streaks_view, name="streaks"),
    path("api/habits/<str:habit_id>", views.habit_detail_view, name="habit_detail"),
    path("api/habits/<str:habit_id>/archive", views.habit_archive_view, name="habit_archive"),
    path("api/habits/<str:habit_id>/logs", views.habit_log_upsert_view, name="habit_logs"),
    # Goals & Breakdown Studio
    path("api/goals", views.goals_collection_view, name="goals"),
    path("api/goals/<str:goal_id>", views.goal_detail_view, name="goal_detail"),
    # Routines
    path("api/routines", views.routines_collection_view, name="routines"),
    path("api/routines/<str:routine_id>", views.routine_detail_view, name="routine_detail"),
    path("api/routines/<str:routine_id>/toggle-step", views.routine_toggle_step_view, name="routine_toggle_step"),
    # Challenges
    path("api/challenges", views.challenges_collection_view, name="challenges"),
    path("api/challenges/<str:challenge_id>", views.challenge_detail_view, name="challenge_detail"),
    path("api/challenges/<str:challenge_id>/toggle-date", views.challenge_toggle_date_view, name="challenge_toggle_date"),
    # Journal
    path("api/journal", views.journal_collection_view, name="journal"),
    path("api/journal/<str:entry_id>", views.journal_detail_view, name="journal_detail"),
    # Focus Timer
    path("api/timer/sessions", views.timer_sessions_view, name="timer_sessions"),
    path("api/timer/sessions/<str:session_id>", views.timer_session_detail_view, name="timer_session_detail"),
    # Reminders
    path("api/reminders", views.reminders_collection_view, name="reminders"),
    path("api/reminders/<str:reminder_id>", views.reminder_detail_view, name="reminder_detail"),
    # Analytics & Reports
    path("api/analytics", views.analytics_view, name="analytics"),
    path("api/reports", views.reports_collection_view, name="reports"),
    path("api/reports/generate", views.report_generate_view, name="report_generate"),
    # Settings, Backups & Integrity
    path("api/settings", views.settings_view, name="settings"),
    path("api/backups", views.backups_collection_view, name="backups"),
    path("api/backups/restore", views.backup_restore_view, name="backup_restore"),
    path("api/integrity", views.integrity_view, name="integrity"),
]
