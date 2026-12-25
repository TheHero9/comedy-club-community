import { describe, expect, it } from "vitest";

import { mergeLatest } from "@/lib/latest-episodes";

const at = (iso: string) => Date.parse(iso);
const opened = (id: string, openedAt?: number) => ({
  youtubeId: id,
  title: `opened ${id}`,
  channelName: "c",
  openedAt,
});
const watched = (id: string, ...days: string[]) => ({
  youtube_id: id,
  title: `watched ${id}`,
  channel_name: "c",
  watched_on: days,
});

describe("mergeLatest", () => {
  it("puts opened and watched episodes in one list, newest first", () => {
    const items = mergeLatest(
      [opened("a", at("2026-12-20T10:00:00")), opened("b", at("2026-12-24T10:00:00"))],
      [watched("c", "2026-12-22")],
      12,
    );
    expect(items.map((item) => item.youtubeId)).toEqual(["b", "c", "a"]);
  });

  it("lists an episode once when it was both opened and watched", () => {
    const items = mergeLatest(
      [opened("a", at("2026-12-20T10:00:00"))],
      [watched("a", "2026-12-01", "2026-12-19")],
      12,
    );
    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({ youtubeId: "a", watchedOn: "2026-12-19" });
    expect(items[0]!.openedAt).toBeDefined();
  });

  it("keeps entries stored before the time was recorded, last, in their order", () => {
    const items = mergeLatest(
      [opened("old1"), opened("old2")],
      [watched("w", "2026-12-01")],
      12,
    );
    expect(items.map((item) => item.youtubeId)).toEqual(["w", "old1", "old2"]);
  });

  it("respects the limit", () => {
    expect(mergeLatest([opened("a"), opened("b"), opened("c")], [], 2)).toHaveLength(2);
  });
});
