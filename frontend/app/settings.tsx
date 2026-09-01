// Settings screen.

import React, { useState } from "react";
import { ScrollView, StyleSheet, Switch, TouchableOpacity, View } from "react-native";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useTranslation } from "react-i18next";
import { useAuth } from "@/src/lib/authContext";
import { mockDb } from "@/src/lib/mockDb";
import { setLanguage, SUPPORTED_LANGUAGES } from "@/src/lib/i18n";
import { AppText } from "@/src/components/AppText";
import { Header, ScreenContainer } from "@/src/components/ui";
import { useToast } from "@/src/components/Toast";
import { colors, radius, space } from "@/src/theme/tokens";

export default function Settings() {
  const router = useRouter();
  const { signOut } = useAuth();
  const { show } = useToast();
  const { i18n } = useTranslation();
  const [notif, setNotif] = useState(true);
  const [locSharing, setLocSharing] = useState(true);
  const [changingLang, setChangingLang] = useState<string | null>(null);

  const deleteAccount = async () => {
    await signOut();
    await mockDb.reset();
    show("Account & local data cleared", "success");
    router.replace("/auth/login");
  };

  const pickLanguage = async (code: string) => {
    if (i18n.language === code) return;
    setChangingLang(code);
    try {
      await setLanguage(code);
    } finally {
      setChangingLang(null);
    }
  };

  return (
    <ScreenContainer>
      <Header title="Settings" />
      <ScrollView contentContainerStyle={{ padding: 16 }}>
        <Section title="Preferences">
          <ToggleRow icon="notifications" label="Push notifications" value={notif} onChange={setNotif} testID="settings-notif" />
          <ToggleRow icon="location" label="Location sharing" value={locSharing} onChange={setLocSharing} testID="settings-loc" />
        </Section>

        {/* Language — simple tappable-row list, no modal needed. Selected
            language shows a checkmark; tapping another calls setLanguage()
            (from src/lib/i18n.ts), which switches i18next's active language
            and persists the choice for next app launch. */}
        <Section title="Language">
          {SUPPORTED_LANGUAGES.map((lang) => (
            <TouchableOpacity
              key={lang.code}
              testID={`settings-lang-${lang.code}`}
              onPress={() => pickLanguage(lang.code)}
              style={[styles.row, i18n.language === lang.code && styles.rowActive]}
              disabled={changingLang != null}
            >
              <View style={styles.rowIcon}><Ionicons name="language" size={18} color={colors.primary} /></View>
              <AppText variant="bodyMed" style={{ flex: 1 }}>{lang.label}</AppText>
              {changingLang === lang.code ? (
                <AppText variant="caption" color={colors.muted}>…</AppText>
              ) : i18n.language === lang.code ? (
                <Ionicons name="checkmark-circle" size={20} color={colors.primary} />
              ) : null}
            </TouchableOpacity>
          ))}
        </Section>

        <Section title="Account">
          <NavRow icon="create" label="Edit profile" onPress={() => router.push("/profile/edit")} testID="settings-edit" />
          <NavRow icon="shield-checkmark" label="Get verified" onPress={() => router.push("/profile/verify")} testID="settings-verify" />
          <NavRow icon="ban" label="Blocked users" onPress={() => router.push("/blocked")} testID="settings-blocked" />
        </Section>

        <Section title="Legal">
          <NavRow icon="document-text" label="Terms of Service" onPress={() => show("Terms updated Feb 2026", "info")} testID="settings-terms" />
          <NavRow icon="lock-closed" label="Privacy Policy" onPress={() => show("Your data stays on device", "info")} testID="settings-privacy" />
          <NavRow icon="help-circle" label="Help & FAQ" onPress={() => router.push("/help")} testID="settings-help" />
        </Section>

        <View style={styles.dangerZone}>
          <AppText variant="caption" color={colors.danger} style={{ marginBottom: 8 }}>DANGER ZONE</AppText>
          <TouchableOpacity onPress={signOut} style={[styles.dangerRow, { borderColor: colors.border }]} testID="settings-logout">
            <Ionicons name="log-out" size={18} color={colors.ink} />
            <AppText variant="bodyMed" style={{ flex: 1 }}>Log out</AppText>
            <Ionicons name="chevron-forward" size={18} color={colors.muted} />
          </TouchableOpacity>
          <TouchableOpacity onPress={deleteAccount} style={[styles.dangerRow, { borderColor: colors.danger }]} testID="settings-delete">
            <Ionicons name="trash" size={18} color={colors.danger} />
            <AppText variant="bodyMed" color={colors.danger} style={{ flex: 1 }}>Delete account</AppText>
          </TouchableOpacity>
        </View>

        <AppText variant="caption" style={{ textAlign: "center", marginTop: 24 }}>
          Oloo+ v1.0.0 · com.oloo.marketplace
        </AppText>
      </ScrollView>
    </ScreenContainer>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={{ marginBottom: 20 }}>
      <AppText variant="caption" style={{ marginBottom: 8, marginLeft: 4 }}>{title.toUpperCase()}</AppText>
      <View style={{ gap: 8 }}>{children}</View>
    </View>
  );
}
function NavRow({ icon, label, onPress, testID }: any) {
  return (
    <TouchableOpacity onPress={onPress} style={styles.row} testID={testID}>
      <View style={styles.rowIcon}><Ionicons name={icon} size={18} color={colors.primary} /></View>
      <AppText variant="bodyMed" style={{ flex: 1 }}>{label}</AppText>
      <Ionicons name="chevron-forward" size={18} color={colors.muted} />
    </TouchableOpacity>
  );
}
function ToggleRow({ icon, label, value, onChange, testID }: any) {
  return (
    <View style={styles.row} testID={testID}>
      <View style={styles.rowIcon}><Ionicons name={icon} size={18} color={colors.primary} /></View>
      <AppText variant="bodyMed" style={{ flex: 1 }}>{label}</AppText>
      <Switch value={value} onValueChange={onChange} trackColor={{ true: colors.primary, false: colors.border }} thumbColor={colors.background} />
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row", alignItems: "center", gap: 12, padding: space.md,
    backgroundColor: colors.surface, borderRadius: radius.md,
    borderWidth: 1, borderColor: colors.border,
  },
  rowActive: { borderColor: colors.primary, backgroundColor: colors.primaryTint },
  rowIcon: { width: 32, height: 32, borderRadius: 10, backgroundColor: colors.primaryTint, alignItems: "center", justifyContent: "center" },
  dangerZone: { marginTop: 12, gap: 8 },
  dangerRow: {
    flexDirection: "row", alignItems: "center", gap: 12, padding: space.md,
    backgroundColor: colors.surface, borderRadius: radius.md, borderWidth: 1,
  },
});
