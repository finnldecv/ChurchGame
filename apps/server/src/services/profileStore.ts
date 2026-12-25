import { databaseConfigured, getDb } from "./db";

/** The three ids of a look, as stored. A removed id may still be in the database. */
export interface StoredAvatar {
  bodyPreset: string;
  outfitColor: string;
  outfitStyle: string;
}

export interface ProfileRecord {
  displayName: string | null;
  avatar: StoredAvatar | null;
  unlockedItems: string[];
}

/** Where profiles are kept. The service never touches Prisma directly. */
export interface ProfileStore {
  /** False when there is no database to use. */
  available(): boolean;
  /** An unknown user has an empty profile. */
  find(userId: string): Promise<ProfileRecord>;
  /** Writes the name and look, making the user row if needed. Unlocked items are kept. */
  save(userId: string, displayName: string, avatar: StoredAvatar): Promise<void>;
}

const empty = (): ProfileRecord => ({ displayName: null, avatar: null, unlockedItems: [] });

const look = ({ bodyPreset, outfitColor, outfitStyle }: StoredAvatar): StoredAvatar => ({
  bodyPreset,
  outfitColor,
  outfitStyle,
});

/** The real store: PostgreSQL through Prisma. */
export function createPrismaProfileStore(): ProfileStore {
  async function client() {
    const pending = getDb();
    if (!pending) throw new Error("no database");
    return pending;
  }

  return {
    available: databaseConfigured,

    async find(userId) {
      const db = await client();
      const user = await db.user.findUnique({ where: { id: userId }, include: { avatar: true } });
      if (!user) return empty();
      return {
        displayName: user.displayName,
        avatar: user.avatar ? look(user.avatar) : null,
        unlockedItems: user.avatar?.unlockedItems ?? [],
      };
    },

    async save(userId, displayName, avatar) {
      const db = await client();
      const data = look(avatar);
      // One transaction: the user update locks the row, so two saves of one player take turns.
      await db.$transaction([
        db.user.createMany({ data: [{ id: userId }], skipDuplicates: true }),
        db.user.update({ where: { id: userId }, data: { displayName } }),
        db.avatar.upsert({ where: { userId }, create: { userId, ...data }, update: data }),
      ]);
    },
  };
}

export interface MemoryProfileStore extends ProfileStore {
  /** Makes every call fail, to test a database that is down. */
  failAll: boolean;
  /** Pretends there is no database. */
  offline: boolean;
  /** Adds an unlocked item to a saved profile, as Spec 52 will. */
  unlock(userId: string, item: string): void;
}

/** A fake for tests: keeps profiles in a map. */
export function createMemoryProfileStore(): MemoryProfileStore {
  const records = new Map<string, ProfileRecord>();

  function guard() {
    if (store.failAll) throw new Error("store failed");
  }

  const store: MemoryProfileStore = {
    failAll: false,
    offline: false,
    available: () => !store.offline,
    unlock(userId, item) {
      records.get(userId)?.unlockedItems.push(item);
    },
    async find(userId) {
      guard();
      return structuredClone(records.get(userId) ?? empty());
    },
    async save(userId, displayName, avatar) {
      guard();
      const unlockedItems = records.get(userId)?.unlockedItems ?? [];
      records.set(userId, { displayName, avatar: look(avatar), unlockedItems });
    },
  };
  return store;
}
