import { View, div, svg } from "gpui-kit";
import { h_flex, v_flex } from "gpui-base";
import { checking, closeOverlay, exec, hc, openOverlay, props, setShared, theme } from "herdr";

// Hidden scanner: reads each live agent terminal's history (hc read) for GitHub PR / GitLab MR
// links, looks up title and state with gh / glab, and publishes shared("prs") =
// { terminals, tabs, spaces }: id -> [{ url, ref, title, state }], newest last.
// Pane headers and the spaces sidebar draw from it. As an overlay it's the list for several PRs.
// ponytail: a URL the terminal soft-wrapped across lines is missed; read --json cells if that bites.
const LINK = /https:\/\/[^\s"'<>()\\]+?(?:\/pull\/\d+|\/-\/merge_requests\/\d+)/g;
const STATE_TTL = 10 * 60 * 1000;
const ROW = 28;

function parse(url) {
  const gl = url.match(/^https:\/\/([^/]+)\/(.+)\/-\/merge_requests\/(\d+)$/);
  if (gl) return { kind: "gitlab", host: gl[1], repo: gl[2], n: gl[3], ref: `${gl[2].split("/").pop()} !${gl[3]}` };
  const gh = url.match(/^https:\/\/([^/]+)\/([^/]+\/[^/]+)\/pull\/(\d+)$/);
  return gh && { kind: "github", host: gh[1], repo: gh[2], n: gh[3], ref: `${gh[2].split("/").pop()} #${gh[3]}` };
}

async function lookup(p) {
  const r = p.kind === "gitlab"
    ? await exec("glab", ["api", "--hostname", p.host, `projects/${encodeURIComponent(p.repo)}/merge_requests/${p.n}`], { timeout: 20000 })
    : await exec("gh", ["api", "--hostname", p.host, `repos/${p.repo}/pulls/${p.n}`], { timeout: 20000 });
  const d = JSON.parse(r.stdout);
  const state = d.merged_at ? "merged" : d.state === "opened" ? "open" : d.state; // open | merged | closed
  return { title: d.title, state: d.draft || d.work_in_progress ? "draft" : state };
}

export const stateColor = (t, s) => s === "merged" ? t.done : s === "closed" ? t.dim : s === "draft" ? t.muted : t.working;

export default class PrLinks extends View {
  init(_p, cx) {
    this.popup = props()?.overlay ? props() : null;
    this.terms = new Map(); // address -> { turn, tab, space, urls }
    this.info = new Map();  // url -> { title, state, at }
    if (this.popup || checking()) return;
    const poll = async () => {
      try { await this.scan(); } catch {}
    };
    cx.spawn(poll);
    cx.timer.every(30000, () => cx.spawn(poll));
  }

  async scan() {
    const ts = JSON.parse((await hc(["ls", "--json"])).stdout).terminals.filter(x => x.agent && x.state === "live");
    for (const x of ts) {
      const had = this.terms.get(x.address);
      if (had?.turn === x.turn) continue;
      const [out, got] = await Promise.all([hc(["read", "--lines", "5000", x.address]), had ? null : hc(["get", "--json", x.address])]);
      const labels = got ? JSON.parse(got.stdout).labels ?? {} : had;
      const urls = [...new Set(out.stdout.match(LINK) ?? [])].filter(parse);
      this.terms.set(x.address, { turn: x.turn, tab: labels["herdr.tab"] ?? labels.tab, space: labels["herdr.space"] ?? labels.space, urls });
    }
    const live = new Set(ts.map(x => x.address));
    for (const a of [...this.terms.keys()]) if (!live.has(a)) this.terms.delete(a);

    const now = Date.now();
    for (const url of new Set([...this.terms.values()].flatMap(v => v.urls))) {
      const i = this.info.get(url);
      if (i && (now - i.at < STATE_TTL || i.state === "merged" || i.state === "closed")) continue;
      try { this.info.set(url, { ...(await lookup(parse(url))), at: now }); } catch { if (!i) this.info.set(url, { title: null, state: null, at: now }); }
    }

    const out = { terminals: {}, tabs: {}, spaces: {} };
    const add = (bucket, id, pr) => { if (!id) return; const l = (out[bucket][id] ??= []); if (!l.some(p => p.url === pr.url)) l.push(pr); };
    for (const [addr, v] of this.terms) for (const url of v.urls) {
      const pr = { url, ref: parse(url).ref, title: this.info.get(url)?.title ?? null, state: this.info.get(url)?.state ?? null };
      add("terminals", addr, pr); add("tabs", v.tab, pr); add("spaces", v.space, pr);
    }
    setShared("prs", out);
  }

  render() {
    const t = theme();
    if (!this.popup) return div();
    return v_flex().size_full().p(6).bg(t.background).text_size(12).text_color(t.foreground)
      .children(this.popup.prs.map((p, i) => h_flex().id(`pr-${i}`).h(ROW).px(8).gap(8).items_center().rounded(5).cursor_pointer()
        .hover(s => s.bg(t.hover))
        .on_click(() => { closeOverlay(this.popup.overlay); exec("open", [p.url]); })
        .child(svg("mods/pr-links/pr.svg").size(13).flex_none().text_color(stateColor(t, p.state)))
        .child(div().flex_none().text_color(t.muted).child(p.ref))
        .child(div().flex_1().min_w(0).truncate().child(p.title ?? ""))
        .when(Boolean(p.state), el => el.child(div().flex_none().text_size(11).text_color(t.dim).child(p.state)))));
  }
}

// One PR: open it. Several: the list, at the pointer.
export function openPrs(prs, e) {
  if (prs.length === 1) return exec("open", [prs[0].url]);
  openOverlay({ mod: "pr-links", kind: "popup", at: e.position, width: 520, height: 12 + prs.length * ROW, props: { prs } });
}
