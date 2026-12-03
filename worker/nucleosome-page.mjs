import {FORCE_SCOUT_CSS, forceScoutPresentation} from "./nucleosome-force-scouts.mjs";
import {CALIBRATION_CSS, calibrationPresentation} from "./nucleosome-calibration.mjs";
import {PHONE_LAYOUT_CSS} from "./nucleosome-phone-layout.mjs";
import {FITTED_LAYOUT_CSS, createFittedLayout} from "./nucleosome-fit-layout.mjs";
import {VALIDATION_DATA_CSS, validationDataPresentation} from "./nucleosome-validation-data.mjs";
import { stagePresentation } from "./nucleosome-stage-details.mjs";
import { workspaceNavigation, WORKSPACE_SHELL_CSS } from "./dashboard-tabs.mjs";
import { DASHBOARD_BUILD_VERSION } from "../lib/dashboard-version.ts";
import { createDisplayUpdateMonitor } from "../lib/display-updates.ts";
import { FULLSCREEN_CSS, FULLSCREEN_HTML, createFullscreenControl } from "./nucleosome-fullscreen.mjs";

export const DASHBOARD_HTML = String.raw`<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="dark">
<meta name="spark-ui-build" content="${DASHBOARD_BUILD_VERSION}">
<meta name="robots" content="noindex,nofollow">
<title>SPARK BMC-LMU · Nucleosome-C</title>
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect width='32' height='32' rx='4' fill='%230f1115'/%3E%3Cpath d='M7 24V8h5l8 12V8h5v16h-5L12 12v12z' fill='%2378bf8a'/%3E%3C/svg%3E">
<style>
:root{color-scheme:dark;--bg:#0f1115;--panel:#15181e;--border:#2b3039;--text:#d9dce3;--muted:#9098a6;--green:#86c99a;--amber:#e5bd78;--cyan:#86bbcf;--purple:#b3a4df;--red:#e68c8c;font-family:ui-monospace,SFMono-Regular,Menlo,Monaco,Consolas,"Liberation Mono",monospace;font-size:14px;font-synthesis:none}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--text);line-height:1.5}button{font:inherit}header{border-bottom:1px solid var(--border)}.header-inner{max-width:1240px;margin:auto;display:flex;justify-content:space-between;align-items:center;padding:19px 32px;gap:16px}.brand{font-size:15px;font-weight:650;letter-spacing:.045em}.header-time{font-variant-numeric:tabular-nums;color:var(--muted);font-size:15px}main{max-width:1240px;margin:0 auto;padding:30px 32px 28px}.title-row{display:flex;align-items:center;justify-content:space-between;gap:20px;margin-bottom:22px}h1{font-size:19px;letter-spacing:-.04em;font-weight:550;margin:0}h1 span{color:var(--muted);font-weight:400}.feed{display:flex;gap:8px;align-items:center;color:var(--muted);font-size:11px}.dot{width:7px;height:7px;background:var(--muted);display:inline-block;border-radius:50%;flex-shrink:0}.dot.green{background:var(--green)}.dot.amber{background:var(--amber)}.overview{display:grid;grid-template-columns:1.65fr 1fr 1fr;border:1px solid var(--border);background:var(--panel);margin-bottom:20px}.metric{padding:22px 24px;min-width:0}.metric+.metric{border-left:1px solid var(--border)}.eyebrow{color:var(--muted);font-size:11px;letter-spacing:.075em;text-transform:uppercase}.value{font-size:40px;letter-spacing:-.07em;line-height:1.2;font-weight:550;margin:7px 0 8px;font-variant-numeric:tabular-nums}.value.green{color:var(--green)}.value .small{font-size:20px;letter-spacing:-.03em;color:var(--muted)}.metric-note{font-size:12px;color:var(--muted)}.total-bar{display:grid;grid-template-columns:repeat(6,1fr);gap:4px;height:9px;margin-top:17px}.total-segment{background:#282e36;overflow:hidden}.total-segment i{height:100%;display:block;background:var(--green)}.total-segment.current i{background:var(--cyan)}.attention{border:1px solid #594b33;background:#201c16;color:var(--amber);padding:12px 17px;display:flex;gap:18px;align-items:center;justify-content:space-between;font-size:12px;margin-bottom:20px}.attention-main{display:flex;align-items:center;gap:10px}.attention-meta{color:#bdab8d;font-size:11px;text-align:right}.grid{display:grid;grid-template-columns:1.65fr 1fr;gap:20px}.panel{border:1px solid var(--border);background:var(--panel);min-width:0}.panel-head{padding:14px 18px;border-bottom:1px solid var(--border);display:flex;gap:16px;justify-content:space-between;align-items:center}.panel-title{font-size:12px;letter-spacing:.035em;font-weight:550;margin:0}.panel-hint{font-size:10px;color:var(--muted)}.runs{padding:4px 18px 7px}.run{display:grid;grid-template-columns:83px minmax(60px,1fr) 47px 86px;gap:13px;align-items:center;padding:16px 0;min-height:64px}.run+.run{border-top:1px solid #242932}.run-label{font-size:12px}.run-label span{color:var(--muted)}.run-track{background:#292f37;height:7px;overflow:hidden}.run-fill{height:100%;background:var(--green)}.run-fill.current{background:var(--cyan)}.run-fill.failed{background:var(--red)}.run-percent{text-align:right;font-size:12px;font-variant-numeric:tabular-nums}.run-state{text-align:right;font-size:11px;color:var(--muted)}.run-state.complete{color:var(--green)}.run-state.current{color:var(--cyan)}.run-state.failed{color:var(--red)}.side{display:flex;flex-direction:column;gap:20px}.active-body{padding:17px 18px 18px}.active-top{display:flex;align-items:baseline;justify-content:space-between;margin-bottom:16px;gap:15px}.active-name{font-size:20px;color:var(--cyan)}.active-percent{font-size:23px;font-variant-numeric:tabular-nums;color:var(--cyan)}.detail{display:flex;justify-content:space-between;align-items:baseline;gap:12px;font-size:11px;margin:9px 0}.detail dt{color:var(--muted)}.detail dd{margin:0;text-align:right}.green{color:var(--green)}.amber{color:var(--amber)}.red{color:var(--red)}.muted{color:var(--muted)}dl{margin:0}.chart-body{padding:15px 18px 11px}svg.history{width:100%;height:122px;display:block;overflow:visible}.chart-labels{display:flex;justify-content:space-between;font-size:10px;color:var(--muted);margin-top:7px}.stages{display:grid;grid-template-columns:repeat(6,1fr);gap:0;margin-top:20px;border:1px solid var(--border);background:var(--panel)}.stage{padding:17px 15px;position:relative;min-width:0}.stage+.stage{border-left:1px solid var(--border)}.stage-number{font-size:10px;color:var(--muted);margin-bottom:7px}.stage-name{font-size:11px;white-space:nowrap}.stage-state{font-size:10px;margin-top:6px;color:var(--muted)}.stage-state.complete{color:var(--green)}.stage-state.in_progress{color:var(--cyan)}.stage-line{height:3px;margin-top:14px;background:#2a3038}.stage-line i{display:block;height:100%;background:var(--green)}.stage-line.current i{background:var(--cyan)}.next{margin-top:20px;display:flex;align-items:baseline;gap:16px;font-size:12px;padding:15px 18px;border:1px solid var(--border)}.next-label{color:var(--cyan);font-size:10px;letter-spacing:.1em;flex-shrink:0}.next-text{line-height:1.7}.next-text span{color:var(--muted)}.bottom{display:flex;align-items:center;justify-content:space-between;gap:15px;color:var(--muted);font-size:10px;margin-top:20px}.bottom-left{display:flex;gap:18px;flex-wrap:wrap}.refresh{background:transparent;border:1px solid var(--border);color:var(--muted);padding:5px 9px;cursor:pointer}.refresh:hover{border-color:var(--muted);color:var(--text)}.refresh:focus-visible{outline:2px solid var(--cyan);outline-offset:3px}.refresh:disabled{opacity:.5;cursor:wait}.loading{padding:45px 0;color:var(--muted);font-size:12px}.sr-only{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0,0,0,0)}[hidden]{display:none!important}
@media(min-width:1450px){main{padding-top:40px}.value{font-size:46px}.run{padding:19px 0}.header-inner{padding-top:22px;padding-bottom:22px}}
@media(max-width:860px){main{padding:24px 20px}.header-inner{padding:17px 20px}.overview{grid-template-columns:1.4fr 1fr 1fr}.metric{padding:18px 17px}.value{font-size:33px}.grid{grid-template-columns:1fr}.side{display:grid;grid-template-columns:1fr 1fr}.stages{grid-template-columns:repeat(3,1fr)}.stage:nth-child(4){border-left:0}.stage:nth-child(n+4){border-top:1px solid var(--border)}.attention{align-items:flex-start}.run{grid-template-columns:95px minmax(60px,1fr) 55px 95px;padding:15px 0}.title-row{align-items:flex-start}}
@media(max-width:540px){:root{font-size:13px}.header-inner{padding:15px 16px}.brand,.header-time{font-size:12px}main{padding:21px 16px}.title-row{display:block;margin-bottom:18px}h1{font-size:17px}.feed{margin-top:8px;font-size:10px}.overview{grid-template-columns:1fr 1fr}.metric:first-child{grid-column:1/-1;border-bottom:1px solid var(--border);padding:19px}.metric:nth-child(2){border-left:0}.metric{padding:17px 19px}.value{font-size:32px}.metric:first-child .value{font-size:48px}.metric-note{font-size:10px}.attention{display:block;padding:12px 14px}.attention-meta{margin:5px 0 0 17px;text-align:left;font-size:10px}.side{display:flex;gap:20px}.run{grid-template-columns:76px minmax(35px,1fr) 43px 72px;gap:9px}.run-state{font-size:10px}.runs{padding-left:14px;padding-right:14px}.run-label{font-size:11px}.stage{padding:13px 10px}.stage-name{font-size:10px}.stage-state{font-size:9px}.next{gap:12px;padding:12px 14px;font-size:11px}.bottom{align-items:flex-start}.bottom-left{display:block}.bottom-left span{display:block;margin-bottom:5px}}
@media(prefers-reduced-motion:no-preference){.run-fill,.total-segment i{transition:width .45s ease}}
/* One viewport overview. Extra evidence appears as screen area increases. */
html,body{height:100%;overflow:hidden}body{height:100dvh;display:grid;grid-template-rows:auto minmax(0,1fr)}
.header-inner{max-width:2000px;padding:clamp(9px,1.5vh,24px) clamp(14px,2.8vw,56px)}
main{width:100%;max-width:2000px;min-height:0;padding:clamp(10px,1.8vh,30px) clamp(14px,2.8vw,56px);display:grid;grid-template-rows:auto minmax(0,1fr);gap:clamp(8px,1.3vh,20px)}
.title-row{margin:0;display:flex;align-items:center}h1{font-size:clamp(16px,1.6vw,26px)}.feed{margin:0}
#content{min-height:0;display:grid;grid-template-rows:minmax(90px,1fr) auto minmax(140px,2fr) minmax(90px,.95fr) auto auto;gap:clamp(8px,1.4vh,20px)}
.overview{margin:0;grid-template-columns:1.45fr 1fr 1fr;border-radius:10px;overflow:hidden}.metric{padding:clamp(10px,1.8vh,28px) clamp(12px,1.8vw,32px);display:flex;flex-direction:column;justify-content:center}.value,.metric:first-child .value{font-size:clamp(25px,4.5vh,64px);margin:3px 0}.total-bar{margin-top:clamp(6px,1vh,16px);height:7px}.eyebrow{font-size:clamp(9px,.85vw,12px)}.metric-note{font-size:clamp(9px,.8vw,12px)}
.attention{margin:0;padding:8px 14px;border-radius:6px;background:#182822;border-color:#355044;color:var(--green)}.attention-meta{color:var(--muted)}
.grid{min-height:0;grid-template-columns:1.4fr 1fr;gap:clamp(8px,1.4vw,20px)}.panel{border-radius:9px;overflow:hidden;display:flex;flex-direction:column;min-height:0}.panel-head{padding:clamp(8px,1.1vh,16px) clamp(10px,1.4vw,22px)}.panel-title{font-size:clamp(10px,.9vw,14px)}.panel-hint{font-size:clamp(9px,.7vw,11px)}
.runs{flex:1;min-height:0;display:grid;grid-template-rows:repeat(6,1fr);padding:0 16px}.run{min-height:0;padding:4px 0;grid-template-columns:80px minmax(28px,1fr) 42px 64px;gap:10px}.run-label,.run-percent{font-size:clamp(10px,.9vw,14px)}.run-state{font-size:clamp(9px,.8vw,12px)}.run-track{border-radius:4px;height:6px}.side{min-height:0;display:grid;grid-template-columns:1fr 1fr;gap:12px}.active-body{flex:1;padding:10px 14px;display:flex;flex-direction:column;justify-content:space-evenly}.active-top{margin-bottom:6px}.active-name,.active-percent{font-size:clamp(16px,1.7vw,27px)}.detail{font-size:clamp(9px,.75vw,12px);margin:7px 0}.chart-body{min-height:0;flex:1;display:flex;flex-direction:column;justify-content:center;padding:12px}.history{min-height:30px;max-height:150px;flex:1}.chart-labels{font-size:9px}
.stages{margin:0;border-radius:9px;overflow:hidden;grid-template-columns:repeat(6,1fr);min-height:0}.stage{padding:clamp(9px,1.3vh,20px) clamp(8px,1.1vw,20px);display:flex;flex-direction:column;justify-content:center}.stage:nth-child(n){border-top:0}.stage+.stage{border-left:1px solid var(--border)}.stage-number{margin-bottom:3px}.stage-name{font-size:clamp(10px,1vw,15px)}.stage-state{font-size:clamp(9px,.8vw,12px);margin-top:3px}.stage-line{margin-top:8px;height:4px;border-radius:3px}.stage-note{color:var(--muted);font-size:clamp(9px,.7vw,11px);margin-top:7px;line-height:1.4}.stage[data-state="in_progress"]{background:linear-gradient(130deg,#182a33,#15181e)}.stage[data-state="complete"] .stage-number{color:var(--green)}
.next{margin:0;padding:7px 12px;font-size:clamp(10px,.9vw,13px);border-radius:6px}.next-text{line-height:1.4}.bottom{margin:0;align-items:center;font-size:clamp(9px,.75vw,12px)}.bottom-left{display:flex;gap:14px}.bottom-left span{margin:0}.refresh{border-radius:5px;font-size:10px}.capacity{color:var(--muted);font-size:10px;margin-left:auto}
@media(max-width:1200px){.side{grid-template-columns:1fr}.side .panel:last-child{display:none}.stage-note{font-size:9px}.capacity{display:none}}
@media(max-width:700px){:root{font-size:12px}.header-inner{padding:9px 14px}.brand,.header-time{font-size:11px}main{padding:10px 12px;gap:8px}.feed{font-size:9px}h1{font-size:15px}#content{gap:8px;grid-template-rows:minmax(83px,.9fr) auto minmax(150px,1.8fr) minmax(125px,1.35fr) auto auto}.overview{grid-template-columns:1.2fr 1fr 1fr}.metric:first-child{grid-column:auto;border-bottom:0;padding:10px}.metric:nth-child(2){border-left:1px solid var(--border)}.metric{padding:10px}.eyebrow{font-size:8px;letter-spacing:.02em}.value,.metric:first-child .value{font-size:clamp(24px,6vw,36px)}.metric-note{font-size:8px;line-height:1.4}.grid{grid-template-columns:1.2fr 1fr;gap:8px}.panel-head{padding:8px 10px;gap:4px}.panel-title{font-size:9px}.panel-hint{font-size:8px}.runs{padding:0 9px}.run{grid-template-columns:53px minmax(15px,1fr) 30px;gap:5px}.run-label{font-size:9px}.run-percent{font-size:9px}.run-state{display:none}.side{display:grid;gap:0}.active-body{padding:8px 10px}.active-name,.active-percent{font-size:14px}.active-top{gap:5px}.detail{font-size:8px;gap:4px;margin:8px 0}.detail dt{white-space:nowrap}.attention{display:flex;padding:7px 9px;font-size:9px;gap:8px}.attention-main{gap:6px}.attention-meta{font-size:8px;margin:0}.stages{grid-template-columns:repeat(3,1fr)}.stage{padding:8px 10px}.stage:nth-child(n+4){border-top:1px solid var(--border)}.stage:nth-child(4){border-left:0}.stage-number{display:none}.stage-name{font-size:10px}.stage-state{font-size:9px}.stage-note{font-size:8px;margin-top:4px}.stage-line{margin-top:5px;height:3px}.next{padding:6px 9px;font-size:9px;gap:9px}.next-label{font-size:9px}.bottom{font-size:8px;gap:5px}.bottom-left{gap:7px}.bottom-left span:last-child{display:none}.refresh{font-size:9px;padding:5px 7px}}
@media(max-height:650px) and (min-width:701px){.header-inner{padding-top:7px;padding-bottom:7px}main{padding-top:8px;padding-bottom:8px;gap:7px}#content{gap:7px;grid-template-rows:70px auto minmax(105px,1fr) 75px auto auto}.metric{padding:8px 16px}.value,.metric:first-child .value{font-size:26px}.total-bar{margin-top:5px;height:5px}.panel-head{padding:6px 10px}.run{padding:2px}.stage{padding:8px}.stage-note{font-size:8px;margin-top:3px}.detail{margin:4px 0}.next{padding:5px 10px}.attention{padding:5px 10px}.active-top{margin:0}.active-body{padding:5px 10px}}
@media(max-height:600px) and (max-width:700px){main{padding:7px 10px;gap:6px}#content{gap:6px;grid-template-rows:72px 27px minmax(128px,1fr) 112px auto 24px}.metric{padding:7px}.metric:first-child{padding:7px}.attention-meta{display:none}.detail{margin:5px 0}.stage{padding:6px 8px}.next{padding:5px 8px}.stage-note{font-size:8px}.panel-head{padding:6px 8px}.active-body{padding:5px 8px}}
@media(max-height:450px){.header-inner{padding-top:5px;padding-bottom:5px}main{padding:6px 12px;gap:5px}#content{grid-template-columns:1.2fr 1fr;grid-template-rows:67px minmax(95px,1fr) 26px 23px;gap:6px}.overview{grid-column:1}.attention{grid-column:1;grid-row:3}.grid{grid-column:1;grid-row:2;grid-template-columns:1fr 1fr}.stages{grid-column:2;grid-row:1/3;grid-template-columns:repeat(3,1fr)}.stage:nth-child(n+4){border-top:1px solid var(--border)}.stage:nth-child(4){border-left:0}.stage-number{display:none}.next{grid-column:2;grid-row:3;font-size:8px;overflow:hidden}.bottom{grid-column:1/-1;grid-row:4}.metric{padding:6px}.value,.metric:first-child .value{font-size:22px}.metric-note,.eyebrow{font-size:8px}.total-bar{height:4px;margin-top:4px}.panel-head{padding:4px 6px}.panel-title{font-size:8px}.panel-hint{display:none}.run{grid-template-columns:50px minmax(10px,1fr) 28px;gap:4px}.run-state{display:none}.runs{padding:0 6px}.run-label,.run-percent,.detail{font-size:8px}.active-top{margin:0}.active-name,.active-percent{font-size:12px}.active-body{padding:4px 6px}.detail{margin:3px 0}.stage{padding:6px}.stage-name{font-size:10px}.stage-state{font-size:8px}.stage-note{font-size:8px}.attention{padding:4px 6px;font-size:8px}.attention-meta{display:none}.side .panel:last-child{display:none}.bottom-left{font-size:8px}}
.next{display:block}.next-line{display:flex;gap:12px;align-items:baseline}.timing{display:flex;gap:16px;flex-wrap:wrap;margin-top:6px;padding-top:6px;border-top:1px solid var(--border);font-size:clamp(9px,.8vw,12px);color:var(--muted)}.timing strong{color:var(--cyan);font-weight:500}.rate-basis{font-size:clamp(8px,.7vw,11px);color:var(--muted);margin-top:4px;line-height:1.4}.hardware{color:var(--muted)}
@media(max-width:700px){.timing{gap:3px 10px;margin-top:4px;padding-top:4px;font-size:8px}.rate-basis{font-size:8px;margin-top:3px}.next-line{gap:8px}.hardware{display:none}}
@media(max-height:450px){.next{grid-row:3;max-height:26px;padding:4px 6px}.next-line{display:none}.timing{margin:0;padding:0;border:0;font-size:8px;gap:4px}.rate-basis{display:none}.hardware{display:none}}
@media(max-width:700px){h1{white-space:nowrap;font-size:14px}.stage-note{line-height:1.2}.detail:nth-child(3),.detail:nth-child(4){display:none}.active-body{justify-content:center;gap:6px}.detail{margin:3px 0}}
@media(max-height:600px) and (max-width:700px){#content{grid-template-rows:84px 24px minmax(116px,1fr) 118px auto 22px}.metric,.metric:first-child{padding:5px 7px}.value,.metric:first-child .value{font-size:24px}.eyebrow{white-space:nowrap}.stage-note{font-size:7.5px}.stage{padding:5px 7px}.stage-line{margin-top:4px}.stage-name{font-size:9px}.stage-state{font-size:8px}.detail{margin:3px 0}.bottom-left{gap:5px}.bottom-left span:nth-child(2){font-size:7px}}
@media(max-height:600px) and (max-width:700px){.eyebrow{line-height:1.2}.value,.metric:first-child .value{margin:2px 0}.total-bar{height:4px;margin-top:4px}.run{padding:0;line-height:1.1}.active-body{justify-content:flex-start;gap:4px;padding:5px 6px}.active-top{margin:0}.detail{margin:1px 0}.stage{padding:4px 6px;line-height:1.15}.stage-state{margin-top:2px}.stage-line{margin-top:3px}.stage-note{margin-top:3px}}
/* The workspace shell stays dark; the selected study has its own wine/plum theme. */
body[data-workspace="nucleosome-c"]{--bg:#160c18;--panel:#211226;--border:#4a2a44;--text:#f1e3ec;--muted:#b19aaa;--green:#9dceae;--amber:#e3b989;--cyan:#d0a4d9;--purple:#c89ccf;--red:#e2a1b3}
header{background:#100b13}.workspace-tabs{max-width:2000px;margin:auto;display:flex;gap:6px;padding:0 clamp(14px,2.8vw,56px);min-width:0}
.workspace-tab{display:inline-flex;align-items:center;min-height:34px;padding:5px 17px;border:1px solid transparent;border-bottom:0;border-radius:9px 9px 0 0;color:var(--muted);text-decoration:none;font-size:12px;letter-spacing:.025em;white-space:nowrap}
.workspace-tab[aria-current="page"]{color:#efd9e9;background:#432039;border-color:#6a3855;box-shadow:inset 0 2px #ad668e}
.workspace-tab:hover{color:var(--text);background:#2c182c}.workspace-tab:focus-visible{outline:2px solid var(--cyan);outline-offset:-3px}
#tab-experiment-design{background:#f3d780;color:#4b1b31;border-color:#b59656}#tab-experiment-design:hover{background:#ffe9a6;color:#4b1b31}
.run-track,.total-segment,.stage-line{background:#3a263d}.run+.run{border-top-color:#3a263d}.stage[data-state="in_progress"]{background:linear-gradient(130deg,#3a203d,#211226)}
.attention{background:#202122;border-color:#41423f}.overview,.panel,.stages{box-shadow:0 4px 20px #08040a18}
@media(max-width:700px){.workspace-tabs{padding:0 12px}.workspace-tab{min-height:29px;font-size:10px;padding:4px 12px}.header-inner{padding-top:7px;padding-bottom:7px}}
@media(max-height:600px) and (max-width:700px){.header-inner{padding-top:5px;padding-bottom:5px}.workspace-tab{min-height:26px;font-size:9px;padding:3px 10px}main{gap:4px}.stage-note{line-height:1.1}}
@media(max-height:450px){.workspace-tab{min-height:25px;font-size:10px;padding:3px 12px}.header-inner{padding-top:4px;padding-bottom:4px}main{padding-top:4px;padding-bottom:4px}}
@media(max-height:850px) and (min-width:701px){.stage-number{display:none}.stage{padding-top:7px;padding-bottom:7px}.stage-note{margin-top:4px;line-height:1.2}.metric{padding-top:9px;padding-bottom:9px}.metric .value{line-height:1.1}.metric .total-bar{margin-top:6px}}
@media(max-height:600px) and (max-width:700px){.title-row{display:none}main{grid-template-rows:minmax(0,1fr)}}
@media(max-height:450px){.metric,.metric:first-child{padding:4px 6px}.metric .value,.metric:first-child .value{font-size:20px;line-height:1;margin:1px 0}.metric .eyebrow,.metric-note{font-size:7.5px;line-height:1.1}.metric .total-bar{margin-top:3px;height:3px}}
.connection-group{display:flex;align-items:center;justify-content:flex-end;gap:12px;flex-wrap:wrap}.connection-group .feed{white-space:nowrap}.dot.red{background:var(--red)}
@media(max-width:700px){.connection-group{flex-direction:column;align-items:flex-end;gap:2px}}
${WORKSPACE_SHELL_CSS}

${FITTED_LAYOUT_CSS}
${FULLSCREEN_CSS}
${VALIDATION_DATA_CSS}
${CALIBRATION_CSS}
${FORCE_SCOUT_CSS}
${PHONE_LAYOUT_CSS}

</style>
</head>
<body data-workspace="nucleosome-c">
<header><div class="header-inner"><div class="brand">SPARK BMC-LMU</div><div class="header-actions"><time id="updated" class="header-time" aria-label="Information update time in Berlin">------------</time>${FULLSCREEN_HTML}</div></div>${workspaceNavigation("nucleosome-c")}</header>
<main id="nucleosome-c" aria-labelledby="tab-nucleosome-c">
<div class="title-row"><h1>Nucleosome <span>/ experiment</span></h1><div class="connection-group"><div class="feed"><i class="dot" id="feed-dot" aria-hidden="true"></i><span id="feed-state" role="status">Connecting</span></div></div></div>
<div id="loading" class="loading" role="status">Loading progress…</div>
<div id="content" hidden data-layout="single" data-density="0">
<div class="progress-pane"><section class="overview" aria-label="Baseline overview">
<div class="metric"><div class="eyebrow">Baseline saved</div><div class="value green" id="overall">—</div><div class="metric-note" id="saved-total">—</div><div class="total-bar" id="total-bar" role="progressbar" aria-label="Overall saved simulation steps" aria-valuemin="0" aria-valuemax="100"></div></div>
<div class="metric"><div class="eyebrow">Runs complete</div><div class="value" id="finished">—</div><div class="metric-note" id="finished-note">—</div></div>
<div class="metric"><div class="eyebrow">Study stages</div><div class="value" id="remaining">—</div><div class="metric-note" id="remaining-note">—</div></div>
</section>
<div class="attention" id="attention" role="status"><div class="attention-main"><i class="dot amber" aria-hidden="true"></i><span id="attention-title">—</span></div><div class="attention-meta" id="attention-meta">—</div></div>
<div class="grid">
<div class="completed-runs" id="completed-runs" aria-label="Completed baseline and control runs">
<section class="panel baseline-panel" aria-labelledby="runs-heading"><div class="panel-head"><h2 class="panel-title" id="runs-heading">Baseline · six replicas</h2><span class="panel-hint">100 ps each</span></div><div class="runs" id="runs"></div></section>
<div class="side">
<section class="panel controls-panel" aria-labelledby="active-heading"><div class="panel-head"><h2 class="panel-title" id="active-heading">Controls</h2><span class="panel-hint" id="controls-complete">—</span></div><div class="control-columns">
<div class="control-group"><h3 class="control-group-title">Apo</h3><div class="control-runs" id="apo-runs"></div><div class="current-control-meta" id="control-current-meta"><div class="meta-current"><span>Current</span><strong id="active-name">—</strong><span id="active-percent">—</span><span id="active-status">—</span></div><div class="control-current-evidence" id="control-current-detail">—</div><dl hidden><div class="detail"><dt>Saved steps</dt><dd id="active-steps">—</dd></div><div class="detail"><dt>Guards</dt><dd id="active-guards">—</dd></div><div class="detail"><dt>Checkpoint</dt><dd id="active-at">—</dd></div><div class="detail"><dt>Runtime</dt><dd id="runtime">—</dd></div></dl></div></div>
<div class="control-group"><h3 class="control-group-title">DNA controls</h3><div class="control-runs" id="dna-runs"></div></div>
</div></section>
<section class="panel" aria-labelledby="history-heading"><div class="panel-head"><h2 class="panel-title" id="history-heading">Saved progress</h2><span class="panel-hint" id="history-total">—</span></div><div class="chart-body"><svg id="history" class="history" viewBox="0 0 360 122" role="img" aria-label="Cumulative saved simulation progress"></svg><div class="chart-labels"><span id="history-start">—</span><span id="history-end">—</span></div></div></section>
</div>
</div>
<section class="panel validation-panel" id="validation-panel" aria-labelledby="validation-heading"><div class="panel-head"><h2 class="panel-title" id="validation-heading">Validation data</h2><span class="panel-hint" id="validation-total">—</span></div><div class="validation-body"><div class="validation-state" id="validation-state" role="status">Awaiting verified plan</div><div id="validation-runs"></div></div></section>
</div>
<section class="panel calibration-panel" id="force-scout-panel" aria-labelledby="force-scout-heading" hidden><div class="panel-head"><h2 class="panel-title" id="force-scout-heading">Force tests · exploratory</h2><span class="panel-hint" id="force-scout-summary"></span></div><div class="calibration-body"><div class="calibration-grid force-scout-grid" id="force-scout-runs"></div><p class="calibration-note">Opening unvalidated · heldout blocked</p></div></section>
<section class="panel calibration-panel" id="calibration-panel" aria-labelledby="calibration-heading" hidden><div class="panel-head"><h2 class="panel-title" id="calibration-heading">100 ps calibration benchmarks</h2><span class="panel-hint" id="calibration-summary"></span></div><div class="calibration-body"><div class="calibration-grid" id="calibration-runs"></div><p class="calibration-note"><span class="calibration-note-full">Bars show saved steps. Stopped runs remain incomplete; calibration is not physical validation.</span><span class="calibration-note-short">Calibration only; stopped runs are incomplete.</span></p></div></section>
</div>
<section class="stages" id="stages" aria-label="Study stages"></section>
<div class="activity-pane">
<div class="next"><div class="next-line"><span class="next-label" id="activity-label">NOW / NEXT</span><div class="next-text" id="next">—</div></div><div class="timing"><span>Controls <strong id="eta-controls">calculating…</strong></span><span>Defined program <strong id="eta-program">measuring…</strong></span><span>Conditional ceiling <strong id="eta-ceiling">measuring…</strong></span></div><div class="rate-basis" id="rate-basis">Daily ranges use measured saved progress.</div></div>
</div>
<footer class="bottom" aria-label="Computation safeguards and source observation"><div class="guard-compact"><span id="guard-compact-state">—</span><span id="guard-compact-contact">—</span></div><section class="guard-status"><div class="guard-title" id="watchdog">Computation safeguards</div><div class="guard-metrics"><span id="guard-checks">Saved guard checks: —</span><span id="native-recovery">Native recovery point: —</span><span id="controller-confirmed">Controller confirmation: —</span><span id="controller-deadline">Controller check due: —</span></div><div class="guard-note" id="guard-note">Safeguards are reported at the source observation time.</div></section><div class="footer-actions"><span id="checked">—</span><span>Page checks every 30s</span></div><span class="capacity">21 defined runs · up to 48 conditional · 69 maximum</span></footer>
</div>
<noscript><p>JavaScript is required to display progress.</p></noscript>
</main>
<script>
(function(){
  'use strict';
  var data=null,busy=false,lastRead=0,failed=false;
  var $=function(id){return document.getElementById(id)};
  var nf=new Intl.NumberFormat('en-US');
  var labels={'601-A':'601 A','control-A':'Control A','601-B':'601 B','control-B':'Control B','601-C':'601 C','control-C':'Control C'};
  var stageLabels={audit:'Setup',baseline:'Baseline',components:'Controls',pulling:'Force tests',heldout:'Confirmation',conclusions:'Results'};
  var stageNotes={audit:'Inputs · guards',baseline:'6 bound replicas',components:'3 systems · 9 runs',pulling:'Qualify · 6 scouts · ≤12 extra',heldout:'≤36 independent runs',conclusions:'Model comparison'};
  function parts(value){return new Intl.DateTimeFormat('en-US',{timeZone:'Europe/Berlin',month:'2-digit',day:'2-digit',year:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(new Date(value)).reduce(function(a,p){a[p.type]=p.value;return a},{})}
  function stamp(value){var p=parts(value);return p.month+p.day+p.year+p.hour+p.minute}
  function time(value){return new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/Berlin',hour:'2-digit',minute:'2-digit',timeZoneName:'short',hourCycle:'h23'}).format(new Date(value))}
  function day(value){return new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/Berlin',day:'numeric',month:'short'}).format(new Date(value))}
  function age(value){var m=Math.max(0,Math.floor((Date.now()-Date.parse(value))/60000));return m<1?'just now':m<60?m+'m ago':m<1440?Math.floor(m/60)+'h '+m%60+'m ago':Math.floor(m/1440)+'d '+Math.floor(m%1440/60)+'h ago'}
  function duration(seconds){var hours=Math.ceil(seconds/3600);return hours<48?'~'+hours+'h':'~'+Math.round(hours/24*10)/10+'d'}
  function node(tag,cls,text){var n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n}
  function svgNode(tag,attributes){var n=document.createElementNS('http://www.w3.org/2000/svg',tag);Object.keys(attributes).forEach(function(k){n.setAttribute(k,attributes[k])});return n}
  var stageModel=(${stagePresentation.toString()});
  var validationModel=(${validationDataPresentation.toString()});
  var forceScoutModel=(${forceScoutPresentation.toString()});
  var calibrationModel=(${calibrationPresentation.toString()});
  var fittedLayout=(${createFittedLayout.toString()})(document,window,function(){render()});
  (${createFullscreenControl.toString()})(document,window,function(){fittedLayout.update()});
  function render(){
    if(!data)return;
    var layout=fittedLayout.configuration();
    var jobs=data.jobs,total=jobs.reduce(function(s,j){return s+j.step},0),pct=total/6000;
    var done=jobs.filter(function(j){return j.status==='completed'}).length;
    var stops=jobs.filter(function(j){return j.status==='guard_stop'}).length;
    var active=jobs.find(function(j){return j.status==='checkpoint'})||jobs.find(function(j){return j.status==='queued'})||null;
    var controls=data.controls||[],controlCurrent=controls.find(function(j){return j.status==='checkpoint'})||null;
    var controlLabels={'free-601-A':'601 DNA A','free-601-B':'601 DNA B','free-601-C':'601 DNA C','free-control-A':'Control DNA A','free-control-B':'Control DNA B','free-control-C':'Control DNA C','apo-A':'Apo A','apo-B':'Apo B','apo-C':'Apo C'};
    var current=controlCurrent||active||(jobs.length?jobs[jobs.length-1]:null);
    $('updated').textContent=stamp(data.information_updated_at);
    $('updated').dateTime=data.information_updated_at;
    $('updated').title='Information updated '+day(data.information_updated_at)+' '+time(data.information_updated_at)+' · Europe/Berlin';
    $('overall').textContent=pct.toFixed(pct%1?1:0)+'%';
    $('saved-total').textContent=nf.format(total)+' / 600,000 steps saved';
    $('finished').textContent=done+' / 6';
    $('finished-note').textContent=stops?stops+' guard stop'+(stops===1?'':'s'):done===6?'Baseline complete':(6-done)+' runs remaining';
    $('remaining').textContent=data.stages.filter(function(s){return s.state==='complete'}).length+' / '+data.stages.length;
    $('remaining-note').textContent='Later stages gated';
    var totalBar=$('total-bar');totalBar.replaceChildren();totalBar.setAttribute('aria-valuenow',pct.toFixed(1));
    jobs.forEach(function(job){var segment=node('div','total-segment'+(job.status==='checkpoint'?' current':''));var fill=node('i');fill.style.width=(job.step/1000)+'%';segment.append(fill);segment.title=labels[job.id]+': '+(job.step/1000)+'%';totalBar.append(segment)});
    var runRows=$('runs');runRows.replaceChildren();
    jobs.forEach(function(job){
      var isCurrent=job.status==='checkpoint',isStop=job.status==='guard_stop';
      var row=node('div','run'),baselineLabel=node('div','run-label');baselineLabel.append(node('span','control-label-full',labels[job.id]),node('span','control-label-short',labels[job.id].replace('Control','Ctrl')));row.append(baselineLabel);
      var track=node('div','run-track'),fill=node('div','run-fill'+(isCurrent?' current':isStop?' failed':''));
      fill.style.width=(job.step/1000)+'%';track.append(fill);track.setAttribute('role','progressbar');track.setAttribute('aria-label',labels[job.id]);track.setAttribute('aria-valuemin','0');track.setAttribute('aria-valuemax','100');track.setAttribute('aria-valuenow',String(job.step/1000));row.append(track);
      row.append(node('span','run-percent',(job.step/1000).toFixed(job.step%1000?1:0)+'%'));
      row.append(node('span','run-state'+(job.status==='completed'?' complete':isCurrent?' current':isStop?' failed':''),job.status==='completed'?'✓ done':isCurrent?'saved':isStop?'guard stop':'queued'));
      runRows.append(row);
    });
    $('controls-complete').textContent=controls.length?controls.filter(function(j){return j.status==='completed'}).length+' / 9 complete':'Awaiting verified controls';
    var shortControlLabels={'free-601-A':'601 A','free-601-B':'601 B','free-601-C':'601 C','free-control-A':'Ctrl A','free-control-B':'Ctrl B','free-control-C':'Ctrl C','apo-A':'Apo A','apo-B':'Apo B','apo-C':'Apo C'};
    function controlRows(id,apo){
      var target=$(id);target.replaceChildren();
      controls.filter(function(j){return j.id.startsWith('apo-')===apo}).forEach(function(j){
        var complete=j.status==='completed',stopped=j.status==='stopped',row=node('div','run control-run');row.setAttribute('data-control-id',j.id);
        var label=node('div','run-label');label.append(node('span','control-label-full',controlLabels[j.id]),node('span','control-label-short',shortControlLabels[j.id]));row.append(label);
        var track=node('div','run-track'),fill=node('div','run-fill');fill.style.width=(j.step/1000)+'%';track.append(fill);track.setAttribute('role','progressbar');track.setAttribute('aria-label',controlLabels[j.id]);track.setAttribute('aria-valuemin','0');track.setAttribute('aria-valuemax','100');track.setAttribute('aria-valuenow',String(j.step/1000));row.append(track);
        row.append(node('span','run-percent'+(complete||j.status==='checkpoint'?' green':stopped?' amber':' muted'),(j.step/1000).toFixed(j.step%1000?1:0)+'%'));
        var reportedActive=j.status==='checkpoint',stateLabel=complete?'✓ done':stopped?'stopped':reportedActive?'Active':'queued';
        var state=node('span','run-state'+(complete?' complete':stopped?' stopped':reportedActive?' green':''),stateLabel);
        if(reportedActive){state.title='Active at the source observation '+day(data.information_updated_at)+' '+time(data.information_updated_at)+'; latest update shown below';row.title=state.title}
        row.append(state);
        row.setAttribute('aria-label',controlLabels[j.id]+': '+nf.format(j.step)+' of 100,000 saved steps; '+(reportedActive?'Active at the source observation':j.status)+(j.native_step!=null?'; native recovery '+nf.format(j.native_step):''));target.append(row);
      });
    }
    controlRows('apo-runs',true);controlRows('dna-runs',false);
    var validation=validationModel(data.validation_data);
    $('validation-state').textContent=validation.status;
    $('validation-total').textContent=validation.cap?nf.format(validation.total)+' / '+nf.format(validation.cap)+' steps':'—';
    var validationRows=$('validation-runs');validationRows.replaceChildren();
    validation.rows.forEach(function(item){
      var row=node('div','validation-run');row.dataset.modelId=item.id;
      var title=node('div','validation-run-title');title.append(node('span',null,item.name),node('span',null,item.percent.toFixed(item.percent%1?1:0)+'%'));row.append(title);
      var track=node('div','run-track'),fill=node('div','run-fill');fill.style.width=item.percent+'%';track.append(fill);
      track.setAttribute('role','progressbar');track.setAttribute('aria-label',item.name+' validation data');track.setAttribute('aria-valuemin','0');track.setAttribute('aria-valuemax',String(item.cap));track.setAttribute('aria-valuenow',String(item.step));row.append(track);
      var stats=node('div','validation-stats');stats.append(node('span',null,nf.format(item.step)+' / '+nf.format(item.cap)),node('span','validation-time',item.time_ps.toLocaleString('en-US',{maximumFractionDigits:2})+' / '+item.duration_ps+' ps'));row.append(stats);
      validationRows.append(row);
    });
    var calibrationActivity=(data.activities||[]).find(function(a){return a.calibration_data});
    var calibration=calibrationModel(calibrationActivity?calibrationActivity.calibration_data:null);
    $('calibration-panel').hidden=!calibration.rows.length;
    $('calibration-summary').textContent=calibration.summary;
    var calibrationRows=$('calibration-runs');calibrationRows.replaceChildren();
    calibration.rows.forEach(function(item){
      var row=node('div','calibration-run');row.dataset.calibrationId=item.id;row.dataset.state=item.status;
      if(item.history){row.title=item.history;row.setAttribute('aria-description',item.history)}
      var title=node('div','calibration-run-title'),state=node('span','calibration-run-state');state.append(node('span','calibration-state-full',item.label),node('span','calibration-state-short',item.short_label));var calibrationName=node('span','calibration-name');calibrationName.append(node('span','calibration-name-full',item.name),node('span','calibration-name-short',item.name.replace('Matched','Ctrl').replace(' · ',' ').replace(' pN','pN')));title.append(calibrationName,state);row.append(title);
      var track=node('div','run-track'),fill=node('div','run-fill');fill.style.width=item.percent+'%';track.append(fill);
      track.setAttribute('role','progressbar');track.setAttribute('aria-label',item.name+' saved calibration steps');track.setAttribute('aria-valuemin','0');track.setAttribute('aria-valuemax',String(item.cap));track.setAttribute('aria-valuenow',String(item.step));track.setAttribute('aria-valuetext',nf.format(item.step)+' of '+nf.format(item.cap)+' saved steps; '+item.label);row.append(track);
      var stats=node('div','calibration-stats');stats.append(node('span',null,nf.format(item.step)+' / '+nf.format(item.cap)+' steps'),node('span','calibration-percent',item.percent.toFixed(2)+'%'));row.append(stats);
      row.append(node('div','calibration-time',item.time_ps.toLocaleString('en-US',{maximumFractionDigits:2})+' / '+item.duration_ps+' ps · '+nf.format(item.samples)+' samples'));
      calibrationRows.append(row);
    });
    var scoutActivity=(data.activities||[]).find(function(a){return a.force_scouts});
    var scouts=forceScoutModel(scoutActivity?scoutActivity.force_scouts:null);
    $('content').setAttribute('data-has-force-scouts',String(!!scouts.rows.length));
    $('force-scout-panel').hidden=!scouts.rows.length;$('force-scout-summary').textContent=scouts.summary;
    var scoutRows=$('force-scout-runs');scoutRows.replaceChildren();
    scouts.rows.forEach(function(item){
      var row=node('div','calibration-run');row.dataset.scoutId=item.id;row.dataset.state=item.status;
      var title=node('div','calibration-run-title');var name=node('span','calibration-name');name.append(node('span','scout-name-full',item.name),node('span','scout-name-short',item.short_name));title.append(name,node('span','calibration-run-state',item.label));row.append(title);
      var track=node('div','run-track'),fill=node('div','run-fill');fill.style.width=item.percent+'%';track.append(fill);
      track.setAttribute('role','progressbar');track.setAttribute('aria-label',item.name+' saved force-test steps');track.setAttribute('aria-valuemin','0');track.setAttribute('aria-valuemax','100000');track.setAttribute('aria-valuenow',String(item.step));row.append(track);
      var stats=node('div','calibration-stats');stats.append(node('span',null,nf.format(item.step)+' / 100,000'),node('span','calibration-percent',item.percent.toFixed(2)+'%'));row.append(stats);
      row.append(node('div','calibration-time',item.time_ps.toLocaleString('en-US',{maximumFractionDigits:2})+' / 100 ps'));scoutRows.append(row);
    });
    if(current){
      $('active-name').textContent=controlLabels[current.id]||labels[current.id];$('active-percent').textContent=(current.step/1000)+'%';
      $('active-steps').textContent=nf.format(current.step)+' / 100,000';
      $('active-guards').textContent=current.guards_pass===true?(controlCurrent?'All saved guards pass':'6 / 6 pass'):current.guards_pass===false?'Guard stop':'Pending';
      $('active-guards').className=current.guards_pass===true?'green':current.guards_pass===false?'red':'muted';
      $('active-at').textContent=current.checkpoint_at?(controlCurrent?'Native '+nf.format(current.native_step)+' · ':'')+day(current.checkpoint_at)+' · '+time(current.checkpoint_at):'Pending';
      $('active-status').textContent=current.checkpoint_at?age(current.checkpoint_at):'Queued';
    }
    var stale=current&&current.checkpoint_at&&Date.now()-Date.parse(current.checkpoint_at)>1500000;
    var runtime=controlCurrent?controlCurrent.runtime:data.runtime_observation;
    var confirmed=controlCurrent?Boolean(runtime&&runtime.identity_verified&&runtime.advancing&&Date.now()-Date.parse(runtime.at)<=360000):data.runtime_confirmed&&runtime&&Date.now()-Date.parse(runtime.at)<=360000;
    $('runtime').textContent=controlCurrent?'Updated '+age(data.information_updated_at):done+stops===6?'Bound runs finished':'Updated '+age(data.information_updated_at);
    $('runtime').className=(controlCurrent?confirmed:done+stops===6||confirmed)?'green':'amber';
    if(confirmed&&current&&runtime.job===current.id){$('active-status').textContent=nf.format(runtime.observed_step)+' observed';$('active-guards').textContent=runtime.guards_pass?'6 / 6 pass':'Guard stop';$('active-guards').className=runtime.guards_pass?'green':'red'}
    $('attention').hidden=done+stops===6&&!stops;
    $('attention-title').textContent=stops?'Guard stop recorded':confirmed?'Simulation advancing':'Latest saved progress';
    $('attention-meta').textContent=confirmed?((controlCurrent?controlCurrent.step:runtime.observed_step)/1000).toFixed(2)+' ps observed':current&&current.checkpoint_at?'Last checkpoint '+age(current.checkpoint_at):'Next run queued';
    var chart=$('history');chart.replaceChildren();
    var history=data.history||[],width=360,height=112;
    [0,0.5,1].forEach(function(f){chart.append(svgNode('line',{x1:0,y1:height-f*height,x2:width,y2:height-f*height,stroke:'#2b3039','stroke-width':1,'stroke-dasharray':'3 5'}))});
    if(history.length>1){
      var begin=Date.parse(history[0].at),end=Date.parse(history[history.length-1].at),span=Math.max(end-begin,1);
      var coordinates=history.map(function(p){return [((Date.parse(p.at)-begin)/span*width).toFixed(2),(height-p.step/600000*height).toFixed(2)]});
      var path='M '+coordinates.map(function(p){return p.join(' ')}).join(' L ');
      chart.append(svgNode('path',{d:path+' L '+width+' '+height+' L 0 '+height+' Z',fill:'#86c99a',opacity:0.055}));
      chart.append(svgNode('path',{d:path,fill:'none',stroke:'#86c99a','stroke-width':2,'stroke-linejoin':'round','vector-effect':'non-scaling-stroke'}));
      var last=coordinates[coordinates.length-1];chart.append(svgNode('circle',{cx:last[0],cy:last[1],r:3,fill:'#86c99a'}));
      $('history-start').textContent=day(history[0].at);$('history-end').textContent=day(history[history.length-1].at)+' · '+time(history[history.length-1].at);
    }else{$('history-start').textContent='Checkpoint history';$('history-end').textContent='Pending'}
    $('history-total').textContent=(total/1000)+' / 600 ps';
    chart.setAttribute('aria-label','Saved progress: '+(total/1000)+' of 600 picoseconds');
    var stages=$('stages');stages.replaceChildren();
    data.stages.forEach(function(stage,index){
      var model=stageModel(stage,data,layout.density),card=node('div','stage');card.setAttribute('data-state',stage.state);card.setAttribute('data-stage-id',stage.id);
      var head=node('div','stage-header'),top=node('div','stage-topline');
      top.append(node('div','stage-number','0'+(index+1)),node('div','stage-state '+stage.state,model.status));head.append(top);
      head.append(node('div','stage-name',layout.density>=2&&stage.id==='heldout'?'Confirm':stageLabels[stage.id]),node('div','stage-summary',model.summary));
      var line=node('div','stage-line'+(stage.state==='in_progress'?' current':'')),fill=node('i');fill.style.width=Math.max(0,Math.min(100,model.percent))+'%';line.append(fill);head.append(line);card.append(head);
      var details=node('div','stage-details');details.append(node('div','stage-details-heading',model.heading));var list=node('ul','stage-details-list');model.rows.forEach(function(row){list.append(node('li','stage-detail '+row.tone,row.text))});details.append(list);card.append(details);stages.append(card);
    });
    $('control-current-meta').hidden=!controlCurrent;
    $('control-current-detail').replaceChildren();
    if(controlCurrent){
      $('control-current-detail').append(node('span',null,nf.format(controlCurrent.step)+' saved'),node('span',null,nf.format(controlCurrent.guard_rows)+' saved guards pass'),node('span',null,'Native '+nf.format(controlCurrent.native_step)));
    }
    var todo=[];
    if(stops)todo.push('Review guard stop');
    
    jobs.filter(function(j){return !['completed','guard_stop'].includes(j.status)}).forEach(function(j){todo.push((j.step?'Finish ':'Run ')+labels[j.id])});
    if(!todo.length){var pending=data.stages.find(function(s){return s.state!=='complete'});todo.push(pending?stageLabels[pending.id]:'Review results')}
    if(data.next_actions&&data.next_actions.length)todo=data.next_actions;
    if(data.activities&&data.activities.length)todo=data.activities.filter(function(a){return a.state==='active'||a.state==='blocked'}).map(function(a){return a.label+': '+a.detail}).concat(todo);
    if(layout.density>0){
      var activities=(data.activities||[]).filter(function(a){return (a.state==='active'||a.state==='blocked')&&a.label!=='Apo C'});
      todo=activities.map(function(a){return a.label==='Library migration'?(layout.density>=2?'Library: recovery/offload':'Library migration: verifying recovery and offloading files'):a.label+': '+a.detail});
      todo=todo.concat((data.next_actions||[]).map(function(t){return layout.density>=2?t.replace('Finish apo C','Finish C').replace('Review the remaining DNA controls','Review DNA controls'):t}));
    }
    if(layout.compact&&calibration.rows.length){
      var runningCalibration=calibration.rows.find(function(r){return r.status==='running'});
      todo=[runningCalibration?runningCalibration.name+': '+runningCalibration.time_ps.toLocaleString('en-US',{maximumFractionDigits:2})+' / '+runningCalibration.duration_ps+' ps saved':calibration.summary];
      var queuedCalibrations=calibration.rows.filter(function(r){return r.status==='queued'}).length;
      if(queuedCalibrations)todo.push(queuedCalibrations+' queued');
    }
    if(scouts.rows.length){var runningScout=scouts.rows.find(function(r){return r.status==='running'});todo=[runningScout?runningScout.name+': '+runningScout.time_ps.toLocaleString('en-US',{maximumFractionDigits:2})+' / 100 ps saved':scouts.summary,'Opening labels unvalidated; heldout blocked'].concat(layout.compact?[]:(data.next_actions||[]))}
    $('activity-label').textContent=Date.now()-Date.parse(data.information_updated_at)>900000?'LAST OBSERVED':'NOW / NEXT';
    $('next').replaceChildren();todo.slice(0,4).forEach(function(item){$('next').append(node('span','activity-item',item))});
    var safety=data.guard_summary,expired=Boolean(safety&&safety.armed&&Date.now()>Date.parse(safety.controller_deadline_at));
    $('watchdog').textContent=controlCurrent&&controlCurrent.guards_pass?'Saved computation guards pass':'Computation safeguards';
    $('watchdog').className='guard-title '+(controlCurrent&&controlCurrent.guards_pass?'green':'muted');
    $('guard-compact-state').textContent=controlCurrent?nf.format(controlCurrent.guard_rows)+' guards pass · Native '+nf.format(controlCurrent.native_step):'Saved computation guards';
    $('guard-compact-contact').textContent='Updated '+day(data.information_updated_at)+' · '+time(data.information_updated_at);
    $('guard-checks').textContent=controlCurrent?'Saved guard checks: '+nf.format(controlCurrent.guard_rows)+' / '+nf.format(controlCurrent.guard_rows)+(controlCurrent.guards_pass?' passed':' · review stop'):'Saved guards: see completed stage records';
    $('native-recovery').textContent=controlCurrent?'Local native recovery point: '+nf.format(controlCurrent.native_step)+' steps':'Bound and completed control checkpoints preserved';
    $('controller-confirmed').textContent='Last update: '+day(data.information_updated_at)+' · '+time(data.information_updated_at);
    $('controller-deadline').textContent=controlCurrent?'Checkpoint interval: '+nf.format(safety?safety.checkpoint_interval_steps:1000)+' steps':'';
    $('guard-note').textContent=safety?'Guard checks every '+nf.format(safety.guard_interval_steps)+' steps · native checkpoints every '+nf.format(safety.checkpoint_interval_steps)+' steps.':'Progress and saved checkpoints are shown at the last update.';
    var estimate=data.time_estimate;
    function daysRange(range){
      if(!range.remaining_steps)return 'complete';
      var low=Math.floor(range.minimum_days*10)/10,high=Math.ceil(range.maximum_days*10)/10;
      return (low?low.toFixed(1):'<0.1')+'–'+high.toFixed(1)+' days';
    }
    if(estimate&&estimate.available){
      $('eta-controls').textContent=daysRange(estimate.controls);
      $('eta-program').textContent=daysRange(estimate.defined);
      $('eta-ceiling').textContent=daysRange(estimate.ceiling);
      $('rate-basis').textContent='Measured '+estimate.window_hours.toFixed(1)+'h: '+nf.format(Math.round(estimate.average_steps_per_day))+' steps/day · fast pace '+nf.format(Math.round(estimate.fast_steps_per_day))+'/day. Compute-only; later speeds, reviews and qualification extra.';
      $('rate-basis').title=estimate.basis+' Source window: '+estimate.from+' to '+estimate.to;
    }else{
      var paused=estimate&&estimate.reason==='no_recent_progress';
      $('eta-controls').textContent=paused?'paused':'measuring';$('eta-program').textContent=paused?'paused':'measuring';$('eta-ceiling').textContent='conditional';
      $('rate-basis').textContent=paused?'No saved progression in the measured day; a finite completion range needs progress.':'Daily ranges need at least one measured hour of saved progression.';
    }
    $('checked').textContent='Last updated '+age(data.information_updated_at);
    var feedStale=Date.now()-Date.parse(data.information_updated_at)>900000;
    $('feed-dot').className='dot '+(failed||feedStale||data.feed_mode!=='automatic'?'amber':'green');
    $('feed-state').textContent=failed?'Refresh failed · saved data':data.feed_mode!=='automatic'?'Saved snapshot':feedStale?'Latest verified observation '+age(data.information_updated_at):'Feed connected';
    $('loading').hidden=true;$('content').hidden=false;$('content').setAttribute('data-has-rate',String(Boolean(estimate&&estimate.available)));fittedLayout.update();
  }
  async function refresh(){
    if(busy)return;busy=true;
    try{var response=await fetch('/api/nucleosome-progress?at='+Date.now(),{cache:'no-store',credentials:'same-origin',signal:AbortSignal.timeout(12000)});if(response.status===401){window.location.assign('/');return}if(!response.ok)throw new Error('HTTP '+response.status);var next=await response.json();if(!next.jobs||next.jobs.length!==6||!next.information_updated_at)throw new Error('Invalid progress');data=next;lastRead=Date.now();failed=false;render()}
    catch(error){failed=true;if(data)render();else{$('loading').textContent='Progress unavailable. Retrying in 30s.';$('feed-state').textContent='Connection unavailable';$('feed-dot').className='dot amber'}}
    finally{busy=false}
  }
  document.addEventListener('visibilitychange',function(){if(!document.hidden)refresh()});
  window.addEventListener('online',refresh);
  setInterval(function(){if(!document.hidden)refresh()},30000);
  setInterval(function(){if(data&&!document.hidden)render()},15000);
  var loadedUiVersion=${JSON.stringify(DASHBOARD_BUILD_VERSION)};
  if(/^[a-f0-9]{24}$/.test(loadedUiVersion)){
    var updateAttempt=null,updateKey='spark-nucleosome-update-attempt';
    var updateMonitor=(${createDisplayUpdateMonitor.toString()})({
      currentVersion:loadedUiVersion,
      loadVersion:async function(){var response=await fetch('/api/display-version?at='+Date.now(),{cache:'no-store',credentials:'same-origin',signal:AbortSignal.timeout(12000)});return response.ok?(await response.json()).version:null},
      canReload:function(){return !document.hidden},
      prepareReload:async function(){var response=await fetch('/api/nucleosome-auth?at='+Date.now(),{cache:'no-store',credentials:'same-origin',signal:AbortSignal.timeout(12000)});return response.ok&&(await response.json()).authorized===true},
      readAttempt:function(){try{return JSON.parse(window.sessionStorage.getItem(updateKey))||updateAttempt}catch{return updateAttempt}},
      writeAttempt:function(attempt){updateAttempt=attempt;try{window.sessionStorage.setItem(updateKey,JSON.stringify(attempt))}catch{}},
      reload:function(version){var url=new URL(window.location.href);url.searchParams.set('_display_build',version);window.location.replace(url.toString())}
    });
    var checkUiVersion=function(){void updateMonitor.check()};
    setInterval(checkUiVersion,30000);
    document.addEventListener('visibilitychange',checkUiVersion);window.addEventListener('online',checkUiVersion);checkUiVersion();
  }
  refresh();
})();
</script>
</body>
</html>`;

