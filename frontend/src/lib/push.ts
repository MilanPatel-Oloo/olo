// Phone notifications (the notification bar, even when the app is closed).
// A new notifications row → send-push edge function → Expo → Firebase / APNs.
//
// Expo Go can't receive remote push on Android and the web has no Expo token,
// so expo-notifications is only loaded in real builds; everywhere else these
// functions do nothing.

import Constants, { ExecutionEnvironment } from "expo-constants";
import type { Href } from "expo-router";
import { Platform } from "react-native";
import { pushApi } from "./api";
import { notificationRoute } from "./navigation";

const supported = Platform.OS !== "web" && Constants.executionEnvironment !== ExecutionEnvironment.StoreClient;
// eslint-disable-next-line @typescript-eslint/no-require-imports
const Notifications: typeof import("expo-notifications") | null = supported ? require("expo-notifications") : null;

// Must match the channel send-push uses (supabase/functions/send-push).
const ANDROID_CHANNEL = "default";

// While the app is open NotificationBanner shows new notifications, so the
// system alert stays off to avoid showing each one twice.
Notifications?.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: false,
    shouldShowList: false,
    shouldPlaySound: false,
    shouldSetBadge: false,
  }),
});

let currentToken: string | null = null;

// Called on every app start for a signed-in user, which also picks up a token
// that changed since the last run. Does nothing if permission is refused.
export async function registerForPush() {
  if (!Notifications) return;
  if (Platform.OS === "android") {
    // Android 13+ only shows the permission prompt once a channel exists.
    await Notifications.setNotificationChannelAsync(ANDROID_CHANNEL, {
      name: "Notifications",
      importance: Notifications.AndroidImportance.HIGH,
    });
  }
  let { granted } = await Notifications.getPermissionsAsync();
  if (!granted) ({ granted } = await Notifications.requestPermissionsAsync());
  if (!granted) return;

  const projectId = Constants.expoConfig?.extra?.eas?.projectId;
  const { data: token } = await Notifications.getExpoPushTokenAsync({ projectId });
  await pushApi.register(token, Platform.OS);
  currentToken = token;
}

// Must run before signing out: the server only removes the caller's own token.
// A failure doesn't block sign-out; the next login on this phone takes the
// token over anyway.
export async function unregisterFromPush() {
  if (!currentToken) return;
  try {
    await pushApi.unregister(currentToken);
    currentToken = null;
  } catch (e) {
    console.warn("[push] could not remove the push token", e);
  }
}

// Reports where to go when a notification is tapped, including the tap that
// launched the app (which can arrive through both paths below).
export function subscribePushTaps(cb: (route: Href) => void) {
  if (!Notifications) return () => {};
  let lastHandled: string | undefined;
  const handle = (response: import("expo-notifications").NotificationResponse) => {
    const { identifier, content } = response.notification.request;
    if (identifier === lastHandled) return;
    lastHandled = identifier;
    Notifications.clearLastNotificationResponse();
    cb(notificationRoute(content.data?.type as string | undefined, content.data?.relatedId as string | null | undefined));
  };
  const launchTap = Notifications.getLastNotificationResponse();
  if (launchTap) handle(launchTap);
  const sub = Notifications.addNotificationResponseReceivedListener(handle);
  return () => sub.remove();
}
