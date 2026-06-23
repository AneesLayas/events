import { promises as fs } from "fs";
import path from "path";
import { env } from "@/env.mjs";

/**
 * Storage abstraction. Currently uses local filesystem (no S3 creds in dev).
 * Swap to S3/R2/Supabase by implementing the StorageProvider interface.
 *
 * ASSUMPTION (§11.2): Local filesystem storage for dev. Production should
 * set STORAGE_* vars and switch to the S3 provider.
 */

export interface StorageProvider {
  upload(key: string, data: Buffer, contentType: string): Promise<{ url: string }>;
  read(key: string): Promise<Buffer>;
  exists(key: string): Promise<boolean>;
}

class LocalStorageProvider implements StorageProvider {
  private baseDir = path.join(process.cwd(), "public", "qr");

  async upload(key: string, data: Buffer, _contentType: string): Promise<{ url: string }> {
    await fs.mkdir(this.baseDir, { recursive: true });
    const filePath = path.join(this.baseDir, key);
    await fs.writeFile(filePath, data);
    // Public URL served by Next.js static handling
    return { url: `/qr/${key}` };
  }

  async read(key: string): Promise<Buffer> {
    return fs.readFile(path.join(this.baseDir, key));
  }

  async exists(key: string): Promise<boolean> {
    try {
      await fs.access(path.join(this.baseDir, key));
      return true;
    } catch {
      return false;
    }
  }
}

let _provider: StorageProvider | null = null;

export function getStorage(): StorageProvider {
  if (_provider) return _provider;

  // Use local storage if S3 creds are placeholders/missing
  const hasS3 =
    env.STORAGE_ACCESS_KEY &&
    env.STORAGE_SECRET_KEY &&
    env.STORAGE_ACCESS_KEY !== "placeholder" &&
    env.STORAGE_SECRET_KEY !== "placeholder";

  if (hasS3) {
    // S3 provider would be initialized here in production
    _provider = new LocalStorageProvider(); // fallback for now
    console.warn("S3 storage configured but provider not yet implemented — using local");
  } else {
    _provider = new LocalStorageProvider();
  }

  return _provider;
}
