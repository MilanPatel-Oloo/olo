// Shrinks a picked photo before upload: longest side capped (never enlarged)
// and re-saved as JPEG. A phone photo of 2–5 MB comes out around 100–300 KB,
// which saves Supabase storage + egress and makes listings load faster.

import type { ImagePickerAsset } from "expo-image-picker";
import { ImageManipulator, SaveFormat } from "expo-image-manipulator";

export type PhotoPreset = { maxSide: number; quality: number };

export const PHOTO_PRESETS = {
  listing: { maxSide: 1280, quality: 0.7 },
  avatar: { maxSide: 512, quality: 0.75 },
  // ID documents need readable text.
  document: { maxSide: 1600, quality: 0.8 },
  // Home carousel banners fill the screen width, so keep them sharp.
  banner: { maxSide: 1600, quality: 0.75 },
} satisfies Record<string, PhotoPreset>;

// Returns a "data:image/jpeg;base64,…" URI, ready for the upload helpers.
export async function compressPhoto(asset: ImagePickerAsset, preset: PhotoPreset): Promise<string> {
  let image = await ImageManipulator.manipulate(asset.uri).renderAsync();
  const longest = Math.max(image.width, image.height);
  if (longest > preset.maxSide) {
    image = await ImageManipulator.manipulate(image)
      .resize(image.width >= image.height ? { width: preset.maxSide } : { height: preset.maxSide })
      .renderAsync();
  }
  const saved = await image.saveAsync({ format: SaveFormat.JPEG, compress: preset.quality, base64: true });
  if (!saved.base64) throw new Error("Could not read that photo. Please choose another.");
  return `data:image/jpeg;base64,${saved.base64}`;
}
