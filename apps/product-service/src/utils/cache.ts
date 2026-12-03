import { createHash } from "node:crypto";
import Redis from "ioredis";

// Redis chỉ là lớp tăng tốc: mọi lỗi kết nối đều được nuốt để API vẫn trả dữ
// liệu từ Postgres như bình thường (degraded mode).
const REDIS_URL = process.env.REDIS_URL ?? "redis://localhost:6380";

const TTL = {
  products: Number(process.env.CACHE_TTL_PRODUCTS ?? 60),
  product: Number(process.env.CACHE_TTL_PRODUCT ?? 120),
  categories: Number(process.env.CACHE_TTL_CATEGORIES ?? 300),
};

export const cacheTtl = TTL;

export type CacheScope = "products" | "categories";

const stats = {
  hits: 0,
  misses: 0,
  errors: 0,
  startedAt: Date.now(),
};

let client: Redis | null = null;
let errorLogged = false;

const logError = (message: string) => {
  if (errorLogged) return;
  errorLogged = true;
  console.warn(`[cache] ${message} — tạm bỏ qua cache, đọc thẳng Postgres.`);
};

const getRedis = () => {
  if (!client) {
    client = new Redis(REDIS_URL, {
      lazyConnect: true,
      maxRetriesPerRequest: 1,
      enableOfflineQueue: false,
      retryStrategy: (times) => Math.min(times * 500, 5000),
    });

    client.on("ready", () => {
      errorLogged = false;
      console.log("[cache] Redis connected:", REDIS_URL);
    });

    client.on("error", (error) => logError(error.message));
  }

  return client;
};

const ensureConnected = async (redis: Redis) => {
  if (redis.status === "wait") {
    await redis.connect();
  }

  if (redis.status !== "ready") {
    throw new Error(`Redis chưa sẵn sàng (status: ${redis.status})`);
  }

  return redis;
};

// Trả null khi Redis lỗi để caller tự fallback về database.
const run = async <T>(
  action: (redis: Redis) => Promise<T>,
): Promise<T | null> => {
  try {
    return await action(await ensureConnected(getRedis()));
  } catch (error) {
    stats.errors += 1;
    logError(error instanceof Error ? error.message : String(error));
    return null;
  }
};

const versionKey = (scope: CacheScope) => `cache:version:${scope}`;

const readVersion = async (redis: Redis, scope: CacheScope) => {
  const current = await redis.get(versionKey(scope));

  if (current) {
    return current;
  }

  await redis.set(versionKey(scope), "1", "NX");
  return (await redis.get(versionKey(scope))) ?? "1";
};

/**
 * Đổi version của scope thay vì xoá từng key: key cũ thành mồ côi và tự hết
 * hạn theo TTL, nên không cần SCAN/KEYS trên Redis.
 */
export const invalidateCache = async (scope: CacheScope) => {
  await run((redis) => redis.incr(versionKey(scope)));
};

export const hashQuery = (value: unknown) =>
  createHash("sha1").update(JSON.stringify(value)).digest("hex").slice(0, 16);

type RememberOptions<T> = {
  scope: CacheScope;
  name: string;
  ttl: number;
  // Prisma ORM trả AsyncIterableResult (thenable) chứ không phải Promise
  load: () => PromiseLike<T>;
};

/**
 * Đọc qua cache theo kiểu read-through: HIT thì trả luôn, MISS thì gọi `load`
 * rồi ghi lại. Khi Redis chết thì chỉ MISS, API vẫn chạy.
 */
export const remember = async <T>({
  scope,
  name,
  ttl,
  load,
}: RememberOptions<T>): Promise<{ value: T; hit: boolean }> => {
  const key = await run(async (redis) => {
    const version = await readVersion(redis, scope);
    return `cache:${scope}:v${version}:${name}`;
  });

  if (key) {
    const cached = await run((redis) => redis.get(key));

    if (cached !== null) {
      try {
        stats.hits += 1;
        return { value: JSON.parse(cached) as T, hit: true };
      } catch {
        // Dữ liệu hỏng trong cache → coi như miss và ghi đè lại.
      }
    }
  }

  stats.misses += 1;
  const value = await load();

  if (key && value !== null && value !== undefined) {
    await run((redis) => redis.set(key, JSON.stringify(value), "EX", ttl));
  }

  return { value, hit: false };
};

export const cachePing = async () => {
  const pong = await run((redis) => redis.ping());
  return pong === "PONG" ? "up" : "down";
};

const readRedisInfo = async () => {
  const redis = getRedis();

  if (redis.status !== "ready") {
    return null;
  }

  try {
    const memory = await redis.info("memory");
    const usedMemory = /used_memory_human:(\S+)/.exec(memory)?.[1] ?? null;
    const keys = await redis.dbsize();
    return { usedMemory, keys };
  } catch {
    return null;
  }
};

export const getCacheStats = async () => {
  const total = stats.hits + stats.misses;

  return {
    hits: stats.hits,
    misses: stats.misses,
    hitRate: total === 0 ? 0 : Math.round((stats.hits / total) * 1000) / 10,
    errors: stats.errors,
    uptimeSeconds: Math.round((Date.now() - stats.startedAt) / 1000),
    ttl: TTL,
    redis: {
      status: getRedis().status,
      url: REDIS_URL.replace(/\/\/[^@/]+@/, "//***@"),
      ...(await readRedisInfo()),
    },
  };
};
