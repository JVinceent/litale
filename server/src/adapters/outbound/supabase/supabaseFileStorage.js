/**
 * Supabase Storage adapter for the 3 private buckets:
 *   - recordings
 *   - artworks
 *   - illustrations
 *
 * Always issues short-lived signed URLs (no public URLs).
 */
export function createSupabaseFileStorage(supabase) {
  return {
    async uploadBytes({ bucket, path, bytes, contentType, upsert = false }) {
      const { error } = await supabase.storage.from(bucket).upload(path, bytes, {
        contentType,
        upsert: Boolean(upsert), // Default false: never overwrite generated coloring pages
      });
      if (error) throw new Error(`Supabase upload failed (${bucket}/${path}): ${error.message}`);
      return { bucket, path };
    },

    async downloadBytes({ bucket, path }) {
      const { data, error } = await supabase.storage.from(bucket).download(path);
      if (error) throw new Error(`Supabase download failed (${bucket}/${path}): ${error.message}`);
      const buffer = await data.arrayBuffer();
      return new Uint8Array(buffer);
    },

    async createSignedUrl({ bucket, path, expiresInSeconds = 3600 }) {
      const { data, error } = await supabase.storage.from(bucket).createSignedUrl(path, expiresInSeconds);
      if (error) throw new Error(`Supabase signed URL failed (${bucket}/${path}): ${error.message}`);
      return data.signedUrl;
    },
  };
}
