import { Queue } from 'bullmq';
import { REMINDER_QUEUE_NAME } from '@quick-schedule/shared';

const globalForQueue = globalThis as unknown as { reminderQueue?: Queue };

export function getReminderQueue() {
  if (globalForQueue.reminderQueue) {
    return globalForQueue.reminderQueue;
  }

  const redisUrl = process.env.REDIS_URL;
  if (!redisUrl) {
    throw new Error('REDIS_URL is not set');
  }

  const queue = new Queue(REMINDER_QUEUE_NAME, {
    connection: { url: redisUrl },
  });

  globalForQueue.reminderQueue = queue;
  return queue;
}
