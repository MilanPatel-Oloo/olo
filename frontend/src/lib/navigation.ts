// Safe back navigation.
// router.back() throws a dev warning ("GO_BACK was not handled by any navigator")
// and does nothing when there is no history — e.g. a web refresh or a deep link
// straight into a screen. Fall back to a sensible route instead.

import type { Href, useRouter } from "expo-router";

type Router = ReturnType<typeof useRouter>;

export function goBack(router: Router, fallback: Href = "/(tabs)/home") {
  if (router.canGoBack()) router.back();
  else router.replace(fallback);
}

// The screen a notification opens, for the in-app banner and phone notifications.
export function notificationRoute(type?: string, relatedId?: string | null): Href {
  if (type === "new_listing" && relatedId) return `/listing/${relatedId}`;
  if (type === "message" && relatedId) return `/chat/${relatedId}`;
  return "/notifications";
}
