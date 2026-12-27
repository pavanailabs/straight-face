"use node";
// Hedra's films come at about a megabyte a second, which is a long wait on a phone. This makes
// them about a tenth of the size before they're kept.
import { execFile } from "node:child_process";
import { chmod, copyFile, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";
import { v } from "convex/values";
import { internalAction } from "./_generated/server";

export const keep = internalAction({
  args: { url: v.string() },
  returns: v.id("_storage"),
  handler: async (ctx, { url }) => {
    const { default: ffmpeg } = await import("@ffmpeg-installer/ffmpeg");
    const film = await fetch(url);
    if (!film.ok) throw new Error(`Download failed: ${film.status}`);
    const folder = await mkdtemp(join(tmpdir(), "film-"));
    try {
      const [tool, from, to] = ["ffmpeg", "in.mp4", "out.mp4"].map((name) => join(folder, name));
      // The installed copy isn't always allowed to run, so this uses one that is.
      await Promise.all([copyFile(ffmpeg.path, tool).then(() => chmod(tool, 0o755)), writeFile(from, new Uint8Array(await film.arrayBuffer()))]);
      await promisify(execFile)(
        tool,
        ["-v", "error", "-y", "-i", from, "-c:v", "libx264", "-crf", "26", "-preset", "veryfast", "-pix_fmt", "yuv420p", "-c:a", "copy", "-movflags", "+faststart", to],
        { timeout: 60_000 },
      );
      return await ctx.storage.store(new Blob([await readFile(to)], { type: "video/mp4" }));
    } finally {
      await rm(folder, { recursive: true, force: true });
    }
  },
});
