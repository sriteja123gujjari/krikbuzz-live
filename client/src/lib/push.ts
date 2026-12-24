import { api } from './api';

function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export async function registerServiceWorker(): Promise<ServiceWorkerRegistration | null> {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return null;
  try {
    return await navigator.serviceWorker.register('/sw.js');
  } catch {
    return null;
  }
}

export async function subscribeToWicketAlerts(): Promise<{ ok: boolean; message: string }> {
  if (typeof window === 'undefined' || !('Notification' in window) || !('serviceWorker' in navigator)) {
    return { ok: false, message: 'Notifications are not supported in this browser.' };
  }

  const permission = await Notification.requestPermission();
  if (permission !== 'granted') {
    return { ok: false, message: 'Notification permission was denied.' };
  }

  const reg = await registerServiceWorker();
  if (!reg) {
    return { ok: false, message: 'Could not register service worker.' };
  }

  try {
    const keyResp = await api.getVapidKey();
    if (!keyResp.enabled || !keyResp.publicKey) {
      return {
        ok: true,
        message: 'Local wicket notifications enabled (set VAPID keys on server for background push).',
      };
    }

    const existing = await reg.pushManager.getSubscription();
    const sub =
      existing ||
      (await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(keyResp.publicKey) as BufferSource,
      }));

    await api.savePushSubscription(sub.toJSON());
    return { ok: true, message: 'Push alerts enabled for wickets!' };
  } catch {
    return { ok: true, message: 'In-app wicket alerts enabled.' };
  }
}
