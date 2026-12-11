// ScrollView that keeps the focused input above the keyboard.
//
// With Android edge-to-edge (and always on iOS) the window doesn't shrink when
// the keyboard opens, so the keyboard simply covers the bottom of the screen.
// This adds the keyboard's height as bottom padding — so everything below the
// field (e.g. the Next button) can still be scrolled to — and scrolls the
// focused input into view whenever the keyboard opens or focus moves.
//
// Inputs inside should be KeyboardAwareTextInput (or call useKeyboardAwareFocus()
// from their onFocus) so that moving between fields while the keyboard is already
// open scrolls too.
//
// `footer` is pinned below the scroll area and rides up on top of the keyboard, so
// a Continue or Save button stays reachable. It expects a ScreenContainer with the
// bottom safe-area edge around it.

import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import {
  Keyboard, KeyboardEvent, NativeScrollEvent, NativeSyntheticEvent, Platform, ScrollView, ScrollViewProps,
  StyleSheet, TextInput, TextInputProps, View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

const GAP_ABOVE_KEYBOARD = 24;

const FocusContext = createContext<() => void>(() => {});

export function useKeyboardAwareFocus() {
  return useContext(FocusContext);
}

export function KeyboardAwareTextInput({ onFocus, ...rest }: TextInputProps) {
  const revealOnFocus = useKeyboardAwareFocus();
  return <TextInput {...rest} onFocus={(e) => { revealOnFocus(); onFocus?.(e); }} />;
}

export function KeyboardAwareScrollView({
  children, contentContainerStyle, onScroll, footer, ...rest
}: ScrollViewProps & { footer?: React.ReactNode }) {
  const insets = useSafeAreaInsets();
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const scrollY = useRef(0);
  const keyboardTop = useRef<number | null>(null);
  const footerHeight = useRef(0);
  const [keyboardHeight, setKeyboardHeight] = useState(0);

  // Scroll just enough that the focused input sits above the keyboard.
  const revealFocused = useCallback(() => {
    const input = TextInput.State.currentlyFocusedInput() as any;
    const top = keyboardTop.current;
    if (!input?.measureInWindow || top == null) return;
    input.measureInWindow((_x: number, y: number, _w: number, h: number) => {
      const overlap = y + h - (top - GAP_ABOVE_KEYBOARD - footerHeight.current);
      if (overlap > 0) scrollRef.current?.scrollTo({ y: scrollY.current + overlap, animated: true });
    });
  }, []);

  useEffect(() => {
    // iOS reports the keyboard before it animates in; Android only once it's shown.
    const showEvent = Platform.OS === "ios" ? "keyboardWillShow" : "keyboardDidShow";
    const hideEvent = Platform.OS === "ios" ? "keyboardWillHide" : "keyboardDidHide";
    let timer: ReturnType<typeof setTimeout> | undefined;
    const show = Keyboard.addListener(showEvent, (e: KeyboardEvent) => {
      keyboardTop.current = e.endCoordinates.screenY;
      setKeyboardHeight(e.endCoordinates.height);
      // Wait for the extra padding to render, otherwise scrollTo gets clamped.
      clearTimeout(timer);
      timer = setTimeout(revealFocused, Platform.OS === "ios" ? 250 : 80);
    });
    const hide = Keyboard.addListener(hideEvent, () => {
      keyboardTop.current = null;
      setKeyboardHeight(0);
    });
    return () => { clearTimeout(timer); show.remove(); hide.remove(); };
  }, [revealFocused]);

  // Focus moved to another field while the keyboard is already open.
  const onInputFocus = useCallback(() => {
    if (keyboardTop.current != null) setTimeout(revealFocused, 50);
  }, [revealFocused]);

  const handleScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    scrollY.current = e.nativeEvent.contentOffset.y;
    onScroll?.(e);
  };

  const flatStyle = StyleSheet.flatten(contentContainerStyle);
  const basePadding = flatStyle?.paddingBottom ?? flatStyle?.paddingVertical ?? flatStyle?.padding;
  // Android's keyboard height leaves out the navigation bar, which the bottom
  // safe area already covers; iOS's includes the home indicator area.
  const footerLift = Platform.OS === "ios" ? Math.max(0, keyboardHeight - insets.bottom) : keyboardHeight;
  return (
    <FocusContext.Provider value={onInputFocus}>
      <ScrollView
        ref={scrollRef}
        keyboardShouldPersistTaps="handled"
        scrollEventThrottle={16}
        {...rest}
        onScroll={handleScroll}
        contentContainerStyle={[
          contentContainerStyle,
          // With a footer the lifted footer already shrinks the scroll area.
          { paddingBottom: (typeof basePadding === "number" ? basePadding : 0) + (footer ? 0 : keyboardHeight) },
        ]}
      >
        {children}
      </ScrollView>
      {footer != null && (
        <View
          onLayout={(e) => { footerHeight.current = e.nativeEvent.layout.height; }}
          style={{ marginBottom: footerLift }}
        >
          {footer}
        </View>
      )}
    </FocusContext.Provider>
  );
}
