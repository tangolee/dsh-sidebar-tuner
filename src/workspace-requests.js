/* ---------------------------------------------------------------------------
 * Workspace request bus (0.5.16): one bus shared by the native context-menu
 * contributions and the mounted rail overlays. Extracted from rail.js.
 * ------------------------------------------------------------------------- */
const dshstWorkspaceRequestBus = dshstCreatePickerRequestBus();
function dshstRequestWorkspaceTarget(kind, target) {
  if (!target || target.workspaceId === undefined || target.workspaceId === null) return false;
  const id = String(target.workspaceId);
  const label = String(target.displayTitle || target.path || id);
  return dshstWorkspaceRequestBus.request(kind, { id, label });
}
function dshstRequestWorkspacePicker(target) { return dshstRequestWorkspaceTarget('icon', target); }
function dshstRequestWorkspaceColorPicker(target) { return dshstRequestWorkspaceTarget('color', target); }
function dshstSubscribeWorkspaceRequests(listener) { return dshstWorkspaceRequestBus.subscribe(listener); }
