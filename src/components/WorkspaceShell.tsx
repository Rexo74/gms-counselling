import React, { useState } from 'react';
import {
  Bell,
  CalendarDays,
  ClipboardList,
  Clock,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquare,
  Settings,
  ShieldCheck,
  X,
} from 'lucide-react';
import { getRoleLabel } from '../lib/constants';
import type { AppView, UserProfile } from '../types';
import { Avatar } from './Avatar';

interface WorkspaceShellProps {
  user: UserProfile;
  activeView: AppView;
  onNavigate: (view: AppView) => void;
  unreadNotifications: number;
  unreadMessages: number;
  urgentCount: number;
  onSignOut: () => Promise<void>;
  children: React.ReactNode;
}

const VIEW_LABELS: Record<AppView, string> = {
  overview: 'Overview',
  book: 'Book session',
  sessions: 'Sessions & schedule',
  messages: 'Private messages',
  availability: 'Weekly availability',
  notifications: 'Reminders & alerts',
  admin: 'Admin console',
  settings: 'Profile & preferences',
};

export function WorkspaceShell({
  user,
  activeView,
  onNavigate,
  unreadNotifications,
  unreadMessages,
  urgentCount,
  onSignOut,
  children,
}: WorkspaceShellProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const isStaff = user.role === 'counselor' || user.role === 'admin';
  const isAdmin = user.role === 'admin';

  const navItems: {
    id: AppView;
    label: string;
    icon: React.FC<{ className?: string }>;
    badge?: number;
    urgent?: boolean;
  }[] = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    ...(user.role === 'student'
      ? [{ id: 'book' as AppView, label: 'Book session', icon: CalendarDays }]
      : []),
    {
      id: 'sessions',
      label: isStaff ? 'Sessions & triage' : 'My sessions',
      icon: ClipboardList,
      badge: isStaff && urgentCount > 0 ? urgentCount : undefined,
      urgent: isStaff && urgentCount > 0,
    },
    {
      id: 'messages',
      label: 'Messages',
      icon: MessageSquare,
      badge: unreadMessages > 0 ? unreadMessages : undefined,
    },
    ...(isStaff
      ? [{ id: 'availability' as AppView, label: 'Availability', icon: Clock }]
      : []),
    {
      id: 'notifications',
      label: 'Reminders',
      icon: Bell,
      badge: unreadNotifications > 0 ? unreadNotifications : undefined,
    },
    ...(isAdmin
      ? [{ id: 'admin' as AppView, label: 'Admin console', icon: ShieldCheck }]
      : []),
    { id: 'settings', label: 'Settings', icon: Settings },
  ];

  function handleNav(view: AppView) {
    onNavigate(view);
    setMobileMenuOpen(false);
  }

  const roleLabel = getRoleLabel(user.role);

  const sidebarContent = (
    <div className="h-full flex flex-col bg-[var(--color-surface)] border-r border-[var(--color-border-stone)]">
      <div className="h-16 px-6 flex items-center justify-between border-b border-[var(--color-border-stone)]">
        <button
          type="button"
          onClick={() => handleNav('overview')}
          className="font-display text-lg font-medium tracking-tight text-[var(--color-ink)] cursor-pointer whitespace-nowrap"
        >
          GMS Counseling
        </button>
        <button
          type="button"
          onClick={() => setMobileMenuOpen(false)}
          aria-label="Close navigation"
          className="lg:hidden p-1.5 text-[var(--color-ink-muted)] hover:text-[var(--color-ink)] cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <nav className="flex-1 px-3 py-5 space-y-1 overflow-y-auto" aria-label="Primary">
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = activeView === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleNav(item.id)}
              className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                active
                  ? 'bg-[var(--color-sanctuary-soft)] text-[var(--color-sanctuary)]'
                  : 'text-[var(--color-ink-secondary)] hover:bg-[var(--color-surface-warm)] hover:text-[var(--color-ink)]'
              }`}
            >
              <span className="flex items-center gap-3 min-w-0">
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </span>
              {item.badge !== undefined && (
                <span
                  className={`font-mono text-[11px] font-medium tabular-nums px-1.5 py-0.5 rounded ${
                    item.urgent
                      ? 'bg-[var(--color-urgent-bg)] text-[var(--color-urgent)]'
                      : 'bg-[var(--color-surface-sage)] text-[var(--color-sanctuary)]'
                  }`}
                >
                  {item.badge}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      <div className="p-4 border-t border-[var(--color-border-stone)]">
        <div className="flex items-center gap-3 mb-3">
          <Avatar name={user.displayName} src={user.photoURL} size="sm" />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-medium text-[var(--color-ink)] truncate">
              {user.displayName}
            </p>
            <p className="text-xs text-[var(--color-ink-muted)] truncate">
              {roleLabel} · Jakarta
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onSignOut}
          className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg border border-[var(--color-border-stone)] text-xs font-medium text-[var(--color-ink-secondary)] hover:text-[var(--color-ink)] hover:bg-[var(--color-surface-warm)] transition-colors cursor-pointer"
        >
          <LogOut className="w-3.5 h-3.5" />
          Sign out
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[var(--color-canvas)] flex">
      {/* Desktop persistent sidebar */}
      <aside className="hidden lg:block w-[248px] shrink-0 sticky top-0 h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile slide-over sidebar */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-40 lg:hidden flex">
          <div
            className="fixed inset-0 bg-[#1F2A24]/30"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="relative w-[264px] max-w-[82vw] h-full z-50">{sidebarContent}</div>
        </div>
      )}

      {/* Main area */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="h-16 bg-[var(--color-canvas)]/95 border-b border-[var(--color-border-stone)] px-5 lg:px-8 flex items-center justify-between gap-4 sticky top-0 z-20">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation"
              className="lg:hidden p-2 -ml-2 text-[var(--color-ink-secondary)] hover:text-[var(--color-ink)] cursor-pointer"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="text-[var(--color-ink-muted)] hidden sm:inline whitespace-nowrap">
                Global Mandiri Jakarta
              </span>
              <span className="text-[var(--color-border-strong)] hidden sm:inline">/</span>
              <h1 className="font-sans text-sm font-semibold text-[var(--color-ink)] truncate">
                {VIEW_LABELS[activeView]}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => onNavigate('notifications')}
              aria-label={`Reminders and notifications (${unreadNotifications} unread)`}
              className="relative inline-flex items-center justify-center w-9 h-9 rounded-lg border border-[var(--color-border-stone)] bg-[var(--color-surface)] text-[var(--color-ink-secondary)] hover:text-[var(--color-ink)] transition-colors cursor-pointer"
            >
              <Bell className="w-4 h-4" />
              {unreadNotifications > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-[var(--color-sanctuary)] text-white font-mono text-[10px] font-medium flex items-center justify-center tabular-nums">
                  {unreadNotifications > 9 ? '9+' : unreadNotifications}
                </span>
              )}
            </button>
            {user.role === 'student' && (
              <button
                type="button"
                onClick={() => onNavigate('book')}
                className="px-3.5 py-2 rounded-lg bg-[var(--color-sanctuary)] hover:bg-[var(--color-sanctuary-hover)] text-white text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Book session
              </button>
            )}
          </div>
        </header>

        <main className="flex-1 px-5 py-6 lg:px-8 lg:py-8 max-w-[1200px] w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
