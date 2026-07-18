// Placeholder — actual post flow lives at /post/new; tab button pushes to that route.
import { Redirect } from "expo-router";
export default function PostTab() {
  return <Redirect href="/post/new" />;
}
