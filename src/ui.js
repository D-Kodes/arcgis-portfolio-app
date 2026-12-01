// Small UI helpers: notices and the side panel/action bar behaviour.

export function escapeHtml(text) {
  return String(text ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
}

/** Update a <calcite-notice>'s message (trusted HTML built by the app) and kind. */
export function setNotice(id, html, kind = "brand") {
  const notice = document.getElementById(id);
  if (!notice) return;
  notice.kind = kind;
  notice.open = true;
  notice.querySelector('[slot="message"]').innerHTML = html;
}

const panelListeners = new Set();

/** Fires with the panel name whenever a side panel opens (or null when closed). */
export function onPanelChange(cb) {
  panelListeners.add(cb);
}

export function initPanels() {
  const shellPanel = document.getElementById("side");
  const actions = [...document.querySelectorAll("#actions calcite-action")];
  const panels = [...shellPanel.querySelectorAll("calcite-panel[data-panel]")];
  let open = null;

  const show = (name) => {
    open = name;
    actions.forEach((a) => (a.active = a.dataset.panel === name));
    panels.forEach((p) => {
      p.hidden = p.dataset.panel !== name;
      if (p.dataset.panel === name) p.closed = false;
    });
    shellPanel.collapsed = !name;
    panelListeners.forEach((cb) => cb(name));
  };

  actions.forEach((action) =>
    action.addEventListener("click", () => show(open === action.dataset.panel ? null : action.dataset.panel)),
  );
  panels.forEach((panel) => panel.addEventListener("calcitePanelClose", () => show(null)));

  // Open the layer list on wide screens so first-time visitors see what's on the map.
  if (window.matchMedia("(min-width: 900px)").matches) show("layers");
  return { show };
}
