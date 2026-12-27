/**
 * Owner report, 2026-12-27: "I click Load more and some of my ratings just
 * disappear". Each `limit` was its own cache entry, and Next serves an old entry
 * once more before it refreshes it, so any read that shows a score must skip it.
 */
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  getChannelGrid,
  getEpisode,
  getLeaderboard,
  getPerson,
  listChannels,
  listEpisodes,
} from "@/lib/api/podcast";

afterEach(() => vi.unstubAllGlobals());

async function optionsOf(read: () => Promise<unknown>) {
  const fetchMock = vi.fn(async () => Response.json({}));
  vi.stubGlobal("fetch", fetchMock);
  await read();
  expect(fetchMock).toHaveBeenCalledTimes(1);
  return (fetchMock.mock.calls[0] as unknown as [string, RequestInit & { next?: unknown }])[1];
}

describe("reads that show a score are never served from the cache", () => {
  it.each([
    ["episode list", () => listEpisodes({ limit: 18 })],
    ["episode", () => getEpisode("abc")],
    ["channel grid", () => getChannelGrid("a")],
    ["leaderboard", () => getLeaderboard("top_rated")],
    ["person", () => getPerson("a")],
  ])("%s", async (_name, read) => {
    const options = await optionsOf(read);
    expect(options.cache).toBe("no-store");
    expect(options.next).toBeUndefined();
  });

  it("survives one dropped connection, and gives up after the second", async () => {
    const dropped = new TypeError("fetch failed");
    const once = vi
      .fn()
      .mockRejectedValueOnce(dropped)
      .mockImplementation(async () => Response.json({ items: [] }));
    vi.stubGlobal("fetch", once);
    await expect(listEpisodes()).resolves.toEqual({ items: [] });
    expect(once).toHaveBeenCalledTimes(2);

    const always = vi.fn().mockRejectedValue(dropped);
    vi.stubGlobal("fetch", always);
    await expect(listEpisodes()).rejects.toMatchObject({ kind: "network" });
    expect(always).toHaveBeenCalledTimes(2);
  });

  it("and the check can tell a cached read apart", async () => {
    const options = await optionsOf(() => listChannels());
    expect(options.cache).not.toBe("no-store");
  });
});
