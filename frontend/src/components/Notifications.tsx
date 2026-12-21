import { useCallback, useEffect, useState } from "react";
import {
  Bell,
  CheckCheck,
  CheckCircle2,
  Trash2,
  RefreshCw,
  MessageCircle,
  CalendarDays,
  ShieldCheck,
  AlertCircle,
} from "lucide-react";
import axios from "axios";
import api from "../services/api";

type NotificationItem = {
  id: number;
  user_id: number;
  title: string;
  message: string;
  notification_type: string;
  is_read: boolean;
  created_at: string;
};

function Notifications() {
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [actionLoading, setActionLoading] = useState<number | string | null>(
    null
  );

  const loadNotifications = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const response = await api.get("/notifications");

      const data = response.data;
      const items = Array.isArray(data)
        ? data
        : Array.isArray(data?.notifications)
          ? data.notifications
          : [];

      setNotifications(items);
    } catch (err: unknown) {
      if (
        axios.isAxiosError(err) &&
        typeof err.response?.data?.detail === "string"
      ) {
        setError(err.response.data.detail);
      } else {
        setError("Unable to load notifications. Please try again.");
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadNotifications();
  }, [loadNotifications]);

  const unreadCount = notifications.filter(
    (notification) => !notification.is_read
  ).length;

  const markAsRead = async (notificationId: number) => {
    setActionLoading(notificationId);
    setError("");

    try {
      await api.patch(`/notifications/${notificationId}`, {
        is_read: true,
      });

      setNotifications((previous) =>
        previous.map((notification) =>
          notification.id === notificationId
            ? { ...notification, is_read: true }
            : notification
        )
      );
    } catch {
      setError("Unable to update this notification.");
    } finally {
      setActionLoading(null);
    }
  };

  const markAllAsRead = async () => {
    if (unreadCount === 0) return;

    setActionLoading("mark-all");
    setError("");

    try {
      await api.patch("/notifications/mark-all-read");

      setNotifications((previous) =>
        previous.map((notification) => ({
          ...notification,
          is_read: true,
        }))
      );
    } catch {
      setError("Unable to mark all notifications as read.");
    } finally {
      setActionLoading(null);
    }
  };

  const deleteNotification = async (notificationId: number) => {
    setActionLoading(notificationId);
    setError("");

    try {
      await api.delete(`/notifications/${notificationId}`);

      setNotifications((previous) =>
        previous.filter(
          (notification) => notification.id !== notificationId
        )
      );
    } catch {
      setError("Unable to delete this notification.");
    } finally {
      setActionLoading(null);
    }
  };

  const clearAllNotifications = async () => {
    if (notifications.length === 0) return;

    const confirmed = window.confirm(
      "Are you sure you want to delete all notifications?"
    );

    if (!confirmed) return;

    setActionLoading("clear-all");
    setError("");

    try {
      await api.delete("/notifications");
      setNotifications([]);
    } catch {
      setError("Unable to clear notifications.");
    } finally {
      setActionLoading(null);
    }
  };

  const formatDate = (dateValue: string) => {
    const date = new Date(dateValue);

    if (Number.isNaN(date.getTime())) {
      return "Date unavailable";
    }

    return date.toLocaleString([], {
      dateStyle: "medium",
      timeStyle: "short",
    });
  };

  const getNotificationIcon = (type: string) => {
    switch (type.toLowerCase()) {
      case "appointment":
        return <CalendarDays size={20} />;

      case "security":
        return <ShieldCheck size={20} />;

      case "chat":
        return <MessageCircle size={20} />;

      default:
        return <Bell size={20} />;
    }
  };

  return (
    <div className="secondary-page">
      <div className="page-heading">
        <div>
          <div className="eyebrow">
            <Bell size={14} />
            UPDATES & ACTIVITY
          </div>

          <h1>Notifications.</h1>

          <p>
            View and manage updates from your MediAssist AI workspace.
          </p>
        </div>

        <div className="heading-icon">
          <Bell size={27} />
        </div>
      </div>

      <div className="overview-stats">
        <div className="overview-card">
          <div className="stat-icon blue">
            <Bell size={21} />
          </div>
          <span>Total notifications</span>
          <strong>{notifications.length}</strong>
          <small>Saved notifications</small>
        </div>

        <div className="overview-card">
          <div className="stat-icon purple">
            <AlertCircle size={21} />
          </div>
          <span>Unread notifications</span>
          <strong>{unreadCount}</strong>
          <small>Waiting for your attention</small>
        </div>

        <div className="overview-card">
          <div className="stat-icon green">
            <CheckCircle2 size={21} />
          </div>
          <span>Read notifications</span>
          <strong>{notifications.length - unreadCount}</strong>
          <small>Already reviewed</small>
        </div>
      </div>

      <div className="dashboard-card" style={{ marginTop: "24px" }}>
        <div className="section-heading">
          <div>
            <h2>Your notifications</h2>
            <p>
              {unreadCount > 0
                ? `You have ${unreadCount} unread notification(s).`
                : "You're all caught up."}
            </p>
          </div>

          <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
            <button
              className="text-action"
              onClick={() => void loadNotifications()}
              disabled={loading}
            >
              <RefreshCw size={15} />
              {loading ? "Refreshing..." : "Refresh"}
            </button>

            <button
              className="text-action"
              onClick={() => void markAllAsRead()}
              disabled={unreadCount === 0 || actionLoading !== null}
            >
              <CheckCheck size={15} />
              Mark all read
            </button>

            <button
              className="text-action"
              onClick={() => void clearAllNotifications()}
              disabled={notifications.length === 0 || actionLoading !== null}
            >
              <Trash2 size={15} />
              Clear all
            </button>
          </div>
        </div>

        {error && <p className="auth-error">{error}</p>}

        {loading ? (
          <div className="empty-state">
            <Bell size={30} />
            <h2>Loading notifications...</h2>
            <p>Retrieving your saved notifications.</p>
          </div>
        ) : notifications.length === 0 ? (
          <div className="empty-state">
            <Bell size={32} />
            <h2>No notifications yet</h2>
            <p>
              Notifications generated by your MediAssist workspace will
              appear here.
            </p>
          </div>
        ) : (
          <div className="history-list">
            {notifications.map((notification) => (
              <div
                className="activity-row"
                key={notification.id}
                style={{
                  background: notification.is_read
                    ? "transparent"
                    : "rgba(57, 120, 213, 0.06)",
                  borderRadius: "12px",
                  padding: "16px",
                  marginBottom: "10px",
                }}
              >
                <div className="activity-icon">
                  {getNotificationIcon(notification.notification_type)}
                </div>

                <div
                  className="history-conversation-info"
                  style={{ flex: 1 }}
                >
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: "8px",
                      flexWrap: "wrap",
                    }}
                  >
                    <strong>{notification.title}</strong>

                    {!notification.is_read && (
                      <span className="feature-status">Unread</span>
                    )}
                  </div>

                  <p style={{ marginTop: "6px" }}>
                    {notification.message}
                  </p>

                  <p style={{ marginTop: "6px" }}>
                    {formatDate(notification.created_at)}
                    {" · "}
                    {notification.notification_type}
                  </p>
                </div>

                <div style={{ display: "flex", gap: "8px" }}>
                  {!notification.is_read && (
                    <button
                      className="text-action"
                      onClick={() => void markAsRead(notification.id)}
                      disabled={actionLoading !== null}
                      title="Mark as read"
                    >
                      <CheckCheck size={17} />
                    </button>
                  )}

                  <button
                    className="text-action"
                    onClick={() =>
                      void deleteNotification(notification.id)
                    }
                    disabled={actionLoading !== null}
                    title="Delete notification"
                  >
                    <Trash2 size={17} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export default Notifications;