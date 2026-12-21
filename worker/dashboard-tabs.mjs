// Add future workspace sections here; each section owns its route and theme.
export const WORKSPACE_TABS = Object.freeze([
  Object.freeze({ id: "nucleosome-c", label: "Nucleosome-C", href: "/nucleosome" }),
  Object.freeze({ id: "experiment-design", label: "Experiment Design", href: "/experiment-design" }),
  Object.freeze({ id: "pilot-explorer", label: "Pilot Explorer", href: "/pilot-explorer" }),
  Object.freeze({ id: "unwrap-pilot", label: "Unwrap Pilot", href: "/unwrap-pilot" }),
  Object.freeze({ id: "endeavors", label: "ENDEAVORS", href: "/endeavors" }),
  Object.freeze({ id: "remodelers", label: "Remodelers", href: "/remodelers" }),
]);


export const SPARK_TITLE = "SPARK PHILIPP BMC";
export const SPARK_NOTE = "PLAYSPACE : EXPLORATORY VISUALIZATION";
export function playspaceHeader(actions = "") {
  return '<div class="header-inner playspace"><div class="brand"><span>' + SPARK_TITLE +
    '</span></div>' + actions + '<span class="header-note">' + SPARK_NOTE + '</span></div>';
}

// All sections use the same viewport, header, tab metrics and content frame.
// Long documents scroll inside that frame so a scrollbar or active label cannot
// move the navigation when a reader changes sections.
export const WORKSPACE_SHELL_CSS = String.raw`
html{height:100%;overflow:hidden;-webkit-text-size-adjust:100%;text-size-adjust:100%}
body[data-workspace]{
 --workspace-gutter:clamp(14px,2.8vw,56px);--workspace-pad:clamp(10px,1.8vh,30px);--workspace-gap:clamp(8px,1.3vh,20px);
 --header-height:clamp(36px,5vh,60px);--tab-height:40px;
 height:100dvh;min-height:0;margin:0;display:grid;grid-template-columns:minmax(0,1fr);grid-template-rows:auto minmax(0,1fr);overflow:hidden
}
body[data-workspace]>header{
 position:relative;top:auto;z-index:3;min-width:0;margin:0;padding:0;
 background:#100e18;color:#f1e9f4;border:0;border-bottom:1px solid #463c51;
 font:14px/1.5 ui-monospace,SFMono-Regular,Menlo,Monaco,Consolas,"Liberation Mono",monospace;
 font-synthesis:none;font-feature-settings:normal;letter-spacing:normal;text-align:left
}
body[data-workspace]>header,body[data-workspace]>header *{box-sizing:border-box}
body[data-workspace] .header-inner,body[data-workspace] .workspace-tabs{
 width:100%;max-width:2000px;min-width:0;margin:0 auto;padding:0 var(--workspace-gutter);font:inherit
}
body[data-workspace] .header-inner{height:var(--header-height);display:flex;justify-content:space-between;align-items:center;gap:12px}
body[data-workspace] .brand{flex:none;width:19ch;font-size:17px;font-weight:650;letter-spacing:.045em;white-space:nowrap}
body[data-workspace] .header-note,body[data-workspace] .header-time{
 min-width:0;margin:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:#c4b8ce;
 font-size:14px;font-weight:400;line-height:1.5;text-align:right;font-variant-numeric:tabular-nums
}
body[data-workspace] .workspace-tabs{display:grid;grid-template-columns:repeat(${WORKSPACE_TABS.length},max-content);gap:6px;align-items:stretch}
body[data-workspace] .workspace-tab{
 display:flex;align-items:center;justify-content:center;min-width:0;min-height:var(--tab-height);margin:0;padding:5px 17px;
 border:1px solid;border-bottom:0;border-radius:9px 9px 0 0;
 font:600 14px/1.3 ui-monospace,SFMono-Regular,Menlo,Monaco,Consolas,"Liberation Mono",monospace;
 letter-spacing:.025em;text-decoration:none;text-align:center;white-space:nowrap
}
body[data-workspace] #tab-nucleosome-c{background:#432039;color:#efd9e9;border-color:#6a3855}
body[data-workspace] #tab-experiment-design{background:#f3d780;color:#4b1b31;border-color:#b59656}
body[data-workspace] #tab-pilot-explorer,body[data-workspace] #tab-unwrap-pilot{background:#0a1119;color:#d4e0ed;border-color:#354452}
body[data-workspace] #tab-endeavors{background:#302956;color:#e5e0ff;border-color:#7065a6}
body[data-workspace] #tab-remodelers{background:#0b383e;color:#a6f5e1;border-color:#427f7f}
body[data-workspace] .workspace-tab:hover{filter:brightness(1.13)}
body[data-workspace] .workspace-tab:focus-visible{outline:2px solid currentColor;outline-offset:-4px}
body[data-workspace] .workspace-tab[aria-current="page"]{box-shadow:inset 0 3px currentColor}
body[data-workspace]>main{width:100%;max-width:2000px;height:100%;min-width:0;min-height:0;margin:0 auto;padding:var(--workspace-pad) var(--workspace-gutter);display:grid;grid-template-rows:auto minmax(0,1fr);gap:var(--workspace-gap);overflow:hidden}
body[data-workspace] .title-row{display:flex;min-height:34px;min-width:0;margin:0;align-items:center;justify-content:space-between;gap:12px}
body[data-workspace] .title-row h1{margin:0;font-family:ui-monospace,SFMono-Regular,Menlo,Monaco,Consolas,"Liberation Mono",monospace;font-size:clamp(16px,1.6vw,26px);font-weight:550;line-height:1.25;letter-spacing:-.04em;white-space:nowrap}
@media(max-width:1100px),(max-height:780px){
 body[data-workspace]{--workspace-gutter:8px;--workspace-pad:6px;--workspace-gap:5px;--header-height:34px;--tab-height:34px}
 body[data-workspace] .header-inner{gap:6px}
 body[data-workspace] .brand{font-size:15px}
 body[data-workspace] .header-time,body[data-workspace] .header-note{font-size:12px}
 body[data-workspace] .workspace-tab{padding:3px 12px}
}
@media(max-width:980px){
 body[data-workspace] .workspace-tabs{grid-template-columns:repeat(${WORKSPACE_TABS.length},minmax(0,1fr));gap:3px}
 body[data-workspace] .workspace-tab{padding:3px 2px;letter-spacing:0;font-size:12px;line-height:1.15;white-space:normal}
}
@media(max-width:700px){
 body[data-workspace] .brand{font-size:14px}
 body[data-workspace] .title-row{min-height:30px}
 body[data-workspace] .title-row h1{font-size:14px}
}
@media(max-width:565px){
 body[data-workspace] .workspace-tabs{padding:0 5px;gap:2px;grid-template-columns:repeat(3,minmax(0,1fr))}
 body[data-workspace] .workspace-tab{padding:3px 1px;font:600 clamp(10px,2.94vw,12px)/1.15 system-ui,sans-serif;overflow-wrap:anywhere}
}
@media(max-height:500px) and (min-width:701px){
 body[data-workspace]{--header-height:28px;--tab-height:28px}
 body[data-workspace] .title-row{min-height:24px}
 body[data-workspace] .fullscreen-toggle{min-height:26px;padding-block:2px}
}
body[data-workspace] .playspace{position:relative}
body[data-workspace] .playspace .header-note{color:#a1e4dc;letter-spacing:.045em;font-size:clamp(11px,1vw,14px)}
body[data-workspace] .playspace .header-actions{margin-left:auto;margin-right:18px}
@media(max-width:820px) {
 body[data-workspace] .playspace .header-actions{margin-inline:0;gap:6px}
 body[data-workspace] .playspace .fullscreen-label{display:none}
}
@media(max-width:630px) {
 body[data-workspace] .brand{font-size:clamp(10px,3vw,13px)}
 body[data-workspace] .playspace .header-note{white-space:normal;text-wrap:balance;font-size:clamp(9px,2.4vw,11px);line-height:1.2;letter-spacing:0}
 body[data-workspace="nucleosome-c"] .playspace .brand>span{position:relative;top:-7px}
 body[data-workspace="nucleosome-c"] .playspace .header-time{position:absolute;bottom:1px;left:var(--workspace-gutter);font-size:10px;letter-spacing:.06em}
}
@media print{html,body[data-workspace]{height:auto;overflow:visible;display:block}body[data-workspace]>main{height:auto;display:block;overflow:visible}body[data-workspace]>header{display:none}}
`;

export function workspaceNavigation(activeId) {
  if (!WORKSPACE_TABS.some(tab => tab.id === activeId)) throw new Error("Unknown workspace section");
  const escape = value => value.replaceAll("&", "&amp;").replaceAll('"', "&quot;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
  return '<nav class="workspace-tabs" aria-label="Workspace sections">' + WORKSPACE_TABS.map(tab =>
    '<a class="workspace-tab" id="tab-' + escape(tab.id) + '" href="' + escape(tab.href) + '"' +
    (tab.id === activeId ? ' aria-current="page"' : '') + '>' + escape(tab.label) + '</a>'
  ).join("") + '</nav>';
}

