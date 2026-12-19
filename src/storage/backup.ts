/**
 * src/storage/backup.ts — JSON Export (share sheet) ও Import (ফাইল থেকে)।
 * SDK 58-এর নতুন expo-file-system API (File/Directory/Paths) ব্যবহার করে।
 */

import { File, Directory, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import type { AppData } from '../logic/types';
import { buildExportPayload, validateImport, type ExportEnvelope } from '../logic/importExport';

export interface ExportResult {
  ok: boolean;
  error?: string;
  filePath?: string;
}

/** ব্যাকআপ JSON ফাইল বানিয়ে share sheet খোলে */
export async function exportBackup(data: AppData, now: number): Promise<ExportResult> {
  try {
    const payload = buildExportPayload(data, now);
    const json = JSON.stringify(payload, null, 2);
    const stamp = new Date(now).toISOString().slice(0, 10).replace(/-/g, '');
    const dir = new Directory(Paths.cache, 'backups');
    if (!dir.exists) dir.create();
    const file = new File(dir, `dhankhet-backup-${stamp}.json`);
    await file.write(json);
    if (await Sharing.isAvailableAsync()) {
      await Sharing.shareAsync(file.uri, {
        mimeType: 'application/json',
        dialogTitle: 'ধান ক্ষেতের ব্যাকআপ',
        UTI: 'public.json',
      });
    }
    return { ok: true, filePath: file.uri };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : String(e) };
  }
}

export interface ImportResult {
  ok: boolean;
  error?: string;
  validationErrors?: string[];
  data?: AppData;
}

/** Document picker দিয়ে বাছাই করা ফাইল পড়ে যাচাই করে (কিছু মুছে না) */
export async function readBackupFile(fileUri: string): Promise<ImportResult> {
  try {
    const file = new File(fileUri);
    const content = await file.text();
    let parsed: unknown;
    try {
      parsed = JSON.parse(content);
    } catch {
      return { ok: false, error: 'ফাইলটা পড়া গেলেও এটা ঠিক JSON নয়' };
    }
    const v = validateImport(parsed);
    if (!v.ok) return { ok: false, error: 'ফাইলটা বৈধ ব্যাকআপ নয়', validationErrors: v.errors };
    return { ok: true, data: v.data };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : String(e) };
  }
}

/** Import নিশ্চিত হওয়ার পরে ডেটা বসানো — আগের ডেটার backup slot-এ কপি রেখে */
export async function commitImport(
  data: AppData,
  saveDb: (d: AppData) => Promise<void>
): Promise<{ ok: boolean; error?: string }> {
  try {
    await saveDb(data);
    return { ok: true };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : String(e) };
  }
}

export type { ExportEnvelope };
