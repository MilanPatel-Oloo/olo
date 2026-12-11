// Settings screen.

import React, { useState } from "react";
import { ScrollView, StyleSheet, Switch, TouchableOpacity, View } from "react-native";
import { useRouter } from "expo-router";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useTranslation } from "react-i18next";
import * as WebBrowser from "expo-web-browser";
import { auth } from "@/src/lib/api";
import { useAuth } from "@/src/lib/authContext";
import { PRIVACY_POLICY_URL, TERMS_URL } from "@/src/lib/constants";
import { setLanguage, SUPPORTED_LANGUAGES } from "@/src/lib/i18n";
import { AppText } from "@/src/components/AppText";
import { Header, ScreenContainer } from "@/src/components/ui";
import { useToast } from "@/src/components/Toast";
import { colors, radius, space } from "@/src/theme/tokens";

export default function Settings() {
  const router = useRouter();
  const { signOut } = useAuth();
  const { show } = useToast();
  const { t, i18n } = useTranslation();
  const [notif, setNotif] = useState(true);
  const [changingLang, setChangingLang] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const logout = async () => {
    await signOut();
    router.replace("/auth/login");
  };

  // First tap arms the button, second tap deletes (can't be undone).
  const deleteAccount = async () => {
    if (!confirmDelete) { setConfirmDelete(true); return; }
    setDeleting(true);
    try {
      await auth.deleteAccount();
      await signOut();
      show(t("settings.deleted"), "success");
      router.replace("/auth/login");
    } catch (e: any) {
      show(e?.message || t("settings.deleteFailed"), "error");
      setConfirmDelete(false);
    } finally {
      setDeleting(false);
    }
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
      <Header title={t("settings.title")} />
      <ScrollView contentContainerStyle={{ padding: 16 }}>
        <Section title={t("settings.preferences")}>
          <ToggleRow icon="notifications" label={t("settings.pushNotifications")} value={notif} onChange={setNotif} testID="settings-notif" />
        </Section>

        {/* Language — simple tappable-row list, no modal needed. Selected
            language shows a checkmark; tapping another calls setLanguage()
            (from src/lib/i18n.ts), which switches i18next's active language
            and persists the choice for next app launch. */}
        <Section title={t("settings.language")}>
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

        <Section title={t("settings.account")}>
          <NavRow icon="create" label={t("settings.editProfile")} onPress={() => router.push("/profile/edit")} testID="settings-edit" />
          <NavRow icon="shield-checkmark" label={t("settings.getVerified")} onPress={() => router.push("/profile/verify")} testID="settings-verify" />
          <NavRow icon="ban" label={t("settings.blockedUsers")} onPress={() => router.push("/blocked")} testID="settings-blocked" />
        </Section>

        <Section title={t("settings.legal")}>
          <NavRow icon="document-text" label={t("settings.terms")} onPress={() => WebBrowser.openBrowserAsync(TERMS_URL)} testID="settings-terms" />
          <NavRow icon="lock-closed" label={t("settings.privacy")} onPress={() => WebBrowser.openBrowserAsync(PRIVACY_POLICY_URL)} testID="settings-privacy" />
          <NavRow icon="help-circle" label={t("settings.helpFaq")} onPress={() => router.push("/help")} testID="settings-help" />
        </Section>

        <View style={styles.dangerZone}>
          <AppText variant="caption" color={colors.danger} style={{ marginBottom: 8 }}>{t("settings.dangerZone").toUpperCase()}</AppText>
          <TouchableOpacity onPress={logout} style={[styles.dangerRow, { borderColor: colors.border }]} testID="settings-logout">
            <Ionicons name="log-out" size={18} color={colors.ink} />
            <AppText variant="bodyMed" style={{ flex: 1 }}>{t("settings.logout")}</AppText>
            <Ionicons name="chevron-forward" size={18} color={colors.muted} />
          </TouchableOpacity>
          <TouchableOpacity
            onPress={deleteAccount} disabled={deleting}
            style={[styles.dangerRow, { borderColor: colors.danger }, confirmDelete && { backgroundColor: colors.danger }]}
            testID="settings-delete"
          >
            <Ionicons name="trash" size={18} color={confirmDelete ? colors.background : colors.danger} />
            <AppText variant="bodyMed" color={confirmDelete ? colors.background : colors.danger} style={{ flex: 1 }}>
              {deleting ? t("settings.deleting") : confirmDelete ? t("settings.tapAgainDelete") : t("settings.deleteAccount")}
            </AppText>
          </TouchableOpacity>
          {confirmDelete && !deleting && (
            <AppText variant="caption" color={colors.muted} style={{ marginTop: 4 }}>
              {t("settings.deleteWarning")}
            </AppText>
          )}
        </View>

        <AppText variant="caption" style={{ textAlign: "center", marginTop: 24 }}>
          Olo v1.0.0 · com.olo.marketplace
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
