import { createHash } from 'node:crypto';

export function getSourceDigest(sourceUrl: string): string {
  return createHash('sha256').update(sourceUrl).digest('hex');
}
