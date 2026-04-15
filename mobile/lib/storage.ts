import { supabase } from './supabase';
import * as ImagePicker from 'expo-image-picker';
import * as FileSystem from 'expo-file-system';
import { decode } from 'base64-arraybuffer';

export type ImageBucket = 'avatars' | 'portfolios' | 'requests' | 'reviews' | 'documents' | 'messages';

export interface UploadResult {
  url: string;
  path: string;
  error?: string;
}

function generateFileName(userId: string, ext: string = 'jpg'): string {
  const timestamp = Date.now();
  const random = Math.random().toString(36).substring(2, 8);
  return `${userId}/${timestamp}-${random}.${ext}`;
}

export async function uploadImage(
  uri: string,
  bucket: ImageBucket,
  userId: string
): Promise<UploadResult> {
  try {
    // Determine extension — expo-image-picker may return URIs without a real extension
    const uriExt = uri.split('.').pop()?.toLowerCase();
    const ext = uriExt && ['jpg', 'jpeg', 'png', 'webp', 'gif', 'heic'].includes(uriExt) ? uriExt : 'jpg';
    const fileName = generateFileName(userId, ext === 'heic' ? 'jpg' : ext);
    const contentType = `image/${ext === 'jpg' || ext === 'heic' ? 'jpeg' : ext}`;

    // Read file as base64 via expo-file-system — the only reliable method on React Native
    // (fetch(file://).blob() returns an empty blob on iOS/Hermes)
    const base64 = await FileSystem.readAsStringAsync(uri, {
      encoding: 'base64',
    });

    // Decode base64 → ArrayBuffer and upload via Supabase JS client
    const { error } = await supabase.storage
      .from(bucket)
      .upload(fileName, decode(base64), { contentType, upsert: true });

    if (error) {
      return { url: '', path: '', error: error.message };
    }

    const { data: urlData } = supabase.storage.from(bucket).getPublicUrl(fileName);
    return { url: urlData.publicUrl, path: fileName };
  } catch (err: any) {
    return { url: '', path: '', error: err.message || 'Upload failed' };
  }
}

export async function uploadImages(
  uris: string[],
  bucket: ImageBucket,
  userId: string,
  maxFiles: number = 5
): Promise<UploadResult[]> {
  const toUpload = uris.slice(0, maxFiles);
  return Promise.all(toUpload.map((uri) => uploadImage(uri, bucket, userId)));
}

export async function pickImage(options?: { allowsEditing?: boolean; aspect?: [number, number] }): Promise<string | null> {
  const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (status !== 'granted') return null;

  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    allowsEditing: options?.allowsEditing ?? false,
    aspect: options?.aspect,
    quality: 0.8,
  });

  if (result.canceled || !result.assets[0]) return null;
  return result.assets[0].uri;
}

export async function pickImages(maxCount: number = 5): Promise<string[]> {
  const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (status !== 'granted') return [];

  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    allowsMultipleSelection: true,
    selectionLimit: maxCount,
    quality: 0.8,
  });

  if (result.canceled || !result.assets) return [];
  return result.assets.map((a) => a.uri);
}

export async function takePhoto(options?: { allowsEditing?: boolean }): Promise<string | null> {
  const { status } = await ImagePicker.requestCameraPermissionsAsync();
  if (status !== 'granted') return null;

  const result = await ImagePicker.launchCameraAsync({
    allowsEditing: options?.allowsEditing ?? false,
    quality: 0.8,
  });

  if (result.canceled || !result.assets[0]) return null;
  return result.assets[0].uri;
}
