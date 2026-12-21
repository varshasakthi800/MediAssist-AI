
import {
  VAPID_PUBLIC_KEY,
  pushApi,
} from "./api";

// Convert the VAPID public key into the format
// required by the browser Push API.
function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = "=".repeat(
    (4 - (base64String.length % 4)) % 4
  );

  const base64 = (base64String + padding)
    .replace(/-/g, "+")
    .replace(/_/g, "/");

  const rawData = window.atob(base64);

  const outputArray = new Uint8Array(rawData.length);

  for (let i = 0; i < rawData.length; i++) {
    outputArray[i] = rawData.charCodeAt(i);
  }

  return outputArray;
}

// Check browser support.
export function isPushNotificationSupported(): boolean {
  return (
    "serviceWorker" in navigator &&
    "PushManager" in window &&
    "Notification" in window
  );
}

// Enable browser push notifications.
export async function enablePushNotifications(): Promise<void> {
  if (!isPushNotificationSupported()) {
    throw new Error(
      "Your browser does not support push notifications."
    );
  }

  if (!VAPID_PUBLIC_KEY) {
    throw new Error("VAPID public key is missing.");
  }

  // Request notification permission.
  const permission = await Notification.requestPermission();

  if (permission !== "granted") {
    throw new Error(
      "Notification permission was not granted."
    );
  }

  // Register the service worker.
  const registration = await navigator.serviceWorker.register(
    "/sw.js"
  );

  await navigator.serviceWorker.ready;

  // Reuse an existing subscription when available.
  let subscription =
    await registration.pushManager.getSubscription();

  if (!subscription) {
    subscription = await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey:
        urlBase64ToUint8Array(VAPID_PUBLIC_KEY) as BufferSource,
    });
  }

  // Send the subscription to the backend.
  const subscriptionJSON = subscription.toJSON();

  if (
    !subscriptionJSON.endpoint ||
    !subscriptionJSON.keys?.p256dh ||
    !subscriptionJSON.keys?.auth
  ) {
    throw new Error(
      "Unable to retrieve browser push subscription details."
    );
  }

  await pushApi.subscribe({
    endpoint: subscriptionJSON.endpoint,
    keys: {
      p256dh: subscriptionJSON.keys.p256dh,
      auth: subscriptionJSON.keys.auth,
    },
  });
}

// Disable browser push notifications.
export async function disablePushNotifications(): Promise<void> {
  if (!("serviceWorker" in navigator)) {
    return;
  }

  const registration =
    await navigator.serviceWorker.getRegistration("/");

  if (!registration) {
    return;
  }

  const subscription =
    await registration.pushManager.getSubscription();

  if (!subscription) {
    return;
  }

  // Remove the subscription from the backend first.
  await pushApi.unsubscribe(subscription.endpoint);

  // Then unsubscribe from the browser.
  await subscription.unsubscribe();
}
