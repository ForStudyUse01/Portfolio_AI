/** Removing a person's stored files before their account is deleted. */
import type { SupabaseClient } from "@supabase/supabase-js";

export const USER_BUCKETS = ["resumes", "media", "portfolio-videos", "portfolio-models"] as const;

/**
 * Storage lists one folder level at a time, and the storage policies allow an
 * owner to create sub-folders through the API, so this walks them all.
 */
export async function removeUserFiles(admin: SupabaseClient, userId: string): Promise<void> {
  for (const bucket of USER_BUCKETS) {
    const store = admin.storage.from(bucket);
    const folders: string[] = [userId];
    const files: string[] = [];
    while (folders.length) {
      const folder = folders.pop()!;
      for (let offset = 0; ; offset += 100) {
        const { data, error } = await store.list(folder, { limit: 100, offset });
        if (error) throw new Error(`list ${bucket}: ${error.message}`);
        // Folders are returned without an id.
        for (const entry of data) (entry.id ? files : folders).push(`${folder}/${entry.name}`);
        if (data.length < 100) break;
      }
    }
    for (let i = 0; i < files.length; i += 100) {
      const { error } = await store.remove(files.slice(i, i + 100));
      if (error) throw new Error(`remove ${bucket}: ${error.message}`);
    }
  }
}
