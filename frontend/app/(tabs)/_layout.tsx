// Bottom tabs with a raised center FAB for "Post ad".

import React from "react";
import { StyleSheet, TouchableOpacity, View } from "react-native";
import { Tabs, useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { colors, shadow } from "@/src/theme/tokens";
import { AppText } from "@/src/components/AppText";

function FabTabButton({ onPress }: { onPress: () => void }) {
  return (
    <View style={styles.fabWrap} pointerEvents="box-none">
      <TouchableOpacity
        testID="tab-post-fab"
        onPress={onPress}
        activeOpacity={0.85}
        style={styles.fab}
      >
        <Ionicons name="add" size={30} color={colors.primaryDark} />
      </TouchableOpacity>
    </View>
  );
}

export default function TabsLayout() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const tabBarHeight = 62 + Math.max(insets.bottom, 8);

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.muted,
        tabBarStyle: {
          height: tabBarHeight,
          paddingTop: 6,
          paddingBottom: Math.max(insets.bottom, 8),
          backgroundColor: colors.surface,
          borderTopColor: colors.border,
          borderTopWidth: 1,
        },
        tabBarLabelStyle: { fontSize: 11, fontWeight: "600" },
      }}
    >
      <Tabs.Screen
        name="home"
        options={{
          title: "Home",
          tabBarIcon: ({ color, size }) => <Ionicons name="home" color={color} size={size} />,
        }}
      />
      <Tabs.Screen
        name="categories"
        options={{
          title: "Browse",
          tabBarIcon: ({ color, size }) => <Ionicons name="grid" color={color} size={size} />,
        }}
      />
      <Tabs.Screen
        name="post"
        options={{
          title: "",
          tabBarButton: (props) => (
            <FabTabButton onPress={() => router.push("/post/new")} />
          ),
        }}
      />
      <Tabs.Screen
        name="chats"
        options={{
          title: "Chats",
          tabBarIcon: ({ color, size }) => <Ionicons name="chatbubbles" color={color} size={size} />,
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: "Profile",
          tabBarIcon: ({ color, size }) => <Ionicons name="person" color={color} size={size} />,
        }}
      />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  fabWrap: {
    flex: 1, alignItems: "center", justifyContent: "flex-start",
  },
  fab: {
    marginTop: -20,
    width: 56, height: 56, borderRadius: 28,
    backgroundColor: colors.secondary,
    alignItems: "center", justifyContent: "center",
    borderWidth: 4, borderColor: colors.background,
    ...shadow.floating,
  },
});
