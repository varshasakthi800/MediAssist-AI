
import { useEffect, useState } from "react";
import {
  Bell,
  BellRing,
  BellOff,
  ShieldCheck,
} from "lucide-react";

import {
  enablePushNotifications,
  disablePushNotifications,
  isPushNotificationSupported,
} from "../services/pushNotifications";

export default function PushNotificationSettings() {
  const [supported] = useState(
    () => isPushNotificationSupported()
  );

  const [permission, setPermission] =
    useState<NotificationPermission>(
      () =>
        typeof Notification !== "undefined"
          ? Notification.permission
          : "default"
    );

  const [enabled, setEnabled] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    async function checkSubscription() {
      if (!supported) return;

      try {
        const registration =
          await navigator.serviceWorker.getRegistration("/");

        const subscription =
          await registration?.pushManager.getSubscription();

        setEnabled(Boolean(subscription));
      } catch (err) {
        console.error(
          "Unable to check push subscription:",
          err
        );
      }
    }

    void checkSubscription();
  }, [supported]);

  async function handleEnable() {
    setLoading(true);
    setError("");
    setSuccess("");

    try {
      await enablePushNotifications();

      setPermission(Notification.permission);
      setEnabled(true);

      setSuccess(
        "Push notifications enabled successfully!"
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to enable push notifications."
      );

      setPermission(Notification.permission);
    } finally {
      setLoading(false);
    }
  }

  async function handleDisable() {
    setLoading(true);
    setError("");
    setSuccess("");

    try {
      await disablePushNotifications();

      setEnabled(false);

      setSuccess(
        "Push notifications disabled successfully."
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to disable push notifications."
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="push-settings-card">
      <div className="push-settings-header">
        <div className="push-settings-icon">
          <BellRing size={22} />
        </div>

        <div>
          <h3>Browser Push Notifications</h3>
          <p>
            Receive important MediAssist AI notifications
            even when the website is not open.
          </p>
        </div>
      </div>

      {!supported ? (
        <div className="push-settings-message error">
          Your browser does not support Web Push notifications.
        </div>
      ) : (
        <>
          <div className="push-settings-status">
            <div>
              <span className="push-status-label">
                Permission
              </span>

              <strong>
                {permission === "granted"
                  ? "Granted"
                  : permission === "denied"
                    ? "Blocked"
                    : "Not requested"}
              </strong>
            </div>

            <div>
              <span className="push-status-label">
                Subscription
              </span>

              <strong>
                {enabled ? "Active" : "Inactive"}
              </strong>
            </div>
          </div>

          <div className="push-settings-actions">
            {!enabled ? (
              <button
                type="button"
                onClick={handleEnable}
                disabled={loading}
                className="push-enable-button"
              >
                <Bell size={17} />
                {loading
                  ? "Enabling..."
                  : "Enable Push Notifications"}
              </button>
            ) : (
              <button
                type="button"
                onClick={handleDisable}
                disabled={loading}
                className="push-disable-button"
              >
                <BellOff size={17} />
                {loading
                  ? "Disabling..."
                  : "Disable Push Notifications"}
              </button>
            )}
          </div>

          {permission === "denied" && (
            <p className="push-settings-hint">
              Notifications are blocked in your browser.
              Change the site notification permission in
              your browser settings before enabling them.
            </p>
          )}

          {success && (
            <div className="push-settings-message success">
              <ShieldCheck size={16} />
              {success}
            </div>
          )}

          {error && (
            <div className="push-settings-message error">
              {error}
            </div>
          )}
        </>
      )}
    </div>
  );
}
