export type PushStatus =
  | "granted"
  | "denied"
  | "default"
  | "insecure-context"
  | "unsupported";

export function getPushStatus(): PushStatus {
  if (typeof window === "undefined") return "unsupported";
  if (!window.isSecureContext) return "insecure-context";
  if (!("Notification" in window) || !("serviceWorker" in navigator)) {
    return "unsupported";
  }
  return Notification.permission;
}

export async function requestPushPermission(): Promise<PushStatus> {
  const status = getPushStatus();
  if (status !== "default" && status !== "granted") return status;
  const result = await Notification.requestPermission();
  return result;
}

export async function showLocalOsNotification(
  title: string,
  body: string,
  tag = "exampilot-local"
): Promise<boolean> {
  if (getPushStatus() !== "granted") return false;

  try {
    const reg = await navigator.serviceWorker.ready;
    await reg.showNotification(title, {
      body,
      icon: "/icon-192.png",
      badge: "/icon-192.png",
      tag,
    });
    return true;
  } catch {
    try {
      new Notification(title, { body, icon: "/icon-192.png", tag });
      return true;
    } catch {
      return false;
    }
  }
}

function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = window.atob(base64);
  return Uint8Array.from([...rawData].map((c) => c.charCodeAt(0)));
}

/**
 * Plug in your VAPID public key + /api/push/subscribe backend endpoint
 * for true background push delivery when browser/app is closed.
 */
export async function subscribeWebPush(
  vapidPublicKey: string,
  endpoint = "/api/push/subscribe"
): Promise<PushSubscription | null> {
  if (getPushStatus() !== "granted" || !vapidPublicKey) return null;

  const reg = await navigator.serviceWorker.ready;
  if (!("pushManager" in reg)) return null;

  const existing = await reg.pushManager.getSubscription();
  const subscription =
    existing ??
    (await reg.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(vapidPublicKey) as BufferSource,
    }));

  await fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(subscription),
  }).catch(() => {});

  return subscription;
}