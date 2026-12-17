import type { ReportExcerptEntry, ReportReason } from "@church/shared";
import { databaseConfigured, getDb } from "./db";

/** A report ready to be stored. Ids are guest ids, never session ids. */
export interface NewReport {
  reporterGuestId: string;
  targetGuestId: string;
  /** The target's display name at the time of the report. */
  targetName: string;
  reason: ReportReason;
  chatExcerpt: ReportExcerptEntry[];
  roomId: string;
  hall: number;
}

/** Where reports are kept. The service never touches Prisma directly. */
export interface ReportStore {
  /** False when there is no database to write to. */
  available(): boolean;
  /** Writes one report with status `open`. Rejects when the write fails. */
  create(report: NewReport): Promise<void>;
}

/** The real store: PostgreSQL through Prisma. */
export function createPrismaReportStore(): ReportStore {
  return {
    available: databaseConfigured,
    async create(report) {
      const pending = getDb();
      if (!pending) throw new Error("no database");
      const db = await pending;
      await db.report.create({
        data: {
          reporterGuestId: report.reporterGuestId,
          targetGuestId: report.targetGuestId,
          targetName: report.targetName,
          reason: report.reason,
          chatExcerpt: report.chatExcerpt,
          roomId: report.roomId,
          hall: report.hall,
        },
      });
    },
  };
}

export interface MemoryReportStore extends ReportStore {
  readonly records: readonly NewReport[];
  /** Makes the next writes fail, to test the failure path. */
  failWrites: boolean;
  /** Pretends there is no database. */
  offline: boolean;
}

/** A fake for tests: keeps reports in an array. */
export function createMemoryReportStore(): MemoryReportStore {
  const records: NewReport[] = [];
  const store: MemoryReportStore = {
    records,
    failWrites: false,
    offline: false,
    available: () => !store.offline,
    async create(report) {
      if (store.failWrites) throw new Error("write failed");
      records.push(report);
    },
  };
  return store;
}
