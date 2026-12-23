/** Shared read contract for home and catalog. Empty channel/media lists are arrays. */
export type MaterialCardData = {
  type?: string;
  caseId?: string | null;
  id: string;
  title: string;
  body: string;
  format: string;
  updatedAt: string;
  platforms: string[];
  photos: string[];
  photoCount: number;
  review: boolean;
  stale: boolean;
  failed: boolean;
  unknown: boolean;
};

export function materialCard<T extends { revisionId: string; platforms: string[] | null }>(
  { revisionId, platforms, ...row }: T,
  photoIds: Iterable<string> = []
) {
  const ids = [...new Set(photoIds)];
  return { ...row, platforms: platforms ?? [], photos: ids.slice(0, 3), photoCount: ids.length };
}
