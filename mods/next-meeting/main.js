import { View, div } from "gpui-kit";
import { h_flex } from "gpui-base";
import { checking, exec, theme } from "herdr";

// Runs the local gcal CLI (it caches the iCal feed for 5m) and shows its "●" now / "→" next line.
const GCAL = "/Users/yash/Desktop/work/repos/autonomous/stage/gcal";

export default class NextMeeting extends View {
  init(_p, cx) {
    this.line = null;
    if (checking()) return;
    const poll = async () => {
      try {
        const r = await exec(GCAL, [], { timeout: 20000 });
        const hit = r.stdout.replace(/\x1b\[[0-9;]*m/g, "").split("\n").map(s => s.trim()).find(s => /^[●→]/.test(s));
        this.line = hit ? { now: hit[0] === "●", text: hit.slice(1).trim().replace(/\s{2,}/g, "  ") } : null;
      } catch { this.line = null; }
      cx.notify();
    };
    cx.spawn(poll);
    cx.timer.every(60000, () => cx.spawn(poll));
  }

  render() {
    const t = theme(), l = this.line;
    return h_flex().size_full().px(10).gap(6).items_center().justify_end().text_size(11.5).text_color(t.muted)
      .when(Boolean(l), el => el
        .child(div().flex_none().size(6).rounded(3).bg(l.now ? t.working : t.blocked))
        .child(div().min_w(0).truncate().child(l.text)));
  }
}
