import { View, div } from "gpui-kit";
import { spaces, appHome, readTextFile, writeTextFile, checking } from "herdr";

// Herdr's palette only reads mod.json, so keep this mod's palette in step with the spaces.
// Rewriting mod.json reloads this mod; it only writes when the list really changed.
export default class SpaceJump extends View {
  init() {}

  render(cx) {
    const entries = spaces().map(s => ({ title: `Go to space: ${s.name}`, command: "space.select", args: { id: s.id }, group: "Spaces", words: `jump switch ${s.name}` }));
    const want = JSON.stringify({ place: "none", title: "Space Jump", palette: entries }, null, 2) + "\n";
    if (!checking() && spaces().length && want !== this.written) {
      this.written = want;
      cx.spawn(async () => {
        const path = `${appHome()}/mods/space-jump/mod.json`;
        const now = await readTextFile(path).catch(() => null);
        if (now !== want) await writeTextFile(path, want, now).catch(() => { this.written = null; });
      });
    }
    return div();
  }
}
