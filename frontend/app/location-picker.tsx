// Location picker — searchable list of Surat areas. Tapping an area saves it
// to the user's profile and returns to whichever screen opened this
// (typically Home's location chevron).

import React, { useState } from "react";
import { useRouter } from "expo-router";
import { profilesApi } from "@/src/lib/api";
import { useAuth } from "@/src/lib/authContext";
import { Header, ScreenContainer } from "@/src/components/ui";
import { AreaList } from "@/src/components/AreaList";
import { useToast } from "@/src/components/Toast";
import { goBack } from "@/src/lib/navigation";

export default function LocationPicker() {
  const router = useRouter();
  const { user, refresh } = useAuth();
  const { show } = useToast();
  const [saving, setSaving] = useState<string | null>(null);

  const selectArea = async (label: string) => {
    if (!user) { goBack(router); return; }
    setSaving(label);
    try {
      await profilesApi.update(user.id, { city: label });
      await refresh(); // so Home's location label updates immediately
      show(`Location set to ${label}`, "success");
      goBack(router);
    } catch (e: any) {
      show(e?.message || "Failed to update location", "error");
    } finally {
      setSaving(null);
    }
  };

  return (
    <ScreenContainer>
      <Header title="Choose your area" />
      <AreaList selected={user?.city} onSelect={selectArea} busy={saving} autoFocus />
    </ScreenContainer>
  );
}
