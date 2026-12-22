import { requireOptionalNativeModule } from 'expo';

export type MeshResult = { found: boolean; w: number; h: number; focalPx?: number | null; count?: number; points?: number[] };
type Native = {
  load(): Promise<{ ok: boolean; error?: string }>;
  detect(uri: string): Promise<MeshResult>;
  testPhotos(): Promise<{ name: string; uri: string }[]>;
};

/** null on web, iOS, Expo Go or when the native module is not in this build. */
export const FaceMesh: Native | null = requireOptionalNativeModule<Native>('BarakatFaceMesh');
