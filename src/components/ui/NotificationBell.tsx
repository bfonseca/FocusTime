'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Bell, Check } from 'lucide-react';
import { useSessionUser } from '@/lib/use-session';

interface BellNotification {
  id: string;
  type: string;
  title: string;
  body: string | null;
  link: string | null;
  readAt: string | null;
  createdAt: string;
}

export interface NotificationBellProps {
  className?: string;
}

export function NotificationBell({ className }: NotificationBellProps = {}) {
  const router = useRouter();
  const user = useSessionUser();
  const [unreadCount, setUnreadCount] = useState(0);
  const [open, setOpen] = useState(false);
  const [notifications, setNotifications] = useState<BellNotification[]>([]);
  const [loading, setLoading] = useState(false);
  const rootRef = useRef<HTMLDivElement | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/notifications?unread=1&limit=20', {
        cache: 'no-store',
        credentials: 'include',
      });
      if (!res.ok) {
        setNotifications([]);
        setUnreadCount(0);
        return;
      }
      const data = await res.json();
      setNotifications(Array.isArray(data?.notifications) ? data.notifications : []);
      setUnreadCount(Number(data?.unreadCount) || 0);
    } catch {
      // silencioso: o sino volta a tentar no próximo ciclo
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!user) {
      setNotifications([]);
      setUnreadCount(0);
      return;
    }
    void load();
    const interval = window.setInterval(() => void load(), 60000);
    return () => window.clearInterval(interval);
  }, [user, load]);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) setOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  const markRead = async (id: string) => {
    try {
      await fetch(`/api/notifications/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ read: true }),
      });
    } catch {
      // silencioso
    }
  };

  const markAllRead = async () => {
    try {
      const res = await fetch('/api/notifications', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ all: true }),
      });
      if (!res.ok) throw new Error('failed');
      setUnreadCount(0);
      setNotifications([]);
    } catch {
      await load();
    }
  };

  const openNotification = async (notification: BellNotification) => {
    await markRead(notification.id);
    setNotifications((prev) => prev.filter((n) => n.id !== notification.id));
    setUnreadCount((prev) => Math.max(0, prev - 1));
    setOpen(false);
    if (notification.link) {
      router.push(notification.link);
    }
  };

  if (!user) return null;

  return (
    <div ref={rootRef} className={`relative inline-flex items-center ${className ?? ''}`}>
      <button
        type="button"
        onClick={() => {
          setOpen((prev) => !prev);
          if (!open) void load();
        }}
        className="pill-track rounded-full p-2 relative"
        aria-label={`Notificações${unreadCount > 0 ? ` (${unreadCount} por ler)` : ''}`}
        aria-haspopup="menu"
        aria-expanded={open}
      >
        <Bell className="w-4 h-4" aria-hidden="true" />
        {unreadCount > 0 && (
          <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-[color:var(--accent)] text-[9px] font-label text-white flex items-center justify-center">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div
          role="menu"
          aria-label="Notificações"
          className="menu-surface absolute right-0 top-full mt-2 w-80 max-w-[calc(100vw-2rem)] max-h-[70vh] overflow-y-auto rounded-lg p-2 shadow-lg z-50 flex flex-col gap-1"
        >
          <div className="flex items-center justify-between px-1 pb-1">
            <span className="font-label text-[11px] text-muted">Notificações por ler</span>
            {notifications.length > 0 && (
              <button
                type="button"
                onClick={() => void markAllRead()}
                className="pill-track rounded-full px-2 py-1 font-label text-[10px] inline-flex items-center gap-1"
              >
                <Check className="w-3 h-3" aria-hidden="true" />
                Marcar todas
              </button>
            )}
          </div>
          {notifications.length === 0 ? (
            <p className="font-body text-[12px] text-muted px-1 py-4 text-center">
              {loading ? 'A carregar…' : 'Sem notificações por ler.'}
            </p>
          ) : (
            notifications.map((n) => (
              <button
                key={n.id}
                type="button"
                role="menuitem"
                onClick={() => void openNotification(n)}
                className="w-full text-left rounded-md px-2 py-2 hover:bg-[color:var(--bg-card-subtle)] flex items-start gap-2"
              >
                <span className="w-1.5 h-1.5 rounded-full bg-[color:var(--accent)] mt-1.5 shrink-0" aria-hidden="true" />
                <span className="flex-1 min-w-0">
                  <span className="block font-label text-[12px] leading-tight break-words">{n.title}</span>
                  {n.body && (
                    <span className="block font-body text-[11px] text-muted break-words">{n.body}</span>
                  )}
                </span>
                <span className="font-mono text-[9px] text-muted shrink-0 pt-0.5">
                  {new Date(n.createdAt).toLocaleTimeString('pt-PT', {
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </span>
              </button>
            ))
          )}
        </div>
      )}
    </div>
  );
}
