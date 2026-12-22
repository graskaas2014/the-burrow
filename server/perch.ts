import type { DB } from './db.ts';
import { badRequest } from './lib/http.ts';

export type Perch = {
  letters: number;
  copywork: { count: number; fresh: boolean };
};

export type PerchChannel = 'letters' | 'copywork';

/**
 * The Perch is a view over family modules, not a new history.
 *
 * Its only stored state is one overwritten read-position per person/channel.
 */
export function perchFor(db: DB, userId: string, at = new Date()): Perch {
  const atIso = at.toISOString();

  const letters =
    db
      .query<{ n: number }, [string, string]>(
        `SELECT COUNT(*) AS n
           FROM owlery_letters
          WHERE audience = ?
            AND deliver_at <= ?
            AND opened_at IS NULL`,
      )
      .get(userId, atIso)?.n ?? 0;

  return {
    letters,
    copywork: { count: 0, fresh: false },
  };
}

export function markSeen(
  db: DB,
  userId: string,
  channel: string,
  at = new Date(),
): void {
  if (
    channel !== 'letters' &&
    channel !== 'copywork'
  ) {
    throw badRequest('channel must be letters or copywork');
  }
  db.query(
    `INSERT INTO bell_seen (user_id, channel, seen_at)
     VALUES (?, ?, ?)
     ON CONFLICT(user_id, channel) DO UPDATE SET seen_at = excluded.seen_at`,
  ).run(userId, channel, at.toISOString());
}
