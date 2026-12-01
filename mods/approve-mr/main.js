import { View, div } from "gpui-kit";
import { checking, exec, nextCommand, notify } from "herdr";

// Palette can't take arguments, so the MR URL comes from the clipboard.
const DIR = "/Users/yash/Desktop/work/repos/autonomous/stage";
const WHO = ["yash", "raghav", "srinivas"];

async function approve(who) {
  const url = (await exec("pbpaste")).stdout.trim();
  if (!/^https?:\/\/\S+\/-\/merge_requests\/\d+/.test(url)) {
    notify({ title: `Approve as ${who}`, body: "Copy an MR URL first", level: "warning" });
    return;
  }
  // Login shell so the RUBBER_GITLAB_TOKEN_* exports and glab are on hand.
  const r = await exec("/bin/zsh", ["-lic", `"${DIR}/approve-as-${who}.sh" "$0"`, url], { timeout: 60000 });
  const ok = r.code === 0;
  notify({ title: `${ok ? "Approved" : "Approve failed"} as ${who}`, body: (ok ? r.stdout : r.stderr || r.stdout).trim().slice(0, 300) || url, level: ok ? "success" : "error" });
}

export default class ApproveMr extends View {
  init(_p, cx) {
    if (checking()) return;
    cx.spawn(async () => {
      for (;;) {
        const c = await nextCommand();
        if (WHO.includes(c)) approve(c).catch(e => notify({ title: `Approve as ${c} failed`, body: String(e), level: "error" }));
      }
    });
  }
  render() { return div(); }
}
