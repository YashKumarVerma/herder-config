import { View, div, svg } from "gpui-kit";
import { v_flex, h_flex, InputState, Input } from "gpui-base";
import { focused, spaces, theme, shared } from "herdr";

// One list for all spaces; each item carries the space it is tagged to (or none).
const KEY = "todos";
const VIEW = "todo.view";
// Same avatar colors as the spaces sidebar.
const MARK = { ansi6: "#22a99a", ansi3: "#e3814f", ansi4: "#5b8def", ansi5: "#8b7cf6", ansi2: "#3fae6a", ansi1: "#d9649a" };

function load() {
  let v;
  try { v = JSON.parse(localStorage.getItem(KEY)); } catch { v = null; }
  if (Array.isArray(v)) return v;
  // Earlier shape: { spaceId: [items] }.
  return Object.entries(v ?? {}).flatMap(([space, items]) => items.map(x => ({ ...x, space: space === "none" ? null : space })));
}

export default class Todo extends View {
  init(_props, cx) {
    this.items = load().map((x, i) => ({ ...x, id: x.id ?? `${Date.now()}-${i}` }));
    this.view = localStorage.getItem(VIEW) === "all" ? "all" : "space";
    this.picking = null;
    this.input = InputState.new({ placeholder: "Add a todo, press Enter" });
    this.input.on("submit", (_e, cx) => {
      const text = this.input.value().trim();
      if (!text) return;
      this.save([...this.items, { id: `${Date.now()}`, text, done: false, space: focused()?.space ?? null }]);
      this.input.set_value("");
      cx.notify();
    });
  }

  save(items) {
    this.items = items;
    localStorage.setItem(KEY, JSON.stringify(items));
  }

  edit(id, change) { this.save(this.items.map(x => x.id === id ? { ...x, ...change } : x)); }

  render(cx) {
    // The tab bar stamps "todo.focus" each time it opens Todo. Herdr gives the keyboard back to
    // the pane just after the panel shows, so retry like project-search does.
    const stamp = shared("todo.focus");
    if (stamp && stamp !== this.stamp) {
      this.stamp = stamp;
      cx.spawn(async (cx) => {
        this.input.focus();
        for (const ms of [50, 150, 450]) cx.timer.after(ms, () => this.input.focus());
      });
    }
    const t = theme(), here = focused()?.space ?? null, all = spaces();
    const colors = shared("space.colors") ?? {};
    const tint = id => { const c = colors[id] ?? "ansi6"; return c.startsWith("#") ? c : (MARK[c] ?? t[c] ?? t.accent); };
    const spaceOf = id => all.find(s => s.id === id);
    const list = this.view === "all" ? this.items : this.items.filter(x => x.space === here);
    const open = list.filter(x => !x.done).length, done = list.length - open;

    const tag = (key, space, on, click) => h_flex().id(key).flex_none().h(20).px(6).gap(5).items_center().rounded(5).cursor_pointer()
      .text_size(11).border_1().border_color(on ? t.accent : t.border).text_color(space ? t.muted : t.dim)
      .hover(s => s.bg(t.hover).text_color(t.foreground)).on_click(click)
      .when(Boolean(space), el => el.child(div().size(7).rounded(4).bg(tint(space?.id))))
      .child(div().max_w(110).truncate().child(space?.name ?? "No space"));

    const pick = (item, space) => (_e, cx) => { this.edit(item.id, { space }); this.picking = null; cx.notify(); };
    const picker = item => h_flex().flex_wrap().gap(4).pl(36).pr(14).pb(8)
      .children([...all.map(s => tag(`pick-${item.id}-${s.id}`, s, s.id === item.space, pick(item, s.id))),
        tag(`pick-${item.id}-none`, null, item.space == null, pick(item, null))]);

    const row = item => v_flex().child(h_flex().id(`todo-${item.id}`).min_h(28).px(14).py(5).gap(8).items_start().hover(s => s.bg(t.hover))
      .on_hover((h, cx) => { this.hovered = h ? item.id : this.hovered === item.id ? null : this.hovered; cx.notify(); })
      .child(div().id(`check-${item.id}`).flex_none().mt(2).size(14).rounded(4).border_1().flex().items_center().justify_center().cursor_pointer()
        .border_color(item.done ? t.accent : t.input).bg(item.done ? t.accent : t.background)
        .on_click((_e, cx) => { this.edit(item.id, { done: !item.done }); cx.notify(); })
        .when(item.done, el => el.child(svg("mods/workspace-chrome/check.svg").size(10).text_color(t.accent_foreground))))
      .child(div().flex_1().min_w(0).text_color(item.done ? t.dim : t.foreground).when(item.done, el => el.line_through()).child(item.text))
      .child(tag(`tag-${item.id}`, spaceOf(item.space), this.picking === item.id, (_e, cx) => { this.picking = this.picking === item.id ? null : item.id; cx.notify(); })
        .tooltip("Tag a space"))
      .child(div().id(`del-${item.id}`).flex_none().mt(2).size(16).flex().items_center().justify_center().rounded(4).cursor_pointer()
        .text_color(this.hovered === item.id ? t.muted : t.background).hover(s => s.bg(t.raised).text_color(t.foreground))
        .tooltip("Delete")
        .on_click((_e, cx) => { this.save(this.items.filter(x => x.id !== item.id)); cx.notify(); })
        .child(svg("mods/pane/close.svg").size(11))))
      .when(this.picking === item.id, el => el.child(picker(item)));

    const viewTab = (v, label) => div().id(`view-${v}`).px(9).h(22).flex().items_center().rounded(6).text_size(11.5).cursor_pointer()
      .when(this.view === v, e => e.bg(t.selected).text_color(t.foreground))
      .when(this.view !== v, e => e.text_color(t.muted).hover(s => s.text_color(t.foreground)))
      .on_click((_e, cx) => { this.view = v; localStorage.setItem(VIEW, v); cx.notify(); }).child(label);

    return v_flex().id("todo").size_full().min_h(0).rounded(10).overflow_hidden().bg(t.background).border_1().border_color(t.border)
      .text_color(t.foreground).text_size(12.5)
      .child(h_flex().flex_none().h(42).px(14).gap(6).items_center().border_b(1).border_color(t.border)
        .child(div().font_semibold().child("Todo"))
        .child(div().flex_1())
        .child(viewTab("space", spaceOf(here)?.name ?? "This space"))
        .child(viewTab("all", "All")))
      .child(div().flex_none().px(10).py(8)
        .child(Input.new(this.input).h(26).px(8).rounded(6).border_1().border_color(t.input).bg(t.background).text_size(12.5).text_color(t.foreground)))
      .child(v_flex().id("todo-list").flex_1().min_h(0).overflow_y_scrollbar()
        .when(!list.length, el => el.child(div().px(14).py(4).text_color(t.dim).child("Nothing to do")))
        .children(list.map(row)))
      .child(h_flex().flex_none().h(32).px(14).gap(8).items_center().border_t(1).border_color(t.border).text_size(11.5).text_color(t.dim)
        .child(div().child(`${open} open`))
        .child(div().flex_1())
        .when(done > 0, el => el.child(div().id("clear-done").cursor_pointer().hover(s => s.text_color(t.foreground))
          .on_click((_e, cx) => { const gone = new Set(list.filter(x => x.done).map(x => x.id)); this.save(this.items.filter(x => !gone.has(x.id))); cx.notify(); })
          .child(`Clear ${done} done`))));
  }
}
