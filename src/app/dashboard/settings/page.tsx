import type { Metadata } from "next";
import { isLocalDatabase } from "@/lib/env";
import { requireUser } from "@/lib/session";
import { SettingsForms } from "./SettingsForms";

export const metadata: Metadata = { title: "Settings" };

export default async function Settings() {
  const { db, user } = await requireUser();
  const [profile, preferences] = await Promise.all([
    db.from("profiles").select("username, display_name").eq("id", user.id).single(),
    db.from("user_preferences").select("confirm_broad_changes").eq("user_id", user.id).single(),
  ]);
  return (
    <SettingsForms
      local={isLocalDatabase()}
      email={user.email ?? ""}
      username={profile.data?.username ?? ""}
      displayName={profile.data?.display_name ?? ""}
      confirmBroad={preferences.data?.confirm_broad_changes ?? true}
    />
  );
}
