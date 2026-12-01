import { View, div } from "gpui-kit";
import { h_flex, v_flex } from "gpui-base";
import { checking, closeOverlay, exec, openOverlay, props, theme } from "herdr";

// Runs the local gcal CLI (it caches the iCal feed for 5m) and parses its plain day view.
const GCAL = "/Users/yash/Desktop/work/repos/autonomous/stage/gcal";
const ROW = 26;

function parse(out) {
  const now = new Date(), hm = now.getHours() * 60 + now.getMinutes();
  const min = s => { const [h, m] = s.split(":").map(Number); return h * 60 + m; };
  return out.replace(/\x1b\[[0-9;]*m/g, "").split("\n").flatMap(raw => {
    const m = raw.trim().match(/^([●→])?\s*(\d\d:\d\d)–(\d\d:\d\d)\s+(.*)$/) ?? raw.trim().match(/^()(all day)()\s+(.*)$/);
    if (!m) return [];
    const parts = m[4].split(/\s{2,}/), meta = m[1] && parts.length > 1 ? parts.pop() : "";
    const title = parts.join("  ");
    const state = m[1] === "●" ? "now" : m[1] === "→" ? "next" : m[3] && min(m[3]) <= hm ? "past" : "later";
    return [{ when: m[3] ? `${m[2]}–${m[3]}` : "all day", title: title.replace(/^▌\S*\s*/, "").trim(), meta, state }];
  });
}

export default class NextMeeting extends View {
  init(_p, cx) {
    this.popup = props()?.overlay ? props() : null;
    this.items = [];
    if (this.popup || checking()) return;
    const poll = async () => {
      try { this.items = parse((await exec(GCAL, [], { timeout: 20000 })).stdout); } catch { this.items = []; }
      cx.notify();
    };
    cx.spawn(poll);
    cx.timer.every(60000, () => cx.spawn(poll));
  }

  render() {
    const t = theme();
    const dot = s => div().flex_none().size(6).rounded(3).when(s === "now" || s === "next", el => el.bg(s === "now" ? t.working : t.blocked));

    if (this.popup) {
      const items = this.popup.items;
      return v_flex().size_full().p(6).bg(t.background).text_size(12).text_color(t.foreground)
        .child(div().px(8).pb(4).text_size(11).text_color(t.muted).child("Today"))
        .when(!items.length, el => el.child(div().px(8).h(ROW).text_color(t.dim).child("No meetings")))
        .children(items.map((x, i) => h_flex().id(`m-${i}`).h(ROW).px(8).gap(8).items_center().rounded(5)
          .when(x.state === "now", el => el.bg(t.hover))
          .text_color(x.state === "past" ? t.dim : t.foreground)
          .child(dot(x.state))
          .child(div().flex_none().w(78).text_color(x.state === "past" ? t.dim : t.muted).child(x.when))
          .child(div().flex_1().min_w(0).truncate().when(x.state === "past", el => el.line_through()).child(x.title))
          .when(Boolean(x.meta), el => el.child(div().flex_none().text_size(11).text_color(t.muted).child(x.meta)))));
    }

    const cur = this.items.find(x => x.state === "now") ?? this.items.find(x => x.state === "next");
    return h_flex().id("next-meeting").size_full().px(10).gap(6).items_center().justify_end().text_size(11.5).text_color(t.muted)
      .cursor_pointer().hover(s => s.text_color(t.foreground))
      .on_mouse_down("left", (_e, cx) => cx.stop_propagation())
      .on_click(e => openOverlay({ mod: "next-meeting", kind: "popup", at: e.position, width: 380,
        height: 40 + Math.max(1, this.items.length) * ROW, props: { items: this.items } }))
      .child(dot(cur?.state))
      .child(div().min_w(0).truncate().child(cur ? `${cur.when}  ${cur.title}  ${cur.meta}` : "No more meetings"));
  }
}
