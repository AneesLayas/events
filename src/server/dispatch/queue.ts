import { env } from "@/env.mjs";
import { logger } from "@/lib/logger";

/**
 * Queue abstraction. Uses BullMQ + Redis when available; falls back to an
 * in-memory immediate executor when Redis is absent (local dev).
 *
 * BullMQ's Queue constructor is lazy — it doesn't connect until a job is
 * added. We therefore probe Redis first with a short-lived ping before
 * committing to the BullMQ adapter.
 */

export interface DispatchJob {
  registrationId: string;
  type: "dispatch" | "resend";
}

export interface QueueAdapter {
  enqueue(job: DispatchJob): Promise<void>;
}

class InMemoryQueue implements QueueAdapter {
  async enqueue(job: DispatchJob): Promise<void> {
    logger.info({ job }, "[queue-inmemory] processing immediately");
    const { processDispatchJob } = await import("./processor");
    // Run in the next tick so the server action can return first
    setImmediate(async () => {
      try {
        await processDispatchJob(job);
      } catch (e) {
        logger.error({ error: e, job }, "[queue-inmemory] job failed");
      }
    });
  }
}

/**
 * Probe Redis with a short timeout before relying on BullMQ.
 * Returns true only if a PING succeeds within 2 seconds.
 */
async function probeRedis(url: string): Promise<boolean> {
  try {
    const { default: Redis } = await import("ioredis");
    const client = new Redis(url, {
      connectTimeout: 2000,
      maxRetriesPerRequest: 0,
      enableOfflineQueue: false,
      lazyConnect: true,
    });
    await client.connect();
    await client.ping();
    await client.quit();
    return true;
  } catch {
    return false;
  }
}

let _adapter: QueueAdapter | null = null;

export async function getQueue(): Promise<QueueAdapter> {
  if (_adapter) return _adapter;

  const hasRedis =
    env.REDIS_URL && !env.REDIS_URL.includes("placeholder");

  if (hasRedis) {
    logger.info("[queue] probing Redis connection…");
    const redisOk = await probeRedis(env.REDIS_URL);

    if (redisOk) {
      try {
        const { Queue } = await import("bullmq");
        const queue = new Queue("whatsapp-dispatch", {
          connection: { url: env.REDIS_URL },
        });
        _adapter = {
          async enqueue(job: DispatchJob) {
            await queue.add(job.type, { registrationId: job.registrationId }, {
              jobId: `dispatch-${job.registrationId}`,
              attempts: 3,
              backoff: { type: "exponential", delay: 5000 },
            });
          },
        };
        logger.info("[queue] using BullMQ + Redis");
        return _adapter;
      } catch (e) {
        logger.warn({ error: e }, "[queue] BullMQ init failed, falling back to in-memory");
      }
    } else {
      logger.warn("[queue] Redis unreachable, falling back to in-memory executor");
    }
  }

  _adapter = new InMemoryQueue();
  logger.info("[queue] using in-memory executor");
  return _adapter;
}
