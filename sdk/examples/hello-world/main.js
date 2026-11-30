import { ui } from "kmedia";

export async function render({ state }) {
  const count = Number.isSafeInteger(state?.count) ? state.count : 0;
  return ui.column({ padding: 16, gap: 12, children: [
    ui.text({ text: "Đếm lần bấm", style: "title" }),
    ui.text({ text: "Số lần bấm: " + count }),
    ui.button({ id: "increment", text: "Tăng một" }),
    ui.button({ id: "reset", text: "Đặt lại", variant: "outlined" }),
  ] });
}

export async function onEvent({ id, event, state }) {
  if (event !== "tap") return {};
  const count = Number.isSafeInteger(state?.count) ? state.count : 0;
  if (id === "increment") return { state: { count: count + 1 } };
  if (id === "reset") return { state: { count: 0 } };
  return {};
}
