// Height of the on-screen keyboard, 0 while it's closed.
//
// With Android edge-to-edge (and always on iOS) the window doesn't shrink when
// the keyboard opens, so anything pinned to the bottom of the screen has to move
// up by this much itself. Android's height leaves out the navigation bar; iOS's
// includes the home indicator area.

import { useEffect, useState } from "react";
import { Keyboard, Platform } from "react-native";

export function useKeyboardHeight() {
  const [height, setHeight] = useState(0);

  useEffect(() => {
    // iOS reports the keyboard before it animates in; Android only once it's shown.
    const showEvent = Platform.OS === "ios" ? "keyboardWillShow" : "keyboardDidShow";
    const hideEvent = Platform.OS === "ios" ? "keyboardWillHide" : "keyboardDidHide";
    const show = Keyboard.addListener(showEvent, (e) => setHeight(e.endCoordinates.height));
    const hide = Keyboard.addListener(hideEvent, () => setHeight(0));
    return () => { show.remove(); hide.remove(); };
  }, []);

  return height;
}
