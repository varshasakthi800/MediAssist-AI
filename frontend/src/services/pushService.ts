
import api, { VAPID_PUBLIC_KEY } from "./api";

// Convert the VAPID public key into browser-compatible bytes
function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);

  const base64 = (base64String + padding)
    .replace(/-/g, "+")
    .replace(/_/g, "/");

  const rawData = window.atob(base64);

  return Uint8Array.from(
    Array.from(rawData).map((character) =>
      character.charCodeAt(0)
    )
  );
}


// Register the browser service worker
export async function registerPushServiceWorker(): Promise<ServiceWorkerRegistration> {
  if (!("serviceWorker" in navigator)) {
    throw new Error("Your browser does not support service workers.");
  }

  return navigator.serviceWorker.register("/sw.js");
}


// Subscribe the current browser to Web Push
export async function subscribeToPush(): Promise<void> {
  if (!("PushManager" in window)) {
    throw new Error("Your browser does not support Web Push.");
  }

  const permission = await Notification.requestPermission();

  if (permission !== "granted") {
    throw new Error("Notification permission was not granted.");
  }

  const registration = await registerPushServiceWorker();

  const existingSubscription =
    await registration.pushManager.getSubscription();

  const subscription =
    existingSubscription ||
    await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(
        VAPID_PUBLIC_KEY
      ) as BufferSource,
    });

  const subscriptionData = subscription.toJSON();

  if (
    !subscriptionData.endpoint ||
    !subscriptionData.keys?.p256dh ||
    !subscriptionData.keys?.auth
  ) {
    throw new Error("Unable to read browser push subscription.");
  }

  await api.post("/push/subscribe", {
    endpoint: subscriptionData.endpoint,
    keys: {
      p256dh: subscriptionData.keys.p256dh,
      auth: subscriptionData.keys.auth,
    },
  });
}


// Unsubscribe the current browser from Web Push
export async function unsubscribeFromPush(): Promise<void> {
  const registration = await navigator.serviceWorker.getRegistration(
    "/"
  );

  if (!registration) {
    return;
  }

  const subscription =
    await registration.pushManager.getSubscription();

  if (!subscription) {
    return;
  }

  await api.delete("/push/unsubscribe", {
    params: {
      endpoint: subscription.endpoint,
    },
  });

  await subscription.unsubscribe();
}
