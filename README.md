# herder-config

My [Herdr](https://herdr.dev) workspace: the `yash-workplace` layout, the mods it uses, and my keys.

Built on [Herdr Power Tools](https://github.com/stefanoginella/herdr-powertools), with:

- **Todo** panel on the right (`Cmd+\`): one list, each item tagged to a space, filter by this space or all.
- **Spaces sidebar** (`yash-spaces`) with each space's tabs nested under it, foldable per space.
- **Agents list** (`yash-agents`) with foldable Working / Idle / Done groups that stay folded.
- **Go to space** entries in the command palette (`space-jump`).
- **YT Music** player in the sidebar, working with Chrome or Brave.
- **Next meeting** in the bottom bar (`next-meeting`), click for today's schedule; read from a local `gcal` CLI every minute. Set the `GCAL` path in its `main.js`.
- **Approve MR** entries in the command palette (`approve-mr`): copy an MR URL, run "Approve MR as …". Wraps local `approve-as-<name>.sh` scripts; set `DIR` in its `main.js`.
- **PRs from agents** (`pr-links`): PR/MR links printed in agent terminals show on the pane header (ref + title), the tab rows and the space rows. Titles and state come from `glab` / `gh`.

## Install

```sh
cp -R mods/* ~/.config/herdr-app/mods/
cp layouts/yash-workplace.json ~/.config/herdr-app/layouts/
cp keys.json ~/.config/herdr-app/keys.json   # replaces your keys
herdr-app do layout.switch '{"name":"yash-workplace"}'
```

Needs `rg`, `git`, `node` 18+, and `gh` for the Git panel's GitHub marks. YT Music needs
View → Developer → Allow JavaScript from Apple Events in Chrome or Brave. macOS only.

## Licences

Mods from Herdr Power Tools are Apache-2.0 (`third_party/herdr-powertools/`); `tabs-names` and
`yt-music` are modified copies. `yt-music` is MIT, from
[cybertron288/herdr-mods](https://github.com/cybertron288/herdr-mods) (`third_party/herdr-mods/`).
