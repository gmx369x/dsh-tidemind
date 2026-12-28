// TideMind on screen: the notes as a living sphere, with folders, inbox, changes and settings. Note text is never treated as HTML.
window.__ModuleLoader__.load({ id: 'dsh-tidemind', factory(require) {
const React = require('react'), h = React.createElement, { useCallback, useEffect, useMemo, useRef, useState } = React;
const PAGE = 'dsh-tidemind', MD = /\.md$/i;
const DARK = { Me: '#f3f6fb', Preferences: '#7cc7ff', Ideas: '#e6ee7c', Projects: '#5fe0b0', Decisions: '#ffd166', Documents: '#b79cff', Lessons: '#ff8fa3', Skills: '#4ff0e0', Tools: '#8fa8ff', Conversations: '#ffb273' };
const LIGHT = { Me: '#33415c', Preferences: '#0b74c4', Ideas: '#7a7d00', Projects: '#0b8a5f', Decisions: '#a06a00', Documents: '#7048d8', Lessons: '#cc3352', Skills: '#008577', Tools: '#4259d0', Conversations: '#b85a10' };
const MORE = [['#9bd8d0', '#1d7f76'], ['#d9b98a', '#8a6226'], ['#d79be0', '#9a3fa8'], ['#a9b7c6', '#52616f']];
const colour = (top, light, tops = []) => (light ? LIGHT : DARK)[top] ?? MORE[Math.max(0, tops.filter(t => !DARK[t]).indexOf(top)) % MORE.length][light ? 1 : 0];
const WHO = { DeepSeek: { dark: [124, 199, 255], light: [11, 116, 196] }, Claude: { dark: [255, 178, 115], light: [190, 92, 20] } };
const CSS = `
.tidemind{--ink:#e9f1fb;--soft:#a9b9ce;--line:rgba(160,195,240,.17);--plate:rgba(13,20,33,.84);--pop:#0f1828;--sea:#7cc7ff;--claude:#ffb273;--on:rgba(124,199,255,.17);--over:rgba(160,195,240,.1);--bad:#ff9aa8;--go1:#a6e8ff;--go2:#58b0f8;--go3:#8492ff;--goink:#04121f;--lit:#7de8ff;--lit2:#9d8cff;--glass1:rgba(46,78,128,.5);--glass2:rgba(10,17,32,.8);--glass3:rgba(6,11,23,.88);--shine:rgba(214,238,255,.24);--key1:rgba(170,212,255,.17);--key2:rgba(120,165,240,.05);--drop:rgba(0,6,24,.75);--sky:radial-gradient(85% 80% at 50% 48%,#062338 0,#04111f 50%,#02060d 100%);position:relative;height:100%;min-height:0;overflow:hidden;background:var(--sky);color:var(--ink);font-size:14px;line-height:1.5}
.tidemind[data-light]{--ink:#16243a;--soft:#4d5f78;--line:rgba(30,60,110,.18);--plate:rgba(255,255,255,.88);--pop:#fff;--sea:#0b74c4;--claude:#b85a10;--on:rgba(11,116,196,.13);--over:rgba(30,60,110,.07);--bad:#b3203c;--go1:#1877bd;--go2:#0a5fa6;--go3:#4b4fcf;--goink:#fff;--lit:#12a5dc;--lit2:#7a68ea;--glass1:rgba(255,255,255,.96);--glass2:rgba(250,253,255,.86);--glass3:rgba(238,247,252,.88);--shine:#fff;--key1:#fff;--key2:rgba(222,236,247,.75);--drop:rgba(30,70,120,.28);--sky:radial-gradient(85% 80% at 50% 48%,#f8fdff 0,#e0f0f6 58%,#c9e0ea 100%)}
.tidemind *{box-sizing:border-box}
.tidemind :is(button,input,textarea,select){font:inherit;color:inherit}
.tidemind button{cursor:pointer;background:none;border:0;border-radius:10px;transition:background-color .16s,border-color .16s,box-shadow .2s,color .16s,transform .12s}
.tidemind button:disabled{opacity:.55;cursor:default}
.tidemind :focus-visible{outline:2px solid var(--sea);outline-offset:2px}
.tidemind :is(h1,h2,h3,h4,p,ul){margin:0;padding:0}
.tidemind canvas{position:absolute;inset:0;width:100%;height:100%;touch-action:none;cursor:grab}
.tidemind canvas[data-water]{pointer-events:none}
.tidemind canvas[data-drag]{cursor:grabbing}
.tm-plate{--mx:-999px;--my:-999px;position:absolute;border:1px solid transparent;border-radius:20px;backdrop-filter:blur(20px) saturate(1.35);background:linear-gradient(172deg,var(--glass1),var(--glass2) 30%,var(--glass3)) padding-box,radial-gradient(260px circle at var(--mx) var(--my),var(--lit),color-mix(in srgb,var(--lit2) 60%,transparent) 42%,transparent 72%) border-box,var(--edge,linear-gradient(var(--line),var(--line))) border-box;box-shadow:inset 0 1px 0 var(--shine),0 26px 60px -28px var(--drop)}
.tm-tree{--edge:linear-gradient(265deg,var(--lit),color-mix(in srgb,var(--lit2) 45%,transparent) 16%,var(--line) 46%)}
.tm-side{--edge:linear-gradient(95deg,var(--lit),color-mix(in srgb,var(--lit2) 45%,transparent) 13%,var(--line) 40%)}
.tm-foot{--edge:linear-gradient(90deg,var(--line),color-mix(in srgb,var(--lit) 85%,transparent) 50%,var(--line))}
.tm-top{position:absolute;left:16px;right:16px;top:14px;display:flex;gap:14px;align-items:center;z-index:3}
.tm-top h1{font-size:19px;font-weight:650;letter-spacing:-.01em;flex:none}
.tm-find{flex:1;max-width:440px;margin:0 auto;position:relative;min-width:0}
.tidemind :is(input[type=text],input[type=search],textarea,select){width:100%;min-width:0;padding:7px 11px;border-radius:11px;border:1px solid var(--line);background-color:var(--plate);box-shadow:inset 0 2px 6px -3px var(--drop);transition:border-color .16s,box-shadow .2s}
.tidemind :is(input[type=text],input[type=search],textarea,select):focus{outline:0;border-color:var(--lit);box-shadow:0 0 0 3px color-mix(in srgb,var(--lit) 26%,transparent),0 0 24px -6px var(--lit)}
.tidemind select{appearance:none;padding-right:34px;background-image:linear-gradient(45deg,transparent 50%,var(--soft) 50%),linear-gradient(135deg,var(--soft) 50%,transparent 50%);background-position:calc(100% - 16px) 55%,calc(100% - 11px) 55%;background-size:5px 5px;background-repeat:no-repeat;text-overflow:ellipsis;cursor:pointer}
.tidemind option{background:var(--pop);color:var(--ink)}
.tm-find input{height:42px;border-radius:14px;padding:0 15px;backdrop-filter:blur(20px)}
.tm-hits{position:absolute;top:49px;left:0;right:0;max-height:60vh;overflow:auto;background:var(--pop);border:1px solid var(--line);border-radius:12px;padding:6px;box-shadow:0 18px 44px -14px rgba(0,0,0,.5)}
.tm-hits button{display:block;width:100%;text-align:left;padding:7px 10px}
.tm-hits small,.tm-soft{color:var(--soft);font-size:12.5px}
.tm-hits small{display:block}
.tidemind button:hover:not(:disabled):not(.tm-go):not(.tm-btn){background-color:var(--over)}
.tm-tabs{display:flex;gap:2px;flex:none;padding:4px;border-radius:15px;border:1px solid var(--line);background:linear-gradient(172deg,var(--glass1),var(--glass3));backdrop-filter:blur(20px) saturate(1.35);box-shadow:inset 0 1px 0 var(--shine),0 18px 40px -24px var(--drop)}
.tidemind .tm-tabs button{height:32px;padding:0 12px;border-radius:11px;white-space:nowrap;color:var(--soft);position:relative}
.tidemind .tm-tabs button:hover{color:var(--ink)}
.tidemind .tm-btn{height:34px;padding:0 13px;border:1px solid var(--line);border-radius:11px;font-size:13px;white-space:nowrap;background:linear-gradient(180deg,var(--key1),var(--key2));box-shadow:inset 0 1px 0 var(--shine),0 6px 14px -10px var(--drop)}
.tidemind .tm-btn:hover:not(:disabled){border-color:color-mix(in srgb,var(--lit) 75%,transparent);box-shadow:inset 0 1px 0 var(--shine),inset 0 -10px 16px -12px var(--lit),0 0 20px -6px var(--lit)}
.tidemind .tm-btn:active:not(:disabled),.tidemind .tm-go:active:not(:disabled){transform:translateY(1px) scale(.98)}
.tidemind .tm-btn[aria-pressed=true]{background:var(--on);border-color:var(--lit)}
.tidemind .tm-tabs button[aria-pressed=true]{color:var(--ink);background:linear-gradient(180deg,color-mix(in srgb,var(--lit) 14%,transparent),color-mix(in srgb,var(--lit) 30%,transparent));box-shadow:inset 0 1px 0 var(--shine),inset 0 -2px 0 -.5px var(--lit),0 8px 22px -10px var(--lit)}
.tm-tabs b{display:inline-block;min-width:18px;margin-left:6px;padding:0 5px;border-radius:9px;background:var(--claude);color:#1a0d02;font-size:12px;line-height:18px;text-align:center;font-weight:650}
.tidemind[data-light] .tm-tabs b{color:#fff}
.tidemind .tm-go{height:38px;padding:0 18px;border-radius:12px;background:linear-gradient(100deg,var(--go1),var(--go2) 34%,var(--go3) 58%,var(--go2) 80%,var(--go1)) 0 0/260% 100%;color:var(--goink);font-weight:650;white-space:nowrap;box-shadow:inset 0 1px 0 rgba(255,255,255,.62),inset 0 -9px 14px -10px rgba(40,30,150,.55),0 10px 26px -12px var(--go2);transition:background-position .55s cubic-bezier(.2,.8,.2,1),box-shadow .25s,transform .12s}
.tidemind .tm-go:hover:not(:disabled){background-position:62% 0;box-shadow:inset 0 1px 0 rgba(255,255,255,.75),inset 0 -9px 14px -10px rgba(40,30,150,.5),0 0 0 1px color-mix(in srgb,var(--lit) 55%,transparent),0 12px 34px -8px var(--go2)}
.tm-dot{display:inline-block;width:9px;height:9px;border-radius:50%;flex:none;box-shadow:inset 0 1px 1px rgba(255,255,255,.65),0 0 10px -1px var(--k,transparent)}
.tm-tree{left:16px;top:66px;bottom:92px;width:218px;padding:12px 8px;overflow:auto}
.tm-tree button{display:flex;width:100%;gap:10px;align-items:center;padding:7px 10px;text-align:left}
.tidemind .tm-tree div>button{margin-bottom:2px;background:linear-gradient(90deg,transparent,var(--k)) 29px calc(100% - 3px)/calc(var(--w,0%)*.78) 2px no-repeat;transition:background-size .5s cubic-bezier(.2,.8,.2,1),background-color .16s,box-shadow .2s}
.tidemind .tm-tree div>button[aria-pressed=true]{box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--k) 60%,transparent),0 0 22px -8px var(--k),inset 0 -18px 22px -20px var(--k)}
.tm-tree button[aria-pressed=true]{background-color:var(--on)}
.tidemind .tm-tree li button[aria-current=true]{background:var(--on);color:var(--ink);box-shadow:inset 2px 0 0 var(--lit)}
.tm-tree ul{list-style:none;margin:0 0 6px;padding-left:18px}
.tm-tree li button{padding:3px 8px;color:var(--soft);font-size:13px}
.tm-sub{display:block;padding:6px 8px 2px;font-size:12.5px;font-weight:600;color:var(--ink);overflow-wrap:anywhere}
.tm-tree span{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.tidemind .tm-tree li button span:first-child{display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;white-space:normal;overflow-wrap:anywhere;line-height:1.3}
.tidemind .tm-tree li button .tm-n{flex:none}
.tm-n{margin-left:auto;flex:none;white-space:nowrap;color:var(--soft);font-variant-numeric:tabular-nums}
.tm-side{right:16px;top:66px;bottom:92px;width:318px;padding:16px;overflow:auto;display:flex;flex-direction:column;gap:12px}
.tm-side h2{font-size:22px;line-height:1.2;font-weight:650;letter-spacing:-.01em;overflow-wrap:anywhere;text-wrap:balance;margin-bottom:3px}
.tm-side h3{font-size:14px;font-weight:650;color:var(--ink);padding-top:14px;background:linear-gradient(90deg,color-mix(in srgb,var(--lit) 55%,transparent),var(--line) 40%,transparent) 0 0/100% 1px no-repeat}
.tidemind:not([data-calm]) .tm-side>*{animation:tm-in .3s cubic-bezier(.2,.8,.2,1) both}
@keyframes tm-in{from{opacity:0;transform:translateY(7px)}}
.tidemind[data-calm] *{transition:none!important}
.tm-plate{scrollbar-width:thin;scrollbar-color:color-mix(in srgb,var(--soft) 45%,transparent) transparent}
.tm-side summary{cursor:pointer;list-style:none;display:flex;gap:9px;align-items:center;border-radius:8px}
.tm-side summary::before{content:"";width:6px;height:6px;margin:0 2px;border:solid var(--lit);border-width:0 1.8px 1.8px 0;transform:rotate(-45deg);transition:transform .2s}
.tm-side details[open]>summary::before{transform:rotate(45deg)}
.tidemind .tm-side .tm-text h3{padding:0;background:none}
.tm-side>*{flex:none}
.tm-row{display:flex;gap:7px;flex-wrap:wrap;align-items:center}
.tm-links{display:grid;gap:1px}
.tm-links button{display:flex;gap:9px;align-items:center;text-align:left;padding:6px 8px;margin-left:-8px;min-width:0}
.tm-links button span:nth-child(2){min-width:0;overflow-wrap:anywhere}
.tm-links .tm-soft{margin-left:auto;white-space:nowrap}
.tidemind .tm-links .tm-part{margin-left:18px;color:var(--soft);font-size:13px;padding:3px 8px}
.tm-links .tm-part span{min-width:0;overflow-wrap:anywhere}
.tm-words{display:flex;flex-wrap:wrap;gap:6px}
.tm-hits>.tm-words{padding:7px 10px}
.tidemind .tm-words button{width:auto;display:inline-block;padding:3px 10px;border-radius:99px;font-size:13px;line-height:1.4;color:var(--ink);border:1px solid color-mix(in srgb,var(--lit) 45%,transparent);background:color-mix(in srgb,var(--lit) 9%,transparent);overflow-wrap:anywhere;text-align:left}
.tidemind .tm-words button:hover{background:color-mix(in srgb,var(--lit) 24%,transparent)}
.tm-text{display:grid;gap:8px;overflow-wrap:anywhere;min-width:0}
.tm-text :is(h2,h3,h4){font-size:14.5px;font-weight:650;color:var(--ink)}
.tm-text ul{padding-left:18px;display:grid;gap:3px}
.tm-text li[data-n]{list-style:none;position:relative}
.tm-text li[data-n]::before{content:attr(data-n);position:absolute;right:calc(100% + 5px);color:var(--soft);white-space:nowrap}
.tm-page{display:flex;align-items:center;gap:9px;margin-top:6px;color:var(--soft);font-size:12px;font-variant-numeric:tabular-nums}
.tm-page::after{content:"";flex:1;height:1px;background:var(--line)}
.tm-drop{border:1.5px dashed var(--line);border-radius:14px;padding:22px 14px;display:grid;gap:10px;justify-items:center;text-align:center}
.tm-over{position:absolute;inset:10px;z-index:9;display:grid;place-content:center;gap:4px;text-align:center;border:2px dashed var(--sea);border-radius:18px;background:var(--plate);backdrop-filter:blur(10px);pointer-events:none}
.tm-over b{font-size:21px;letter-spacing:-.01em}
.tm-job{border-top:1px solid var(--line);padding-top:11px;display:grid;gap:7px;min-width:0}
.tm-job b{overflow-wrap:anywhere}
.tm-bar{height:4px;border-radius:2px;background:var(--over);overflow:hidden}
.tm-bar i{display:block;height:100%;background:var(--sea);transition:width .3s}
.tm-bad{color:var(--bad);font-size:13px}
.tm-text pre{margin:0;padding:8px 10px;border-radius:8px;background:var(--over);white-space:pre-wrap;font:12px/1.5 var(--ds-font-family-code,ui-monospace,Consolas,monospace)}
.tm-text code{font-family:var(--ds-font-family-code,ui-monospace,Consolas,monospace);font-size:.92em}
.tm-text table{border-collapse:collapse;font-size:13px;width:100%}
.tm-text td,.tm-text th{border:1px solid var(--line);padding:4px 7px;text-align:left;vertical-align:top;overflow-wrap:normal}
.tidemind .tm-side[data-wide]{width:min(760px,calc(100% - 32px));background:var(--pop);z-index:4}
.tidemind[data-size=narrow] .tm-tabs{flex:1 1 100%;flex-wrap:wrap}
.tidemind[data-size=narrow] .tm-side[data-wide]{width:auto}
.tm-text a{color:var(--sea)}
.tm-hits h3{font-size:12.5px;font-weight:600;color:var(--soft);padding:9px 10px 3px}
.tm-talks{display:grid;gap:2px;margin:0 -8px}
.tidemind .tm-talks button{display:grid;gap:2px;padding:8px;text-align:left;min-width:0}
.tm-talks b,.tm-said{overflow-wrap:anywhere}
.tm-talks b{font-weight:600}
.tm-said{font-size:13px;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden}
.tm-turn{display:grid;gap:9px;min-width:0;padding-top:12px;border-top:1px solid var(--line);scroll-margin-top:10px}
.tm-turn[data-hit]{border-top-color:var(--sea)}
.tm-asked{justify-self:end;max-width:92%;padding:8px 12px;border-radius:12px 12px 3px 12px;background:var(--on);white-space:pre-wrap;overflow-wrap:anywhere;max-height:260px;overflow:auto}
.tm-gauge{display:flex;gap:14px;align-items:center}
.tm-gauge text{fill:var(--ink);font-size:17px;font-weight:650;font-variant-numeric:tabular-nums}
.tm-kinds{display:flex;flex-wrap:wrap;gap:6px}
.tidemind .tm-kinds button{display:flex;gap:7px;align-items:center;padding:4px 10px;border:1px solid var(--line);border-radius:9px;font-size:13px}
.tidemind .tm-kinds button[aria-pressed=true]{background-color:var(--on);border-color:var(--lit)}
.tm-kinds b{font-variant-numeric:tabular-nums}
.tm-find-card{border-left:3px solid var(--k)}
.tm-find-card>b{font-weight:600;overflow-wrap:anywhere}
.tm-side-of{display:grid;gap:5px;padding:8px 10px;border-radius:9px;background:var(--over);overflow-wrap:anywhere}
.tidemind .tm-link{padding:0;border-radius:3px;color:var(--sea);text-decoration:underline;text-underline-offset:3px;text-decoration-thickness:1px;display:inline;text-align:left}
.tm-private b{flex:1 1 120px;min-width:0;font-weight:600;overflow-wrap:anywhere}
.tm-private .tm-seg button{padding:3px 11px}
.tm-private[data-kept]{border-color:var(--claude)}
.tidemind .tm-warn{padding:9px 11px;border-radius:10px;border:1px solid var(--claude);font-size:13px;display:grid;gap:6px;min-width:0}
.tm-picks{display:grid;gap:4px;max-height:260px;overflow:auto}
.tm-picks>div{display:flex;gap:10px;justify-content:space-between;align-items:baseline}
.tm-picks span{overflow-wrap:anywhere}
.tm-side textarea{min-height:170px;resize:vertical;line-height:1.5}
.tm-card{border:1px solid var(--line);border-radius:15px;padding:13px 14px;display:grid;gap:9px;min-width:0;background:linear-gradient(170deg,var(--key2),transparent 60%);box-shadow:inset 0 1px 0 color-mix(in srgb,var(--shine) 45%,transparent);transition:border-color .2s}
.tm-card:is(:hover,:focus-within){border-color:color-mix(in srgb,var(--lit) 42%,transparent)}
.tm-was{padding:7px 10px;border-left:2px solid var(--line);color:var(--soft);font-size:13px;white-space:pre-wrap;overflow-wrap:anywhere;max-height:130px;overflow:auto}
.tm-life{display:grid;grid-template-columns:repeat(4,1fr);font-size:11.5px;color:var(--soft);text-align:center;position:relative}
.tm-life span{position:relative;padding-top:17px}
.tm-life span::before{content:"";position:absolute;top:3px;left:50%;width:9px;height:9px;margin-left:-5px;border-radius:50%;border:1.5px solid var(--line);background:var(--pop);z-index:1;box-sizing:border-box}
.tm-life span+span::after{content:"";position:absolute;top:7px;right:calc(50% + 7px);width:calc(100% - 14px);height:1.5px;background:var(--line)}
.tm-life span[data-on]{color:var(--ink)}
.tm-life span[data-on]::before{background:var(--k);border-color:var(--k);box-shadow:0 0 9px var(--k)}
.tm-life span[data-on]+span[data-on]::after{background:var(--k)}
.tm-life span[data-back]::before{background:var(--bad);border-color:var(--bad);box-shadow:0 0 9px var(--bad)}
.tm-skill[data-dim]{opacity:.62}
.tm-back{border-left:3px solid var(--bad);padding:2px 0 2px 10px}
.tm-gain{display:grid;grid-template-columns:auto 1fr auto;gap:4px 9px;align-items:center;font-size:12.5px}
.tm-gain i{height:7px;border-radius:4px;background:var(--k);min-width:5px}
.tm-here{display:grid;grid-template-columns:1fr 1fr;gap:8px}
.tm-here label{display:grid;gap:3px;font-size:12.5px;color:var(--soft)}
.tm-here input,.tm-here select{width:100%;box-sizing:border-box}
.tm-seg{display:flex;gap:2px;padding:3px;border:1px solid var(--line);border-radius:12px;box-shadow:inset 0 2px 6px -3px var(--drop)}
.tidemind .tm-seg button{flex:1;padding:4px 6px;border-radius:9px;font-size:13px;color:var(--soft)}
.tidemind .tm-seg button[aria-pressed=true]{color:var(--ink);font-weight:600;background:linear-gradient(180deg,color-mix(in srgb,var(--lit) 14%,transparent),color-mix(in srgb,var(--lit) 30%,transparent));box-shadow:inset 0 1px 0 var(--shine)}
.tm-check{display:flex;gap:9px;align-items:flex-start;cursor:pointer}
.tidemind .tm-check input{appearance:none;flex:none;width:18px;height:18px;margin:2px 0 0;border-radius:6px;border:1.5px solid color-mix(in srgb,var(--soft) 75%,transparent);cursor:pointer;display:grid;place-items:center;transition:background-color .16s,border-color .16s,box-shadow .2s}
.tidemind .tm-check input::before{content:"";width:9px;height:5px;margin-top:-2px;border:solid var(--goink);border-width:0 0 2px 2px;transform:rotate(-45deg) scale(0);transition:transform .16s}
.tidemind .tm-check input:checked{background-color:var(--go2);border-color:var(--go2);box-shadow:0 0 14px -3px var(--lit)}
.tidemind .tm-check input:checked::before{transform:rotate(-45deg) scale(1)}
.tidemind .tm-check input:disabled{opacity:.45;cursor:default}
.tidemind .tm-switch input{width:38px;height:22px;margin-top:0;border-radius:11px;place-items:center start;padding:0 2px;background-color:color-mix(in srgb,var(--soft) 16%,transparent)}
.tidemind .tm-switch input::before,.tidemind .tm-switch input:checked::before{width:15px;height:15px;margin:0;border:0;border-radius:50%;background:var(--soft);transform:none;box-shadow:0 2px 5px -1px var(--drop);transition:transform .22s cubic-bezier(.2,.8,.2,1),background-color .16s}
.tidemind .tm-switch input:checked::before{transform:translateX(16px);background:var(--goink)}
.tm-share{display:grid;grid-template-columns:1fr 142px;gap:5px 8px;align-items:center}
.tm-share select{padding:4px 7px;font-size:13px}
.tm-code{padding:9px 11px;border-radius:9px;background:var(--over);font:12px/1.5 var(--ds-font-family-code,ui-monospace,Consolas,monospace);overflow-wrap:anywhere;user-select:all}
.tm-foot{left:16px;right:16px;bottom:14px;height:64px;padding:8px 16px;display:flex;gap:20px;align-items:center}
.tm-foot label{flex:1;display:grid;gap:1px;font-size:13px;color:var(--soft);min-width:130px}
.tm-foot output{color:var(--ink);font-variant-numeric:tabular-nums}
.tidemind .tm-foot input{appearance:none;width:100%;height:18px;margin:0;background:linear-gradient(90deg,var(--lit2),var(--lit)) 0 50%/var(--at,100%) 4px no-repeat,linear-gradient(var(--line),var(--line)) 0 50%/100% 4px no-repeat;border-radius:9px;cursor:pointer}
.tidemind .tm-foot input::-webkit-slider-thumb{appearance:none;width:18px;height:18px;border-radius:50%;background:radial-gradient(circle at 38% 30%,#fff,var(--lit) 62%);box-shadow:0 0 16px -1px var(--lit),0 2px 6px -1px var(--drop)}
.tm-used{display:flex;gap:9px;align-items:center;font-size:13px;min-width:0}
.tm-used>span:nth-child(2){min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.tm-say{position:absolute;left:50%;bottom:90px;transform:translateX(-50%);z-index:5;display:flex;gap:10px;align-items:center;max-width:min(480px,90%);padding:9px 14px;border-radius:15px;background:var(--pop);border:1px solid color-mix(in srgb,var(--lit) 55%,transparent);box-shadow:0 0 34px -12px var(--lit),0 18px 44px -14px var(--drop);font-size:13.5px}
.tm-say[data-bad]{border-color:var(--bad)}
.tm-tip{position:absolute;pointer-events:none;background:var(--pop);border:1px solid var(--line);border-radius:8px;padding:4px 9px;font-size:13px;z-index:4;white-space:nowrap;display:none}
.tm-start{position:absolute;inset:0;display:grid;place-items:center;padding:20px;overflow:auto}
.tm-start>form{width:min(470px,100%);padding:28px;border-radius:22px;background:linear-gradient(172deg,var(--glass1),var(--glass2) 30%,var(--glass3)) padding-box,linear-gradient(140deg,var(--lit),var(--line) 40%,var(--lit2)) border-box;border:1px solid transparent;backdrop-filter:blur(14px);display:grid;gap:14px}
.tm-start h1{font-size:23px;line-height:1.25;letter-spacing:-.015em;text-wrap:balance}
.tm-pick{display:none}
.tidemind[data-size=mid] .tm-tree{width:176px}
.tidemind[data-size=mid] .tm-tabs button{padding:0 9px}
.tidemind[data-size=mid] .tm-side{width:270px}
.tidemind[data-size=mid] .tm-top h1,.tidemind[data-size=mid] .tm-tabs .tm-opt{display:none}
.tidemind[data-size=narrow]{overflow:auto;display:flex;flex-direction:column;gap:10px;padding:12px}
.tidemind[data-size=narrow] :is(.tm-top,.tm-side,.tm-foot,.tm-stage){position:relative;inset:auto;width:auto;flex:none}
.tidemind[data-size=narrow] .tm-top{flex-wrap:wrap;gap:8px}
.tidemind[data-size=narrow] .tm-top h1{flex:1}
.tidemind[data-size=narrow] .tm-find{order:3;flex-basis:100%;max-width:none}
.tidemind[data-size=narrow] .tm-tree{display:none}
.tidemind[data-size=narrow] .tm-pick{display:block}
.tidemind[data-size=narrow] .tm-stage{height:min(350px,92vw);border-radius:14px;overflow:hidden}
.tidemind[data-size=narrow] .tm-foot{height:auto;flex-wrap:wrap;gap:8px 16px}
.tidemind[data-size=narrow] .tm-foot label{flex-basis:100%}
.tidemind[data-size=narrow] .tm-say{position:sticky;left:auto;bottom:8px;transform:none;max-width:none}
.tm-stage{position:absolute;inset:0}
.tm-edit{position:relative;display:grid;gap:6px;min-width:0}
.tm-offer{display:grid;gap:1px;padding:5px;border:1px solid color-mix(in srgb,var(--lit) 55%,transparent);border-radius:12px;background:var(--pop);box-shadow:0 0 26px -12px var(--lit);max-height:236px;overflow:auto}
.tidemind .tm-offer button{display:flex;gap:9px;align-items:center;width:100%;padding:5px 8px;text-align:left;min-width:0}
.tidemind .tm-offer button[aria-selected=true]{background-color:var(--on);box-shadow:inset 2px 0 0 var(--lit)}
.tm-offer span:nth-of-type(1){min-width:0;overflow-wrap:anywhere}
.tm-offer .tm-soft{margin-left:auto;text-align:right;overflow-wrap:anywhere;max-width:45%}
.tm-sugs{display:grid;gap:9px}
.tm-sug{display:grid;grid-template-columns:1fr auto;gap:3px 10px;align-items:center;min-width:0}
.tm-sug>div:first-child{min-width:0;overflow-wrap:anywhere}
.tm-sug .tm-soft{display:block;overflow-wrap:anywhere}
.tm-sug mark{background:color-mix(in srgb,var(--lit) 28%,transparent);color:var(--ink);border-radius:3px;padding:0 2px}
.tidemind .tm-sug .tm-x{width:30px;height:30px;padding:0;color:var(--soft);font-size:17px;line-height:1}
.tm-tags{display:grid;gap:1px;margin:0 -8px}
.tm-side .tm-sub{padding-left:0}
.tidemind .tm-tags button{display:flex;gap:10px;align-items:center;width:100%;padding:5px 8px;text-align:left;min-width:0;background:linear-gradient(90deg,transparent,var(--lit)) 8px calc(100% - 1px)/calc(var(--w,0%)*.86) 1.5px no-repeat}
.tm-tags span:first-child{min-width:0;overflow-wrap:anywhere}
`;

// ---------- the sphere ----------
const norm = v => { const l = Math.hypot(...v) || 1; return v.map(x => x / l); };
const seeded = text => { let s = 2166136261; for (let i = 0; i < text.length; i++) s = Math.imul(s ^ text.charCodeAt(i), 16777619); s = (s >>> 0) % 2147483646 + 1; return () => (s = s * 16807 % 2147483647) / 2147483647; };
// Storm tide: a whirlpool under a storm. Two strands of lightning turn around each other and join the sky and the sea.
// Lengths are in units of R, counted from the middle of the notes. The clouds light up (f) where a spark starts.
const WATER = `precision highp float;
uniform vec2 c,f; uniform float R,t,o,L,spin,tilt; uniform vec3 m;
float h(vec2 p){p=fract(p*vec2(.1031,.1130));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x*91.7);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float v=0.,a=.5;for(int i=0;i<5;i++){v+=a*n(p);p=mat2(1.6,1.2,-1.2,1.6)*p+3.1;a*=.5;}return v;}
float jag(float x,float y){float v=0.,a=.6;for(int i=0;i<5;i++){float k=floor(x),e=fract(x);v+=a*(mix(n(vec2(k,y)),n(vec2(k+1.,y)),e)-.5)*2.;x=x*2.03+7.;y=y*1.4+5.;a*=.56;}return v;}
mat2 rot(float a){float s=sin(a),k=cos(a);return mat2(k,s,-s,k);}
void light(inout vec3 k,vec3 night,vec3 day,float air,float core){if(L>.5)k=mix(k,day,clamp(air*.42+core*.85,0.,.92));else k+=night*air+vec3(.93,.98,1.)*core;}
void main(){
vec2 p=(gl_FragCoord.xy-c)/R;bool day=L>.5;vec3 k=day?mix(vec3(.972,.988,1.),vec3(.80,.905,.945),smoothstep(1.2,-1.3,p.y)):mix(vec3(.010,.020,.040),vec3(.012,.055,.085),smoothstep(1.2,-1.,p.y));
vec2 qc=vec2(p.x,(1.20-p.y)/.30);float rc=length(qc);
if(rc<3.7){float wc=2.1*log(rc+.2)-spin*.45;vec2 uc=rot(wc)*qc;float cl=fbm(uc*1.7+9.),cd=fbm(uc*4.6+cl*2.),ca=smoothstep(3.6,1.5,rc)*smoothstep(-.2,.55,cl*.9+cd*.5),body=smoothstep(.25,.85,cl*.55+cd*.55),near=smoothstep(.2,2.4,rc),fl=f.y*exp(-pow((p.x-f.x)*1.5,2.)-pow((p.y-1.15)*2.2,2.))*(.35+cd);
vec3 cc=day?mix(vec3(.90,.935,.972),vec3(.60,.69,.82),body)*mix(.95,1.03,near):mix(vec3(.016,.026,.052),vec3(.13,.19,.30),body)*mix(1.35,.75,near)+mix(vec3(.20,.62,.90),m,.35)*exp(-rc*rc*2.6)*(.62+.25*o);
k=mix(k,cc,ca*(day?.82:1.));if(day)k=mix(k,vec3(.70,.64,1.),min(fl*1.1,.8)*ca);else k+=vec3(.42,.48,1.)*fl*ca*1.05;}
vec2 q=vec2(p.x,(p.y+.70)/tilt);float r0=length(q);
if(r0<2.75){q.y-=.55*.34/(r0+.32);float r=length(q),a=atan(q.y,q.x),w=2.9*log(r+.12)-spin,edge=smoothstep(2.25,1.15,r),eye=smoothstep(.18,.60,r);vec2 u=rot(w)*q;float e=.03,g0=fbm(u*2.6+4.),g=fbm(u*6.+g0*1.6),arm=.5+.5*cos(2.*(a+w)+g0*2.2),fx=fbm((u+vec2(e,0.))*2.6+4.)-g0,fy=fbm((u+vec2(0.,e))*2.6+4.)-g0,foam=smoothstep(.50,.78,g*(.62+.62*arm)),lip=exp(-pow((r-.60)*7.,2.));
vec3 N=normalize(vec3(-vec2(fx,fy)*16.,1.));float sp=pow(max(dot(N,normalize(vec3(-.35,.75,.55))),0.),26.);vec3 wa;
if(day){wa=mix(vec3(.56,.82,.90),vec3(.16,.62,.79),clamp(arm*.75+g0*.35,0.,1.));wa=mix(wa,vec3(.97,1.,1.),clamp(foam*.85+sp*.6,0.,1.));wa=mix(vec3(.06,.36,.52),wa,mix(.12,1.,eye));wa=mix(wa,vec3(.80,.96,1.),lip*.35);}
else{wa=mix(vec3(.004,.045,.10),vec3(.02,.40,.60),arm*.75+g0*.35)+vec3(.62,.93,1.)*(foam*.62+sp*.55);wa*=mix(.05,1.,eye);wa+=mix(vec3(.02,.40,.60),m*.6,.25)*lip*(.67+.3*o);wa*=1.+f.y*.3;}
k=mix(k,wa,edge*(day?.90:.96));
for(int i=0;i<2;i++){float z=float(i),y=jag(r*5.+z*9.,t*1.3+z*31.)*.34,d=abs(sin(.5*(a+w+z*3.14159-y+.4)))*r,on=smoothstep(.42,.74,n(vec2(r*2.2-t*1.1,z*7.+t*.35)))*smoothstep(2.2,1.3,r)*smoothstep(.2,.6,r)*edge;light(k,vec3(.35,.62,1.),vec3(.36,.24,.88),on*.022/(d+.03),on*min(.0052/(d+.002),1.3));}}
if(abs(p.x)<.9){float in0=smoothstep(-.78,-.60,p.y)*smoothstep(1.30,1.10,p.y),y=(p.y-.25)/.95,mid=mix(.50,1.,smoothstep(.10,.75,abs(y)))+.25*o,wd=.050+.15*y*y,x=p.x-.035*sin(p.y*3.-t*.8);light(k,mix(vec3(.10,.50,.75),m*.7,.35),vec3(.62,.80,.98),exp(-abs(x)/(wd*1.5))*in0*.30*mid,0.);
for(int i=0;i<2;i++){float z=float(i),ph=p.y*8.5-t*2.3+z*3.14159,lx=wd*sin(ph)+jag(p.y*5.+z*20.,t*1.5+z*9.)*.035,d=abs(x-lx),fr=in0*mid*(.55+.45*cos(ph));light(k,mix(mix(vec3(.25,.75,1.),vec3(.62,.42,1.),z),m,.22),mix(vec3(.04,.46,.80),vec3(.42,.26,.90),z),fr*.0075/(d+.008),fr*min(.0030/(d+.0012),1.2));}}
if(!day)k*=1.-.35*smoothstep(1.2,2.8,length(p*vec2(.8,1.)));gl_FragColor=vec4(k,1.);}`;
function makeWater(before) {
  const el = document.createElement('canvas'); el.dataset.water = ''; el.setAttribute('aria-hidden', 'true');
  let gl, at = {}, W = 0, H = 0, scale = .85, ok = false, last = 0, slow = 0, count = 0;
  const start = () => {
    ok = false; gl = el.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, powerPreference: 'low-power' }); if (!gl) return;
    const part = (kind, text) => { const x = gl.createShader(kind); gl.shaderSource(x, text); gl.compileShader(x); return x; }, prog = gl.createProgram();
    gl.attachShader(prog, part(gl.VERTEX_SHADER, 'attribute vec2 v;void main(){gl_Position=vec4(v,0.,1.);}')); gl.attachShader(prog, part(gl.FRAGMENT_SHADER, WATER)); gl.linkProgram(prog); if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return;
    gl.useProgram(prog); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); const v = gl.getAttribLocation(prog, 'v'); gl.enableVertexAttribArray(v); gl.vertexAttribPointer(v, 2, gl.FLOAT, false, 0, 0);
    for (const n of ['c', 'R', 't', 'o', 'L', 'm', 'f', 'spin', 'tilt']) at[n] = gl.getUniformLocation(prog, n); ok = true;
  };
  const lost = e => { e.preventDefault(); ok = false; el.style.visibility = 'hidden'; }, back = () => { el.style.visibility = ''; start(); size(W, H); };
  const size = (w, h) => { W = w; H = h; el.width = Math.max(1, Math.round(w * scale)); el.height = Math.max(1, Math.round(h * scale)); };
  el.addEventListener('webglcontextlost', lost); el.addEventListener('webglcontextrestored', back); try { start(); } catch { ok = false; } before.before(el);
  return {
    size, get ok() { return ok; }, get scale() { return scale; },
    draw(v, now) {
      if (!ok) return; const gap = now - last; if (gap < 28) return; last = now;
      // A weak graphics chip gets fewer pixels instead of a jerky picture.
      if (gap < 400) { slow += gap; if (++count === 40) { if (slow / count > 46 && scale > .4) { scale *= .7; size(W, H); } slow = count = 0; } }
      gl.viewport(0, 0, el.width, el.height); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.uniform2f(at.c, v.x * scale, (H - v.y) * scale); gl.uniform1f(at.R, v.R * scale); gl.uniform1f(at.t, v.t); gl.uniform1f(at.o, v.open); gl.uniform1f(at.L, v.light ? 1 : 0); gl.uniform3f(at.m, ...v.mood.map(n => n / 255)); gl.uniform2f(at.f, ...v.flash); gl.uniform1f(at.spin, v.spin); gl.uniform1f(at.tilt, v.tilt); gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
    stop() { el.removeEventListener('webglcontextlost', lost); el.removeEventListener('webglcontextrestored', back); try { gl?.getExtension('WEBGL_lose_context')?.loseContext(); } catch {} el.remove(); },
  };
}
const KEY = '\u0001', NONE = [];
function makeSphere(cv, on) {
  const g = cv.getContext('2d'), calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  let N = [], E = [], dust = [], by = new Map(), W = 0, H = 0, R = 100, U = 125, flash = { x: 0, at: -1e9 }, dpr = 1, room = { l: 0, r: 0, t: 0, b: 0 }, light = false, tops = [], yaw = .5, pit = -.18, zoom = 1, tz = 1, ty = null, tp = 0, sel = null, close = new Set(), only = null, until = Infinity, hover = null, drag = null, pulses = [], open = 0, mood = [124, 199, 255], want = mood, alive = true, awake = performance.now(), sprites = new Map(), shown = 0, sparks = [], next = performance.now() + 1800, arcs = [], bits = [], beat = 0; const born = performance.now(), water = makeWater(cv);
  const wake = () => { awake = performance.now(); };
  const rgba = (c, a) => { const n = parseInt(c.slice(1), 16); return `rgba(${n >> 16},${n >> 8 & 255},${n & 255},${a})`; };
  const sprite = c => { let s = sprites.get(c); if (!s) { s = document.createElement('canvas'); s.width = s.height = 64; const x = s.getContext('2d'), r = x.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, rgba(c, .85)); r.addColorStop(.3, rgba(c, .32)); r.addColorStop(1, rgba(c, 0)); x.fillStyle = r; x.fillRect(0, 0, 64, 64); sprites.set(c, s); } return s; };
  // In a small window the lights are smaller and fewer names stand beside them.
  const small = () => Math.max(.5, Math.min(1, U / 235));
  const cx = () => (room.l + W - room.r) / 2, cy = () => (room.t + H - room.b) / 2 + U * .1;
  const fit = () => { const b = cv.getBoundingClientRect(); if (!b.width) return; dpr = Math.min(2, devicePixelRatio || 1); W = b.width; H = b.height; cv.width = W * dpr; cv.height = H * dpr; water.size(W, H); U = Math.max(88, Math.min((W - room.l - room.r) / 2.2, (H - room.t - room.b) / 2 / 1.43)); R = U * .8; wake(); };
  const turn = p => { const a = Math.cos(yaw), b = Math.sin(yaw), c = Math.cos(pit), d = Math.sin(pit), x = p[0] * a + p[2] * b, z = -p[0] * b + p[2] * a, y = p[1] * c - z * d, q = p[1] * d + z * c, k = 2.9 / (2.9 - q); return { x: cx() + x * R * zoom * k, y: cy() + y * R * zoom * k, z: q, k }; };
  const tilt = () => Math.max(.2, Math.min(.62, .38 - (pit + .18) * .24)), spin = t => t * .3 + yaw;
  let reach = 0, ring = null, aim = null; const there = n => n.key ? n.vis : n.added <= until && (!only || n.top === only), seen = n => ring ? ring.has(n) : there(n), near = n => !sel || close.has(n);
  const bend = (p, q) => [(p.x + q.x) / 2 + (cx() - (p.x + q.x) / 2) * .32, (p.y + q.y) / 2 + (cy() - (p.y + q.y) / 2) * .32];
  // Without a graphics chip the storm is drawn with plain lines.
  function plain(t) {
    const line = (steps, at, c, w) => { g.beginPath(); for (let i = 0; i <= steps; i++) { const [x, y] = at(i / steps); g[i ? 'lineTo' : 'moveTo'](cx() + x * U, cy() - y * U); } g.strokeStyle = `rgba(${c})`; g.lineWidth = w; g.stroke(); }, s = spin(t), e = tilt();
    for (let k = 0; k < 14; k++) line(60, v => { const r = .34 + v * 1.7, a = k * Math.PI / 7 + (k % 2) * .12 + s - 2.9 * Math.log(r + .12); return [Math.cos(a) * r, -.7 + Math.sin(a) * r * e]; }, light ? `11,116,170,${k % 2 ? .22 : .42}` : `90,215,245,${k % 2 ? .2 : .42}`, k % 2 ? 1 : 2);
    for (let k = 0; k < 10; k++) line(44, v => { const r = .3 + v * 2.4, a = k * Math.PI / 5 + s * .45 - 2.1 * Math.log(r + .2); return [Math.cos(a) * r, 1.2 - Math.sin(a) * r * .3]; }, light ? '70,95,140,.2' : '130,165,220,.2', 1.4);
    for (const z of [0, 1]) line(90, v => { const y = -.68 + v * 1.8, h = (y - .25) / .95; return [(.05 + .15 * h * h) * Math.sin(y * 8.5 - t * 2.3 + z * Math.PI), y]; }, light ? (z ? '96,70,220,.6' : '11,116,196,.6') : (z ? '160,130,255,.7' : '120,215,255,.7'), 1.8);
  }
  // ---- skills: a brighter core for more proof, a ring for a shield, dark where they do not fit ----
  let marks = new Map(), lead = null; const mark = n => marks.get(n.path);
  function skill(n, m, x, y, r, a, t) {
    if (m.power && !m.dark) { const k = r * (.32 + m.power * .3), s = calm() ? 0 : Math.sin(t / 420 + n.p[0] * 9) * .08; g.globalAlpha = Math.min(1, a + .2); g.fillStyle = light ? '#e8fffb' : '#ffffff'; g.beginPath(); g.arc(x, y, k * (1 + s), 0, 7); g.fill(); g.globalAlpha = 1; }
    if (!m.shield) return; const q = calm() ? 0 : t / (m.back ? 700 : 2600), w = r + 4.5 * n.sk + (m.back && !calm() ? Math.sin(t / 160) * 1.2 : 0); g.save(); g.globalAlpha = m.dark ? .3 : Math.min(1, a + .1); g.strokeStyle = m.back ? light ? '#b3203c' : '#ff7a8e' : n.c; g.lineWidth = m.back ? 2.2 : 1.5; for (let i = 0; i < 3; i++) { g.beginPath(); g.arc(x, y, Math.max(3, w), q + i * 2.094, q + i * 2.094 + 1.5); g.stroke(); } g.restore();
  }
  // ---- electricity between the lights ----
  const ZAP = () => light ? ['58,104,226', '26,44,160', '128,72,224'] : ['110,196,255', '236,250,255', '168,138,255'];
  const jag = () => { const o = new Float32Array(17); for (let s = 16; s > 1; s /= 2) for (let i = 0; i < 16; i += s) o[i + s / 2] = (o[i] + o[i + s]) / 2 + (Math.random() - .5) * s / 16; return o; };
  const measure = e => { const [a, b] = e; e.c = bend({ x: a.sx, y: a.sy }, { x: b.sx, y: b.sy }); e.len = Math.hypot(b.sx - a.sx, b.sy - a.sy) || 1; e.nx = -(b.sy - a.sy) / e.len; e.ny = (b.sx - a.sx) / e.len; e.gap = e.len < 60 ? 4 : e.len < 170 ? 2 : 1; };
  const spot = (e, i, o, amp) => { const [a, b] = e, k = i / 16, v = 1 - k, d = o[i] * Math.min(e.len, 170) * amp; return [v * v * a.sx + 2 * v * k * e.c[0] + k * k * b.sx + e.nx * d, v * v * a.sy + 2 * v * k * e.c[1] + k * k * b.sy + e.ny * d]; };
  const trace = (e, o, amp = .5, from = 0, to = 16, gap = e.len < 45 ? 2 : 1) => { for (let i = from; ; i = Math.min(to, i + gap)) { const [x, y] = spot(e, i, o, amp); g[i === from ? 'moveTo' : 'lineTo'](x, y); if (i >= to) break; } };
  const glowing = (c, w, al, path) => { for (const [k, col, a] of light ? [[3.4, c[2], .16], [1, c[1], .85]] : [[6.5, c[0], .12], [2.8, c[0], .3], [1, c[1], .95]]) { g.beginPath(); path(); g.strokeStyle = `rgba(${col},${Math.min(1, a * al)})`; g.lineWidth = w * k; g.stroke(); } };
  const spray = (x, y, n, t, force = 1) => { for (let i = 0; i < n && bits.length < 220; i++) { const a = Math.random() * 6.283, v = (.03 + Math.random() * .11) * force; bits.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - .02, at: t, ms: 260 + Math.random() * 420 }); } };
  const arc = (e, t, ms = 380, w = 1.2) => { if (arcs.length < 90) arcs.push({ e, at: t, ms, w }); };
  // The lightning jumps on from light to light.
  function chain(n, t, deep = 4, wide = 4) { let edge = [n]; const been = new Set(edge); for (let d = 0; d < deep; d++) { const nextOnes = []; for (const m of edge) { const l = (m.wires ?? []).filter(e => !been.has(e[0] === m ? e[1] : e[0]) && seen(e[0]) && seen(e[1])).sort(() => Math.random() - .5).slice(0, Math.max(1, wide - d * 2)); for (const e of l) { const o = e[0] === m ? e[1] : e[0]; been.add(o); nextOnes.push(o); arc(e, t + d * 120, 430 - d * 60, 1.6 - d * .35); } } edge = nextOnes; } }
  function links(t, big) {
    const c = ZAP(), still = calm(), live = E.filter(e => seen(e[0]) && seen(e[1])), hot = [], quiet = [[], [], []]; g.save(); g.lineJoin = 'bevel'; g.lineCap = 'round'; if (!light) g.globalCompositeOperation = 'lighter';
    for (const e of live) { measure(e); if (sel && (e[0] === sel || e[1] === sel)) hot.push(e); else quiet[Math.max(0, Math.min(2, Math.floor((e[0].sz + e[1].sz + 2) * .75)))].push(e); }
    const form = (e, ms) => { const s = still ? 0 : Math.floor((t + e.off) / ms); if (e.step !== s || !e.o) { e.step = s; e.o = jag(); } return e.o; }, dim = sel ? .45 : 1;
    quiet.forEach((l, z) => { if (!l.length) return; const a = [.1, .2, .34][z] * dim;
      const pass = (list, col, w, al, how) => { g.beginPath(); for (const e of list) how(e, e.gap); g.strokeStyle = `rgba(${col},${al})`; g.lineWidth = w; g.stroke(); }, flat = e => { g.moveTo(e[0].sx, e[0].sy); g.lineTo(e[1].sx, e[1].sy); };
      if (big) return pass(l, c[0], .7, a * .5, flat);
      pass(l, c[0], .7, a * .55, (e, s) => trace(e, form(e, 2600), .3, 0, 16, s));
      const own = l.filter(e => !e.k); if (own.length) pass(own, c[1], 1.2, Math.min(1, a * 1.5), e => trace(e, e.o, .3)); });
    for (const e of hot) { const o = form(e, 70); glowing(c, e.k ? 1 : 1.5, .95, () => trace(e, o, .5)); if (!still && Math.random() < .012) spray(...spot(e, 8, o, .5), 3, t); }
    if (!still && !big && live.length && t > beat) { beat = t + 650 + Math.random() * 700; const l = N.filter(n => !n.key && seen(n) && n.wires.length); if (l.length) { const n = l[Math.floor(Math.random() * l.length)]; n.glow = 1.3; chain(n, t); } }
    arcs = arcs.filter(u => u.at + u.ms > t); for (const u of arcs) { const e = u.e; if (t < u.at || !seen(e[0]) || !seen(e[1]) || e.c === undefined) continue; const k = (t - u.at) / u.ms, fade = (1 - k) ** 1.4, step = Math.floor((t - u.at) / 55); if (u.step !== step) { u.step = step; u.o = jag(); u.f = 4 + Math.floor(Math.random() * 8); u.q = (Math.random() < .5 ? -1 : 1) * (.5 + Math.random() * .5); if (!step) { for (const n of e) n.glow = Math.max(n.glow, 1); spray(e[1].sx, e[1].sy, 4, t); } }
      glowing(c, u.w, fade, () => trace(e, u.o, .62)); const [x, y] = spot(e, u.f, u.o, .62), q = Math.atan2(e[1].sy - e[0].sy, e[1].sx - e[0].sx) + u.q, far = Math.min(34, e.len * .3); glowing(c, u.w * .55, fade * .8, () => { g.moveTo(x, y); for (let i = 1; i < 5; i++) g.lineTo(x + Math.cos(q) * far * i / 4 + (u.o[i * 3] ?? 0) * 26, y + Math.sin(q) * far * i / 4 - (u.o[i * 2] ?? 0) * 26); }); }
    bits = bits.filter(b => b.at + b.ms > t); if (bits.length) for (const b of bits) { const d = t - b.at, x = b.x + b.vx * d, y = b.y + b.vy * d + d * d * .00009; g.beginPath(); g.moveTo(x, y); g.lineTo(x - b.vx * 26, y - (b.vy + d * .00018) * 26); g.strokeStyle = `rgba(${light ? c[2] : c[1]},${(1 - d / b.ms) * .9})`; g.lineWidth = 1.1; g.stroke(); }
    g.restore();
  }
  // A spark falls from the clouds onto a note. All notes linked to it answer in the same moment.
  function strike(n, t) {
    const a = Math.max(-.95, Math.min(.95, (n.sx - cx()) / U + (Math.random() - .5) * .7)); sparks.push({ n, a, at: t, ms: 420 }); flash = { x: a, at: t }; n.glow = 1.4; spray(n.sx, n.sy, 14, t, 1.5);
    for (const e of (n.wires ?? []).slice(0, 16)) if (seen(e[0]) && seen(e[1])) { (e[0] === n ? e[1] : e[0]).glow = 1.4; arc(e, t + 90, 460, 1.4); }
  }
  function bolt(u, t) {
    const k = (t - u.at) / u.ms, fade = (1 - k) ** 1.5, step = Math.floor((t - u.at) / 70); if (u.step !== step) { u.step = step; const line = (x1, y1, x2, y2, rough) => { let l = [[x1, y1], [x2, y2]]; for (let d = 0; d < 5; d++) { const out = [l[0]]; for (let i = 1; i < l.length; i++) { const [ax, ay] = l[i - 1], [bx, by] = l[i], j = (Math.random() - .5) * Math.hypot(bx - ax, by - ay) * rough; out.push([(ax + bx) / 2 - (by - ay) / (Math.hypot(bx - ax, by - ay) || 1) * j, (ay + by) / 2 + (bx - ax) / (Math.hypot(bx - ax, by - ay) || 1) * j], l[i]); } l = out; } return l; };
      const x = cx() + u.a * U, y = cy() - U * 1.08, main = line(x, y, u.n.sx, u.n.sy, .42), f = main[10 + Math.floor(Math.random() * 8)], q = Math.atan2(u.n.sy - y, u.n.sx - x) + (Math.random() < .5 ? -.7 : .7), far = Math.min(R * .2, Math.hypot(u.n.sx - x, u.n.sy - y) * .45); u.lines = [main, line(f[0], f[1], f[0] + Math.cos(q) * far, f[1] + Math.sin(q) * far, .5)]; }
    g.save(); if (!light) g.globalCompositeOperation = 'lighter'; g.lineCap = 'round';
    u.lines.forEach((l, i) => { for (const [w, c, al] of light ? [[5, '96,70,220', .14], [1.5, '70,48,200', .9]] : [[9, '110,140,255', .1], [3.6, '120,215,255', .3], [1.3, '240,252,255', .95]]) { g.beginPath(); l.forEach((p, k) => g[k ? 'lineTo' : 'moveTo'](p[0], p[1])); g.strokeStyle = `rgba(${c},${al * fade * (i ? .55 : 1)})`; g.lineWidth = i ? w * .6 : w; g.stroke(); } }); g.restore();
  }
  function draw(t) {
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
    if (ty !== null) { const f = calm() ? 1 : .075; let d = ((ty - yaw + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI; yaw += d * f; pit += (tp - pit) * f; if (Math.abs(d) < .004 && Math.abs(tp - pit) < .004) ty = null; } else if (!calm() && !drag) yaw += .0011;
    const f = calm() ? 1 : .1; zoom += (tz - zoom) * f; open += ((sel ? 1 : 0) - open) * f * .7; mood = mood.map((v, i) => v + (want[i] - v) * .05);
    const now = calm() ? 14 : ((t - born) / 1000 + 14) % 5400; water.draw({ x: cx(), y: cy(), R: U, t: now, open, light, mood, spin: spin(now), tilt: tilt(), flash: [flash.x, calm() ? 0 : Math.max(0, 1 - (t - flash.at) / 650) ** 2] }, t); if (!water.ok) plain(now); const big = E.length > 2200;
    for (const d of dust) { const n = d.n; if (!seen(n)) continue; const p = turn(d.p), a = (.16 + .72 * (p.z + 1) / 2) * (near(n) ? 1 : .5); if (d.m) { const q = turn(n.p); g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(q.x, q.y); g.strokeStyle = rgba(n.c, a * .3); g.lineWidth = .7; g.stroke(); } g.fillStyle = rgba(n.c, a); g.beginPath(); g.arc(p.x, p.y, d.s * p.k * .55, 0, 7); g.fill(); }
    const tiny = small(); for (const n of N) if (seen(n)) { const p = turn(n.p); n.sx = p.x; n.sy = p.y; n.sz = p.z; n.sk = p.k * tiny; }
    links(t, big);
    pulses = pulses.filter(u => u.at + u.ms > t); for (const u of pulses) { if (t < u.at) continue; const k = (t - u.at) / u.ms, p = turn(u.a.p), q = turn(u.b.p), c = bend(p, q); for (let i = 0; i < 9; i++) { const e = Math.max(0, k - i * .03), v = 1 - e, x = v * v * p.x + 2 * v * e * c[0] + e * e * q.x, y = v * v * p.y + 2 * v * e * c[1] + e * e * q.y; g.fillStyle = `rgba(${u.c},${(1 - i / 9) * .9})`; g.beginPath(); g.arc(x, y, 4.2 - i * .35, 0, 7); g.fill(); } if (k > .85) u.b.glow = 1; }
    const L = N.filter(seen).sort((a, b) => a.sz - b.sz); shown = L.length;
    if (!calm() && t > next) { next = t + 2600 + Math.random() * 2600; const some = L.filter(n => n.sz > -.35 && !n.key), n = sel && seen(sel) && Math.random() < .5 ? sel : some[Math.floor(Math.random() * some.length)]; if (n && !drag) strike(n, t); }
    sparks = sparks.filter(u => u.at + u.ms > t); for (const u of sparks) if (t >= u.at) bolt(u, t);
    for (const n of L) {
      n.glow *= .985; const age = n.born ? Math.min(1, (t - n.born) / 900) : 1; let x = n.sx, y = n.sy; if (age < 1 && !calm()) { const e = 1 - (1 - age) ** 3; x = cx() + (x - cx()) * e; y = H + 20 + (y - H - 20) * e; }
      // A keyword is a small open ring, a note is a full light.
      if (n.key) { const r = n.r * n.sk * (n === sel ? 1.5 : 1) * (1 + n.glow * .5), a = (.35 + .65 * (n.sz + 1) / 2) * (near(n) ? 1 : .35), hr = r * 3; g.globalAlpha = Math.min(1, a * (.35 + n.glow * .6)); if (!big) g.drawImage(sprite(n.c), x - hr, y - hr, hr * 2, hr * 2); g.globalAlpha = Math.min(1, a + .1); g.beginPath(); g.arc(x, y, r, 0, 7); g.fillStyle = light ? '#f3f9ff' : '#071427'; g.fill(); g.strokeStyle = n.c; g.lineWidth = n === sel ? 2.4 : 1.5; g.stroke(); g.globalAlpha = 1; continue; }
      const m = mark(n), a = (.3 + .7 * (n.sz + 1) / 2) * (near(n) ? 1 : .4) * (m?.dark ? .3 : 1), r = n.r * n.sk * (n === sel ? 1.35 : 1) * (1 + n.glow * .5) * (1 + (m?.power ?? 0) * .35), hr = r * 3.4; g.globalAlpha = Math.min(1, a * (.75 + n.glow * .4)); if (!big || near(n)) g.drawImage(sprite(n.c), x - hr, y - hr, hr * 2, hr * 2); g.globalAlpha = Math.min(1, a + .15); g.fillStyle = n.c; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.globalAlpha = 1;
      if (m) skill(n, m, x, y, r, a, t);
      if (n.state === 'dropped') { g.beginPath(); g.arc(x, y, r * .55, 0, 7); g.fillStyle = light ? '#eaf1f9' : '#0a1220'; g.fill(); }
      if (n === sel) { g.beginPath(); g.arc(x, y, r + 3.5, 0, 7); g.strokeStyle = light ? '#16243a' : '#fff'; g.lineWidth = 1.6; g.stroke(); }
    }
    const boxes = []; g.font = '600 12.5px "Segoe UI",system-ui,sans-serif'; g.textBaseline = 'middle'; g.lineJoin = 'round';
    for (const n of L.toReversed().sort((a, b) => (b === sel) - (a === sel) || (b === hover) - (a === hover) || (b.top === lead) - (a.top === lead) || !!a.key - !!b.key)) {
      if (boxes.length > (n.key ? 34 : 26) * tiny ** 3 && n !== sel && n !== hover) continue; if (!(n === sel || n === hover || ring && (ring.size < 18 || n.sz > -.1) || sel && near(n) && n.sz > -.55 || !sel && n.sz > (n.key ? .4 * n.far : .25))) continue; g.font = `${n.key ? '500 11.5px' : '600 12.5px'} "Segoe UI",system-ui,sans-serif`; const text = cut(n.name), w = g.measureText(text).width; let x = n.sx + n.r + 8; if (x + w > W - room.r - 8) x = n.sx - n.r - 8 - w;
      const b = [x - 3, n.sy - 9, x + w + 3, n.sy + 9]; if (n !== sel && boxes.some(o => b[0] < o[2] && b[2] > o[0] && b[1] < o[3] && b[3] > o[1])) continue; boxes.push(b); g.strokeStyle = light ? 'rgba(244,249,255,.92)' : 'rgba(5,8,15,.85)'; g.lineWidth = 3.5; g.strokeText(text, x, n.sy); g.fillStyle = light ? n.key ? '#3c5877' : '#16243a' : n.key ? '#a9d2ee' : '#e9f1fb'; g.fillText(text, x, n.sy);
    }
  }
  // After a minute and a half without use the picture rests, to spare the battery.
  const frame = t => { if (!alive) return; if (!document.hidden && W && (t - awake < 90e3 || pulses.length)) draw(t); requestAnimationFrame(frame); };
  const fly = n => { ty = Math.atan2(-n.p[0], n.p[2]); tp = Math.max(-1.1, Math.min(1.1, Math.atan2(n.p[1], Math.hypot(n.p[0], n.p[2])))); wake(); };
  const at = e => { const b = cv.getBoundingClientRect(), x = e.clientX - b.left, y = e.clientY - b.top; let hit = null, m = 18; for (const n of N) { if (!seen(n) || n.sz < -.5) continue; const d = Math.hypot(n.sx - x, n.sy - y) + (n.key ? 3 : 0); if (d < m) { m = d; hit = n; } } return hit; };
  cv.onpointerdown = e => { drag = { x: e.clientX, y: e.clientY, yaw, pit, far: 0 }; ty = null; cv.setPointerCapture(e.pointerId); cv.dataset.drag = ''; wake(); };
  cv.onpointermove = e => { wake(); if (drag) { const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.far = Math.max(drag.far, Math.hypot(dx, dy)); yaw = drag.yaw + dx * .006; pit = Math.max(-1.2, Math.min(1.2, drag.pit - dy * .006)); on.hover(null); return; } hover = at(e); cv.style.cursor = hover ? 'pointer' : ''; const b = cv.getBoundingClientRect(); on.hover(hover && { title: hover.name, x: e.clientX - b.left, y: e.clientY - b.top }); };
  cv.onpointerleave = () => { hover = null; on.hover(null); };
  const up = e => { const far = drag?.far ?? 9; drag = null; delete cv.dataset.drag; if (e.type === 'pointerup' && far < 5) on.pick(at(e)?.path ?? null); }; cv.onpointerup = up; cv.onpointercancel = up;
  const wheel = e => { e.preventDefault(); wake(); tz = Math.max(.7, Math.min(2.4, tz * Math.exp(-e.deltaY * .001))); }; cv.addEventListener('wheel', wheel, { passive: false });
  const watch = new ResizeObserver(fit); watch.observe(cv); requestAnimationFrame(frame);
  // A keyword is there as long as it still connects something you see.
  const fresh = () => { ring = null; for (const n of N) if (n.key) { const k = n.on.filter(seen).length; n.vis = k >= (only ? 1 : Math.min(2, n.on.length)); }
    // Only the chosen light and what is one, two or three lines away. The folder filter does not count here, because neighbours are often in other folders.
    if (reach && sel) { const ok = n => n.key ? n.on.length > 0 : n.added <= until; let edge = [sel]; const got = new Set(edge); for (let d = 0; d < reach; d++) { const more = []; for (const m of edge) for (const e of m.wires ?? []) { const o = e[0] === m ? e[1] : e[0]; if (!got.has(o) && ok(o)) { got.add(o); more.push(o); } } edge = more; } ring = got; } };
  const api = {
    set(notes, folders, isLight, words = []) {
      light = isLight; tops = folders; sprites.clear(); const first = !N.length, old = by, held = new Map(), used = folders.filter(f => { const k = notes.filter(n => n.top === f).length; held.set(f, k / (notes.length || 1)); return k; }), dirs = new Map(used.map((f, i) => { const y = used.length < 2 ? 0 : (1 - (i + .5) * 2 / used.length) * .85, r = Math.sqrt(1 - y * y), a = i * 2.39996; return [f, [Math.cos(a) * r, y, Math.sin(a) * r]]; })), spread = 1.05 + Math.min(.6, notes.length / 2500);
      const degree = new Array(notes.length).fill(0); notes.forEach((n, i) => n.links.forEach(l => { degree[l]++; degree[i]++; })); const shrink = Math.max(.42, 1 - notes.length / 900);
      N = notes.map((n, i) => { const rnd = seeded(n.path), c = dirs.get(n.top) ?? [0, -1, 0], p = norm(c.map(v => v + (rnd() - .5) * (spread + 2 * (held.get(n.top) ?? 0)))), before = old.get(n.path); return { ...n, p, c: colour(n.top, light, folders), r: (5 + Math.min(4.5, degree[i] * .45) + Math.min(4, Math.log2(1 + (n.parts?.length ?? 0)))) * shrink, glow: before?.glow ?? 0, born: before ? before.born : first ? 0 : performance.now(), sx: 0, sy: 0, sz: -1, sk: 1 }; });
      by = new Map(N.flatMap(n => [[n.path, n], ...(n.parts ?? []).map(p => [p.path, n])])); E = []; N.forEach(n => n.links.forEach(l => { if (N[l]) E.push([n, N[l]]); })); if (E.length > 12000) E.length = 12000;
      for (const e of E) e.off = Math.random() * 5000; const plainNotes = N;
      // A keyword hangs between its notes. Those that would sit on each other push apart.
      const keys = []; for (const w of words) { const on = w.on.map(p => by.get(p)).filter((n, i, l) => n && l.indexOf(n) === i); if (!on.length) continue; const path = KEY + w.key, rnd = seeded(path), alone = on.length === 1, m = [0, 1, 2].map(i => on.reduce((s, n) => s + n.p[i], 0) / on.length + (rnd() - .5) * (alone ? 1.1 : .5)), l = Math.hypot(...m) || 1, far = Math.max(.6, Math.min(1.02, .55 + l * .45)), before = old.get(path), age = on.map(n => n.added).sort((a, b) => a - b); keys.push({ key: w.key, path, name: w.name, on, p: m.map(v => v / l * far), far, added: age[Math.min(1, age.length - 1)], c: light ? '#2f6fb5' : '#9fe0ff', r: (2.6 + Math.min(2.6, on.length * .32)) * shrink, glow: before?.glow ?? 0, born: before ? before.born : first ? 0 : performance.now(), sx: 0, sy: 0, sz: -1, sk: 1 }); }
      for (let turnNo = 0; turnNo < 14 && keys.length < 500; turnNo++) for (let i = 0; i < keys.length; i++) for (let j = i + 1; j < keys.length; j++) { const a = keys[i].p, b = keys[j].p, d = Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) || .01; if (d < .2) for (let k = 0; k < 3; k++) { const s = (a[k] - b[k] + (k - 1) * .001) / d * (.2 - d) * .4; a[k] += s; b[k] -= s; } }
      for (const k of keys) { by.set(k.path, k); for (const n of k.on) { const e = [n, k]; e.k = true; e.off = Math.random() * 5000; E.push(e); } } N = [...N, ...keys]; for (const n of N) n.wires = []; for (const e of E) { e[0].wires.push(e); e[1].wires.push(e); } arcs = []; fresh();
      const each = Math.min(keys.length ? 14 : 34, Math.floor(1000 / (plainNotes.length || 1))); dust = []; for (const n of plainNotes) { const rnd = seeded(n.path + '*'); for (let k = 0; k < each; k++) dust.push({ n, m: k % 3 === 0, p: norm(n.p.map(v => v + (rnd() - .5) * .95)).map(v => v * (.72 + rnd() * .32)), s: 1.4 + rnd() * 2 }); }
      want = WHO.DeepSeek[light ? 'light' : 'dark']; api.select(aim, false); wake();
    },
    marks(m) { marks = m; wake(); },
    // Turns to one folder and names its lights first.
    lead(top) { lead = top; const n = top && !sel && N.find(n => n.top === top); if (n) fly(n); wake(); },
    // A note that was written a moment ago is chosen as soon as it is on the map.
    select(path, go = true) { aim = path ?? null; sel = by.get(path) ?? null; close = new Set(sel ? [sel, ...E.filter(e => e.includes(sel)).flat()] : []); if (sel && go) { fly(sel); tz = 1.06; if (!calm()) next = performance.now() + 700; } else if (!sel) tz = 1; fresh(); wake(); },
    // How many lines around the chosen light stay on the map. 0 shows everything.
    reach(n) { reach = n; fresh(); wake(); },
    only(top) { only = top; fresh(); const n = N.find(n => n.top === top); if (n) fly(n); wake(); }, until(ms) { until = ms; fresh(); wake(); }, room(r) { room = r; fit(); },
    // Light runs along the notes an AI really used.
    play(paths, who) { const list = paths.map(p => by.get(p)).filter((n, i, l) => n && n !== l[i - 1]); if (!list.length) return false; const t = performance.now(), c = (WHO[who] ?? WHO.DeepSeek)[light ? 'light' : 'dark']; want = c; list[0].glow = 1; fly(list[0]); list.slice(1).forEach((b, i) => pulses.push({ a: list[i], b, at: t + i * (calm() ? 0 : 650), ms: 750, c: c.join(',') })); return true; },
    strike(path) { const n = by.get(path); if (n) strike(n, performance.now()); }, stop() { alive = false; water.stop(); watch.disconnect(); cv.removeEventListener('wheel', wheel); }, look: () => ({ notes: N.length, lines: E.length, shown, reach: ring ? ring.size : 0, dust: dust.length, water: water.ok, pixels: water.scale }), spot: path => { const n = by.get(path); return n && { x: n.sx, y: n.sy, z: n.sz }; },
  };
  return api;
}

// ---------- small parts ----------
const url = p => new URL('dsh-tidemind/' + p, document.baseURI);
async function ask(path, body) {
  let r; try { r = await fetch(url(path), body === undefined ? undefined : { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }); } catch { throw new Error('DeepSeek Harness does not answer. Is it still running?'); }
  const v = await r.json().catch(() => ({})); if (!r.ok) throw Object.assign(new Error(v.error || 'That did not work. Try again.'), { code: v.code }); return v;
}
// A chat has its day in the file name. The heading shows only the name, and the day stands beside it.
const DAY = /^(\d{4}-\d\d-\d\d)[ _-]+(?=\S)/, dayOf = n => n.path?.startsWith('Conversations/') ? DAY.exec(n.title)?.[1] : undefined, plain = n => dayOf(n) ? n.title.replace(DAY, '') : n.title, short = d => new Date(`${d}T12:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
// A long document is one thing on the map and in the list. Its parts stay inside it, and their links count for the whole.
function fold(notes) {
  const whole = notes.filter(n => n.of === undefined || !notes[n.of] || notes[n.of].of !== undefined), at = new Map(whole.map((n, i) => [n.path, i])), home = n => at.get(n.path) ?? at.get(notes[n.of]?.path), out = whole.map(n => ({ ...n, links: new Set(), parts: [] }));
  for (const n of notes) { const i = home(n), o = out[i]; if (!at.has(n.path)) o.parts.push(n); for (const l of n.links) { const t = notes[l] && home(notes[l]); if (t !== undefined && t !== i) o.links.add(t); } }
  return out.map(o => ({ ...o, links: [...o.links], parts: o.parts.sort((a, b) => (a.part ?? 0) - (b.part ?? 0) || a.path.localeCompare(b.path)) }));
}
// Long names lose their middle, because the end often tells them apart.
const cut = (s, most = 34) => { const c = [...s]; return c.length <= most ? s : `${c.slice(0, Math.ceil(most * .58)).join('').trimEnd()}… ${c.slice(-Math.floor(most * .36)).join('').trimStart()}`; };
const date = ms => new Date(ms).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
const ago = ms => { const m = Math.round((Date.now() - ms) / 60e3); return m < 1 ? 'just now' : m < 60 ? `${m} min ago` : m < 1440 ? `${Math.round(m / 60)} h ago` : date(ms); };
const many = (n, word) => `${n.toLocaleString('en-GB')} ${word}${n === 1 ? '' : 's'}`;
const Btn = ({ go, ...p }) => h('button', { type: 'button', className: go ? 'tm-go' : 'tm-btn', ...p });
function Icon({ size = 16, dot }) { return h('svg', { width: size, height: size, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.7, strokeLinecap: 'round', 'aria-hidden': true }, h('path', { d: 'M12 2.8a9.2 9.2 0 0 1 8.6 6M21.2 12a9.2 9.2 0 0 1-6.4 8.8M11.2 21.2A9.2 9.2 0 0 1 3 13.6M3.2 9.4A9.2 9.2 0 0 1 8.6 3.4' }), h('circle', { cx: 12, cy: 12, r: 2.6, fill: 'currentColor', stroke: 'none' }), h('path', { d: 'M12 12 7.8 8.4M12 12l4.6-2M12 12l1 5', strokeWidth: 1.2 }), dot && h('circle', { cx: 20, cy: 4, r: 3.4, fill: '#ff9d4d', stroke: 'none' })); }

function inline(text, open, key = 0) {
  const out = [], re = /`([^`\n]+)`|\[\[([^\]|#\n]+)(#[^\]|\n]*)?(?:\|([^\]\n]*))?\]\]|\[([^\]\n]+)\]\((https?:\/\/[^)\s]+)\)|\*\*([^*\n]+)\*\*|(?<![\w*\\])\*((?:\\.|[^*\n\\])+)\*(?![\w*])|\\([\\`*_<>[\]|#+.)~=-])|(<br>)|~~([^~\n]+)~~/g; let at = 0, m;
  while ((m = re.exec(text))) { if (m.index > at) out.push(text.slice(at, m.index)); const k = `${key}-${m.index}`, to = m[2]; if (m[9]) { out.push(m[9]); at = re.lastIndex; continue; } if (m[10] || m[11]) { out.push(h(m[10] ? 'br' : 's', { key: k }, m[11])); at = re.lastIndex; continue; } out.push(m[1] ? h('code', { key: k }, m[1]) : m[2] ? h('button', { key: k, type: 'button', className: 'tm-link', onClick: () => open(to) }, m[4] || m[2].split('/').at(-1)) : m[5] ? h('a', { key: k, href: m[6], target: '_blank', rel: 'noreferrer' }, m[5]) : m[7] ? h('b', { key: k }, m[7]) : h('i', { key: k }, m[8])); at = re.lastIndex; }
  if (at < text.length) out.push(text.slice(at)); return out;
}
const MARK = /^\s*(?:[-*+]|\d+[.)])\s+/;
function Markdown({ text, open }) {
  const out = [], lines = text.split('\n'); let i = 0;
  while (i < lines.length && out.length < 2500) {
    const l = lines[i], k = i; if (!l.trim()) { i++; continue; }
    if (/^\s*```/.test(l)) { const b = []; i++; while (i < lines.length && !/^\s*```/.test(lines[i])) b.push(lines[i++]); i++; out.push(h('pre', { key: k }, b.join('\n'))); continue; }
    const page = /^\*Page (\d+)\*$/.exec(l.trim()); if (page) { out.push(h('div', { key: k, className: 'tm-page' }, `Page ${page[1]}`)); i++; continue; }
    const head = /^(#{1,6})\s+(.*)$/.exec(l); if (head) { out.push(h(head[1].length < 3 ? 'h3' : 'h4', { key: k }, inline(head[2], open))); i++; continue; }
    if (/^\s*\|.*\|\s*$/.test(l)) { const rows = []; while (i < lines.length && /^\s*\|.*\|\s*$/.test(lines[i])) rows.push(lines[i++].trim().slice(1, -1).split(/(?<!\\)\|/).map(c => c.trim())); const top = rows[1]?.every(c => /^:?-+:?$/.test(c)); out.push(h('div', { key: k, style: { overflowX: 'auto' } }, h('table', null, h('tbody', null, rows.filter((_, r) => !(top && r === 1)).map((r, y) => h('tr', { key: y }, r.map((c, x) => h(top && !y ? 'th' : 'td', { key: x }, inline(c, open))))))))); continue; }
    if (MARK.test(l)) { const items = []; while (i < lines.length && MARK.test(lines[i])) items.push(lines[i++]); out.push(h('ul', { key: k }, items.map((t, x) => { const n = /^\s*(\d+[.)])/.exec(t), deep = Math.min(5, Math.floor(/^\s*/.exec(t)[0].length / 2)); return h('li', { key: x, 'data-n': n ? n[1] : undefined, style: deep ? { marginLeft: deep * 16 } : undefined }, inline(t.replace(MARK, ''), open)); }))); continue; }
    const p = []; while (i < lines.length && lines[i].trim() && !/^\s*(```|#{1,6}\s|\||[-*+]\s|\d+[.)]\s)/.test(lines[i])) p.push(lines[i++].replace(/^>\s?/, '')); if (!p.length) p.push(lines[i++]); out.push(h('p', { key: k }, inline(p.join(' '), open)));
  }
  return h('div', { className: 'tm-text' }, out);
}
const Folders = ({ value, change, list, label = 'Folder' }) => h('select', { value, 'aria-label': label, onChange: e => change(e.target.value) }, [...new Set([value, ...list])].filter(Boolean).map(f => h('option', { key: f, value: f }, f)));

// ---------- writing with links ----------
// What stands before the cursor: an open [[ or the beginning of a #keyword.
const typed = (text, at) => { const s = text.slice(Math.max(0, at - 90), at), l = /\[\[([^[\]\n|#]{0,70})$/.exec(s); if (l) return { kind: 'note', said: l[1], from: at - l[1].length - 2 }; const t = /(?:^|[\s(])#(\p{L}[\p{L}\p{N}_/-]{0,40})$/u.exec(s); return t ? { kind: 'word', said: t[1], from: at - t[1].length - 1 } : null; };
const bare = s => s.toLowerCase().normalize('NFD').replace(/\p{M}+/gu, '').replace(/[-_/]+/g, ' ').trim();
// Names that begin with it come first, then names with a word that begins with it.
function offers(t, notes, words, self) {
  const ask = bare(t.said), parts = ask.split(/\s+/).filter(Boolean), rank = n => { const s = bare(n); return !ask ? 2 : s.startsWith(ask) ? 0 : ` ${s}`.includes(` ${ask}`) ? 1 : parts.every(p => s.includes(p)) ? 2 : 9; };
  if (t.kind === 'word') return words.map(w => ({ name: w.name, more: many(w.on.length, 'note'), r: rank(w.name) - (w.own ? .5 : 0), n: w.on.length, put: `#${w.name.replace(/[^\p{L}\p{M}\p{N}/_-]+/gu, '-').replace(/^[-/]+|[-/]+$/g, '')} ` })).filter(o => o.r < 8).sort((a, b) => a.r - b.r || b.n - a.n).slice(0, 7);
  const same = new Map(); for (const n of notes) { const k = n.title.toLowerCase(); same.set(k, (same.get(k) ?? 0) + 1); }
  return notes.filter(n => n.path !== self && n.top !== 'Inbox').map(n => { const name = plain(n), twice = same.get(n.title.toLowerCase()) > 1; return { name, more: n.path.split('/').slice(twice ? -3 : 0, -1).slice(-2).join(' / '), r: rank(name) + (n.of === undefined ? 0 : .5), at: n.added, put: twice ? `[[${n.path.replace(MD, '')}|${name}]]` : name === n.title ? `[[${name}]]` : `[[${n.title}|${name}]]` }; }).filter(o => o.r < 9).sort((a, b) => a.r - b.r || b.at - a.at).slice(0, 7);
}
function Editor({ value, change, notes, words, self, ...rest }) {
  const el = useRef(null), id = useMemo(() => 'tm-o' + Math.random().toString(36).slice(2, 8), []), [t, setT] = useState(null), [on, setOn] = useState(0), goal = useRef(null), list = useMemo(() => t ? offers(t, notes, words, self) : NONE, [t, notes, words, self]);
  useEffect(() => { if (goal.current === null || !el.current) return; el.current.focus(); el.current.setSelectionRange(goal.current, goal.current); goal.current = null; }, [value]);
  // In a #keyword, Enter still makes a new line until you choose something with the arrows.
  const look = e => { const { value: v, selectionStart: a, selectionEnd: b } = e.target, n = a === b ? typed(v, a) : null; if (n?.kind !== t?.kind || n?.said !== t?.said || n?.from !== t?.from) { setT(n); setOn(n?.kind === 'word' ? -1 : 0); } };
  const pick = o => { const end = el.current.selectionStart, after = value.slice(end).replace(t.kind === 'note' ? /^\]\]/ : /^ /, ''), next = value.slice(0, t.from) + o.put + after; goal.current = t.from + o.put.length; setT(null); change(next); };
  const key = e => { if (!t || !list.length || e.nativeEvent?.isComposing) return; if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); setOn((on + (e.key === 'ArrowDown' ? 1 : on < 0 ? 0 : -1) + list.length) % list.length); } else if (e.key === 'Tab' && !e.shiftKey || e.key === 'Enter' && on >= 0) { e.preventDefault(); pick(list[Math.max(0, on)]); } else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); setT(null); } };
  return h('div', { className: 'tm-edit' }, h('textarea', { ...rest, ref: el, value, 'aria-autocomplete': 'list', 'aria-controls': list.length ? id : undefined, 'aria-activedescendant': list.length && on >= 0 ? `${id}-${on}` : undefined, onChange: e => { change(e.target.value); look(e); }, onSelect: look, onKeyDown: key, onBlur: () => setT(null) }),
    list.length > 0 && h('div', { className: 'tm-offer', id, role: 'listbox', 'aria-label': t.kind === 'note' ? 'Notes to link' : 'Keywords' }, list.map((o, i) => h('button', { key: i + o.put, id: `${id}-${i}`, type: 'button', role: 'option', tabIndex: -1, 'aria-selected': i === on, onMouseDown: e => e.preventDefault(), onClick: () => pick(o) }, h('span', null, t.kind === 'word' ? `#${o.name}` : o.name), h('span', { className: 'tm-soft' }, o.more)))));
}
// How much of the map is shown around the chosen light.
const Reach = ({ value, change }) => h('div', { style: { display: 'grid', gap: 6 } }, h('div', { className: 'tm-seg', role: 'group', 'aria-label': 'How much of the map to show' }, [[0, 'All'], [1, '1 step'], [2, '2 steps'], [3, '3 steps']].map(([n, t]) => h('button', { key: n, type: 'button', 'aria-pressed': value === n, onClick: () => change(n) }, t))));
// Notes that name each other but are not linked yet.
function Unlinked({ path, inside, stamp, act, open, title, most = 5, empty }) {
  const [list, setList] = useState(null), [all, setAll] = useState(false); useEffect(() => { let on = true; ask('suggest' + (path ? '?path=' + encodeURIComponent(path) : '')).then(v => on && setList(v.list), () => on && setList(NONE)); return () => { on = false; }; }, [path, stamp]);
  if (!list?.length) return list && empty ? h('p', { className: 'tm-soft' }, empty) : null; const shown = all ? list : list.slice(0, most), undo = { undo: true }, name = n => h('button', { type: 'button', className: 'tm-link', onClick: () => open(n.path) }, n.name), key = s => `${s.from.path}|${s.to.path}`;
  const line = s => { const i = s.line.indexOf(s.said); return i < 0 ? s.line : [s.line.slice(0, i), h('mark', { key: 'm' }, s.said), s.line.slice(i + s.said.length)]; };
  return h('div', { className: 'tm-sugs' }, title && h('h3', null, title), shown.map(s => h('div', { key: key(s), className: 'tm-sug' }, h('div', null, s.from.path === path ? h(React.Fragment, null, 'Link to ', name(s.to)) : s.to.path === path ? h(React.Fragment, null, 'Named in ', name(s.from)) : h(React.Fragment, null, name(s.from), ' names ', name(s.to)), h('span', { className: 'tm-soft' }, line(s))),
      h('div', { className: 'tm-row', style: { flexWrap: 'nowrap' } }, h(Btn, { 'aria-label': `Link ${s.from.name} to ${s.to.name}`, onClick: () => act('link', { list: [{ path: s.from.path, to: s.to.path }] }, 'Linked.', undo) }, 'Link'), h('button', { type: 'button', className: 'tm-x', title: 'Do not suggest this again', 'aria-label': `Do not suggest a link from ${s.from.name} to ${s.to.name} again`, onClick: async () => { if (await act('nolink', { path: s.from.path, to: s.to.path }, 'This link will not be suggested again.')) setList(l => l.filter(x => key(x) !== key(s))); } }, '×')))),
    h('div', { className: 'tm-row' }, list.length > most && h(Btn, { onClick: () => setAll(!all) }, all ? 'Show fewer' : `Show all ${list.length}`), !path && list.length > 1 && h(Btn, { onClick: () => act('link', { list: list.map(s => ({ path: s.from.path, to: s.to.path })) }, v => `${many(v.links, 'link')} added.`, undo) }, `Link all ${list.length}`)));
}
function LinksPanel({ words, hidden, stamp, act, open, showWord, off }) {
  const [q, setQ] = useState(''), [all, setAll] = useState(false), ask2 = bare(q), sort = l => l.filter(w => !ask2 || bare(w.name).includes(ask2)).sort((a, b) => b.on.length - a.on.length || a.name.localeCompare(b.name)), own = sort(words.filter(w => w.own)), found = sort(words.filter(w => !w.own)), top = Math.max(1, ...words.map(w => w.on.length)), some = all || ask2 ? found : found.slice(0, 12);
  const rows = l => h('div', { className: 'tm-tags' }, l.map(w => h('button', { key: w.key, type: 'button', style: { '--w': `${w.on.length / top * 100}%` }, onClick: () => showWord(w.key) }, h('span', null, w.own ? `#${w.name}` : w.name), h('span', { className: 'tm-n' }, w.on.length))));
  return h(React.Fragment, null, h('h2', null, 'Links and keywords'), h(Unlinked, { stamp, act, open, title: 'Could be linked', most: 4, empty: 'Every note that names another note is already linked.' }),
    h('h3', null, 'Keywords'), off ? h('p', { className: 'tm-soft' }, 'Keywords are switched off. Switch them on with the Keywords button below the map.') : !words.length ? h('p', { className: 'tm-soft' }, 'No keywords yet. Write a #keyword in a note, or add more notes.') : h(React.Fragment, null,
      words.length > 10 && h('input', { type: 'search', value: q, placeholder: 'Find a keyword', 'aria-label': 'Find a keyword', onChange: e => setQ(e.target.value) }),
      own.length > 0 && h('div', null, h('b', { className: 'tm-sub' }, 'Your own'), rows(own)), found.length > 0 && h('div', null, own.length > 0 && h('b', { className: 'tm-sub' }, 'Found in the text'), rows(some)), !own.length && !found.length && h('p', { className: 'tm-soft' }, 'No keyword has this name.'),
      found.length > some.length && h('div', null, h(Btn, { onClick: () => setAll(true) }, `Show all ${words.length}`)), h('p', { className: 'tm-soft' }, 'Choose a keyword to rename it, join it with another one or hide it.')),
    hidden.length > 0 && h('p', { className: 'tm-soft' }, `${many(hidden.length, 'keyword')} hidden. You find them in Settings.`));
}

// ---------- panels ----------
function NotePanel({ note, whole, notes, words, showWord, look, tell, reload, open, folders, act, wide, setWide, showChat, reach, setReach, stamp }) {
  const [edit, setEdit] = useState(null), [name, setName] = useState(null), [why, setWhy] = useState(''); useEffect(() => { setEdit(null); setName(null); setWhy(note?.head.reason ?? ''); }, [note?.path, note?.version]);
  if (!note) return h(React.Fragment, null, h('h2', null, 'No note open'), h('p', { className: 'tm-soft' }, 'Click a light, or choose a note from the folders.'));
  const row = (n, w) => h('button', { key: w + n.path, type: 'button', onClick: () => open(n.path) }, h('i', { className: 'tm-dot', style: { background: look(n.top) } }), h('span', null, n.name), h('span', { className: 'tm-soft' }, w)), by = note.head.by, idea = note.top === 'Ideas';
  // Inside a long document: one step back, the overview, one step on.
  const inside = new Set(whole ? [whole.path, ...whole.parts.map(p => p.path)] : []), here = whole?.parts.findIndex(p => p.path === note.path) ?? -1, near = i => { const p = whole.parts[i], t = p?.title.startsWith(whole.title) ? p.title.slice(whole.title.length).replace(/^[\s,]+/, '') : p?.title; return p && h(Btn, { key: i, title: p.title, onClick: () => open(p.path) }, i < here ? `‹ ${cut(t, 22)}` : `${cut(t, 22)} ›`); }, links = note.links.filter(n => !inside.has(n.path)), back = note.back.filter(b => !inside.has(b.path) && !links.some(l => l.path === b.path));
  const state = (s, reason) => act('write', { path: note.path, state: s, reason, version: note.version }, `This idea is ${s} now.`);
  const about = words.filter(w => w.on.some(o => o.path === note.path || here >= 0 && o.path === whole.path && o.parts?.includes(note.path))).slice(0, 14);
  return h(React.Fragment, null,
    h('div', null, h('h2', null, plain(note)), h('p', { className: 'tm-soft' }, [note.path.split('/').slice(0, -1).join('/'), dayOf(note) && `chat of ${date(Date.parse(`${dayOf(note)}T12:00`))}`, `${by ? `added by ${by}, ` : ''}${date(note.added)}`, note.head.source && `from ${note.head.source}`, note.head.document && note.head.pages && !note.head.part && many(+note.head.pages, 'page')].filter(Boolean).join(' · '))),
    name !== null && h('form', { style: { display: 'grid', gap: 9 }, onSubmit: async e => { e.preventDefault(); const r = await act('rename', { path: note.path, title: name }, v => `The new title is saved.${v.links ? ` Links in ${many(v.links, 'note')} follow it.` : ''}`, { undo: v => v.path !== note.path }); if (r?.path) { setName(null); open(r.path); } } }, h('input', { type: 'text', autoFocus: true, value: name, maxLength: 100, 'aria-label': 'New title', onChange: e => setName(e.target.value), onFocus: e => e.target.select(), onKeyDown: e => e.key === 'Escape' && setName(null) }), h('p', { className: 'tm-soft' }, 'All links to this note get the new title too.'), h('div', { className: 'tm-row' }, h('button', { className: 'tm-go', disabled: !name.trim() || name.trim() === plain(note) }, 'Rename'), h(Btn, { onClick: () => setName(null) }, 'Cancel'))),
    here >= 0 && h('div', { className: 'tm-row', role: 'group', 'aria-label': 'Parts of this document' }, near(here - 1), h(Btn, { onClick: () => open(whole.path) }, 'All parts'), near(here + 1)),
    setWide && note.body.length > 1200 && h('div', { className: 'tm-wider' }, h(Btn, { 'aria-pressed': wide, onClick: () => setWide(!wide) }, wide ? 'Normal view' : 'Wide view')),
    edit === null ? h(React.Fragment, null,
      idea && h('div', { style: { display: 'grid', gap: 7 } }, h('div', { className: 'tm-seg', role: 'group', 'aria-label': 'What happened to this idea' }, [['new', 'New'], ['chosen', 'Chosen'], ['dropped', 'Dropped']].map(([s, t]) => h('button', { key: s, type: 'button', 'aria-pressed': (note.head.state ?? 'new') === s, onClick: () => state(s, s === 'new' ? '' : why) }, t))),
        ['chosen', 'dropped'].includes(note.head.state) && h('input', { type: 'text', value: why, maxLength: 300, placeholder: 'Why? The AI reads this too.', 'aria-label': 'Reason', onChange: e => setWhy(e.target.value), onBlur: () => why !== (note.head.reason ?? '') && state(note.head.state, why), onKeyDown: e => e.key === 'Enter' && e.currentTarget.blur() })),
      note.body ? h(Markdown, { text: note.body, open: t => open(t, true) }) : h('p', { className: 'tm-soft' }, 'This note is empty.'), note.cut && h('p', { className: 'tm-soft' }, 'This note is very long, so only the first part is shown.'),
      note.head.by === 'TideMind' && note.head.chat && h('div', null, h(Btn, { onClick: () => showChat(note.head.chat) }, 'Read the whole chat')),
      h('div', { className: 'tm-row' }, !note.cut && h(Btn, { onClick: () => setEdit(note.body) }, 'Edit'), note.top !== 'Packs' && !note.head.part && name === null && h(Btn, { onClick: () => setName(plain(note)) }, 'Rename'), h(Btn, { onClick: () => act('remove', { path: note.path }, `"${note.title}" was removed.`, { undo: true, close: true }) }, 'Remove'), h('div', { style: { flex: '1 1 120px' } }, h(Folders, { label: 'Move to folder', value: note.path.split('/').slice(0, -1).join('/'), list: folders, change: async f => { const r = await act('move', { path: note.path, folder: f }, `Moved to ${f}.`); if (r?.path) open(r.path); } }))),
      setReach && h('div', null, h('h3', { style: { marginBottom: 7 } }, 'Show on the map'), h(Reach, { value: reach, change: setReach })),
      about.length > 0 && h('div', null, h('h3', null, 'Keywords'), h('div', { className: 'tm-words' }, about.map(w => h('button', { key: w.key, type: 'button', title: `Connects ${many(w.on.length, 'note')}`, onClick: () => showWord(w.key) }, w.name)))),
      links.length + back.length > 0 && h('div', null, h('h3', null, 'Connected notes'), h('div', { className: 'tm-links' }, links.map(n => row(n, 'links to')), back.map(n => row(n, 'linked from')))),
      h(Unlinked, { path: note.path, stamp, act, open, title: 'Could be linked', most: 4 }),
      note.missing.length > 0 && h('p', { className: 'tm-soft' }, `Not written yet: ${note.missing.slice(0, 6).join(', ')}`))
    : h('form', { style: { display: 'grid', gap: 10 }, onSubmit: async e => { e.preventDefault(); if (await act('write', { path: note.path, body: edit, version: note.version }, 'Saved.')) setEdit(null); } }, h(Editor, { value: edit, change: setEdit, notes, words, self: note.path, autoFocus: true, 'aria-label': 'Text of the note', style: { minHeight: 260 } }), h('p', { className: 'tm-soft' }, 'Type [[ to link a note, or # for a keyword.'), h('div', { className: 'tm-row' }, h('button', { className: 'tm-go' }, 'Save'), h(Btn, { onClick: () => setEdit(null) }, 'Cancel'))));
}
// Everything that shares one keyword.
function WordPanel({ word, words, things, look, open, act, close, showWord, reach, setReach }) {
  const [name, setName] = useState(null); useEffect(() => { setName(null); }, [word?.key]);
  if (!word) return h(React.Fragment, null, h('h2', null, 'This keyword is gone'), h('p', { className: 'tm-soft' }, 'It no longer connects any notes.'));
  const said = bare(name ?? ''), twin = said && words.find(w => w.key !== word.key && bare(w.name) === said), mates = new Set(word.on.map(o => o.path)), near = name === null ? NONE : words.filter(w => w.key !== word.key && (said && said !== bare(word.name) ? bare(w.name).includes(said) : w.on.some(o => mates.has(o.path)))).sort((a, b) => b.on.length - a.on.length).slice(0, 6);
  const at = new Map(things.map(n => [n.path, n])), list = word.on.map(o => [at.get(o.path), o.parts ?? []]).filter(([n]) => n);
  return h(React.Fragment, null, h('div', null, h('h2', null, word.name), h('p', { className: 'tm-soft' }, `This keyword connects ${many(list.length, 'note')}. ${word.own ? 'You wrote it as a keyword.' : 'TideMind found it in the text.'}${word.joined ? ` It also stands for ${word.joined.join(', ')}.` : ''}`)),
    name !== null && h('form', { style: { display: 'grid', gap: 9 }, onSubmit: async e => { e.preventDefault(); const r = await act('word', { key: word.key, name, was: word.name }, v => `The keyword is now "${name.trim()}".${v.changed ? ` ${many(v.changed, 'note')} changed.` : ''}`, { undo: v => v.changed > 0 }); if (r) { setName(null); showWord(r.key); } } }, h('input', { type: 'text', autoFocus: true, value: name, maxLength: 40, 'aria-label': 'New name of the keyword', onChange: e => setName(e.target.value), onFocus: e => e.target.select(), onKeyDown: e => e.key === 'Escape' && setName(null) }),
      twin ? h('p', { className: 'tm-soft' }, `"${twin.name}" is already there, so the two become one.`) : near.length > 0 && h('div', null, h('p', { className: 'tm-soft', style: { marginBottom: 6 } }, 'Or join it with:'), h('div', { className: 'tm-words' }, near.map(w => h('button', { key: w.key, type: 'button', onClick: () => setName(w.name) }, w.name)))), h('p', { className: 'tm-soft' }, 'In your own notes the #keyword changes too. PDF and Word files stay as they are.'), h('div', { className: 'tm-row' }, h('button', { className: 'tm-go', disabled: !name.trim() || name.trim() === word.name }, twin ? 'Join' : 'Rename'), h(Btn, { onClick: () => setName(null) }, 'Cancel'))),
    setReach && h('div', null, h('h3', { style: { marginBottom: 7 } }, 'Show on the map'), h(Reach, { value: reach, change: setReach })),
    h('div', { className: 'tm-links' }, list.map(([n, parts]) => h(React.Fragment, { key: n.path }, h('button', { type: 'button', onClick: () => open(n.path) }, h('i', { className: 'tm-dot', style: { background: look(n.top) } }), h('span', null, n.name ?? plain(n))),
      parts.map(p => { const v = n.parts.find(x => x.path === p), t = v && (v.title.startsWith(n.title) ? v.title.slice(n.title.length).replace(/^[\s,]+/, '') : v.title); return v && h('button', { key: p, type: 'button', className: 'tm-part', title: v.title, onClick: () => open(p) }, h('span', null, cut(t || v.title, 44))); })))),
    h('div', { className: 'tm-row' }, name === null && h(Btn, { onClick: () => setName(word.name) }, 'Rename or join'), word.joined && h(Btn, { onClick: async () => { if (await act('word', { key: word.key, split: true }, 'The found keywords have their own names again.')) close(); } }, 'Separate again'), h(Btn, { onClick: async () => { if (await act('keyword', { key: word.key, name: word.name, hide: true }, `"${word.name}" is hidden. You can show it again in Settings.`)) close(); } }, 'Hide this keyword')));
}
function NewPanel({ folders, act, open, first, named, notes, words }) {
  const [v, setV] = useState({ folder: named?.folder ?? first ?? 'Ideas', title: named?.title ?? '', body: '' }), put = k => e => setV({ ...v, [k]: e.target?.value ?? e });
  return h('form', { style: { display: 'grid', gap: 10 }, onSubmit: async e => { e.preventDefault(); const r = await act('write', v, 'Saved.'); if (r?.path) open(r.path); } }, h('h2', null, 'New note'), h('input', { type: 'text', autoFocus: true, value: v.title, maxLength: 100, placeholder: 'Title', 'aria-label': 'Title', onChange: put('title') }), h(Folders, { value: v.folder, list: folders, change: put('folder') }), h(Editor, { value: v.body, change: body => setV(v => ({ ...v, body })), notes, words, placeholder: 'One thing per note. Type [[ to link a note, or # for a keyword.', 'aria-label': 'Text of the note' }), h('div', null, h('button', { className: 'tm-go', disabled: !v.title.trim() }, 'Save note')));
}
// ---------- adding PDF files, Word files and web pages ----------
const KNOWN = /\.(pdf|docx|docm|doc|x?html?|mht|mhtml|zip)$/i, ZIP = /\.zip$/i;
// Files and whole folders that were dropped. Folders inside keep their place.
async function dropped(list) {
  const out = [], walk = async (e, dir, deep) => {
    if (out.length >= 300) return; if (e.isFile) { if (KNOWN.test(e.name) && !e.name.startsWith('~$')) out.push({ file: await new Promise((ok, no) => e.file(ok, no)), dir }); else if (!dir) out.push({ other: e.name }); return; }
    // A browser keeps the pictures and scripts of a saved page in a folder of its own. They are not pages.
    if (deep > 4 || e.name.startsWith('.') || e.name === 'node_modules' || /(_files|\.files)$/i.test(e.name)) return; const r = e.createReader(), to = dir ? dir + '/' + e.name : e.name; for (;;) { const some = await new Promise((ok, no) => r.readEntries(ok, no)); if (!some.length) break; for (const x of some) await walk(x, to, deep + 1).catch(() => {}); }
  };
  const all = [...list].filter(i => i.kind === 'file').map(i => i.webkitGetAsEntry?.() ?? i.getAsFile()).filter(Boolean); for (const e of all) if (e.createReader || e.file) await walk(e, '', 0).catch(() => {}); else out.push(KNOWN.test(e.name) ? { file: e, dir: '' } : { other: e.name }); return out;
}
// The files wait in a line. It goes on while the user looks at other notes.
function useFiles(load, tell) {
  const [jobs, setJobs] = useState([]), all = useRef([]), busy = useRef(false), stops = useRef(new Map()), show = () => setJobs([...all.current]), put = (id, v) => { all.current = all.current.map(j => j.id === id ? { ...j, ...v } : j); show(); };
  const run = async () => {
    if (busy.current) return; busy.current = true; let j;
    while ((j = all.current.find(j => j.state === 'wait'))) {
      const { id } = j; if (j.file.size > 100e6) { put(id, { state: 'bad', error: 'This file is too big. TideMind reads files up to 100 MB.', file: undefined }); continue; } const stop = new AbortController(); stops.current.set(id, stop); put(id, { state: 'read', step: {} }); const look = setInterval(() => ask('progress?id=' + id).then(step => stops.current.has(id) && put(id, { step }), () => {}), 600);
      try { const q = new URLSearchParams({ id, name: j.name, folder: j.folder, ...(j.mode ? { mode: j.mode } : {}) }), r = await fetch(url('import?' + q), { method: 'POST', headers: { 'content-type': 'application/octet-stream' }, body: j.file, signal: stop.signal }), v = await r.json().catch(() => ({})); if (!r.ok) throw new Error(v.error || 'That did not work. Try again.'); put(id, { state: v.status === 'exists' ? 'ask' : 'done', result: v, file: v.status === 'exists' ? j.file : undefined }); if (v.status === 'added') await load(); }
      catch (e) { put(id, stop.signal.aborted ? { state: 'stopped', file: undefined } : { state: 'bad', error: e instanceof TypeError ? 'DeepSeek Harness does not answer, or the file has moved.' : e.message, file: undefined }); }
      clearInterval(look); stops.current.delete(id);
    }
    busy.current = false;
  };
  return { jobs, add(list, folder) { const other = list.filter(l => l.other).map(l => l.other); if (other.length) tell(`TideMind reads PDF files, Word files and web pages, and TideMind packs. Left out: ${other.slice(0, 3).join(', ')}${other.length > 3 ? ` and ${other.length - 3} more` : ''}`, true); const fresh = list.filter(l => l.file).map(l => ({ id: Math.random().toString(36).slice(2), name: l.file.name, file: l.file, folder: l.dir ? `${folder}/${l.dir}` : folder, state: 'wait' })); all.current = [...fresh, ...all.current]; show(); void run(); return fresh.length; },
    again(id, mode) { put(id, { state: 'wait', mode }); void run(); }, stop(id) { const s = stops.current.get(id); if (s) s.abort(); else put(id, { state: 'stopped', file: undefined }); }, clear() { all.current = all.current.filter(j => ['wait', 'read', 'ask'].includes(j.state)); show(); }, drop(id) { all.current = all.current.filter(j => j.id !== id); show(); } };
}
const pagesText = l => l.length > 6 ? `${l.slice(0, 5).join(', ')} and ${l.length - 5} more` : l.join(', ');
const about = r => [
  r.read?.length && `${r.read.length === r.pages ? 'These pages are' : `Page ${pagesText(r.read)}:`} pictures. Windows read the text, so check important numbers in the original.`,
  r.part?.length && `Not everything could be read on page ${pagesText(r.part)}.`, r.blind?.length && `No text could be read on page ${pagesText(r.blind)}.`, r.lost?.length && `Damaged: page ${pagesText(r.lost)}.`,
  r.right?.length && 'Urdu and Arabic text often loses letters in a PDF. If you have the Word file, add that one instead.', r.pictures > 0 && 'Text inside pictures and charts is not included.', r.hidden > 0 && 'It seems to hold a password, key or card number. TideMind hides that from the AI, but it stands in your note.', r.off > 0 && `Word counts ${many(r.pages + r.off, 'page')}, but it did not mark where each one starts. So a page number can be up to ${r.off} too low.`, r.by === 'contents' && 'The page numbers come from the table of contents. At a heading they are exact, further down they can be a little off.', r.kind === 'Word' && !r.pages && !r.by && 'This Word file holds no page numbers, so the note has none.', r.covered > 0 && 'Text that was hidden on this page was left out. If you need it, open that part in your browser and save the page again.', r.around > 0 && 'Menus and lists of links around the text were left out.', r.built && 'Scripts fill a part of this page when it opens. That part may be missing here.'].filter(Boolean);
function Job({ j, files, open }) {
  const r = j.result, s = j.step ?? {}, go = r?.path && h('div', { className: 'tm-row' }, h(Btn, { onClick: () => open(r.path) }, 'Open the note'));
  return h('div', { className: 'tm-job' }, h('b', null, j.name),
    j.state === 'wait' ? h('div', { className: 'tm-row' }, h('span', { className: 'tm-soft' }, 'Waiting'), h(Btn, { onClick: () => files.stop(j.id) }, 'Leave out'))
    : j.state === 'read' ? h(React.Fragment, null, h('span', { className: 'tm-soft', role: 'status' }, s.total ? `${s.what === 'see' ? 'Reading the picture of page' : 'Reading page'} ${s.n} of ${s.total}` : s.what === 'save' ? 'Saving' : 'Reading'), h('div', { className: 'tm-bar' }, h('i', { style: { width: s.total ? `${s.n / s.total * 100}%` : s.what === 'save' ? '100%' : '6%' } })), h('div', null, h(Btn, { onClick: () => files.stop(j.id) }, 'Stop')))
    : j.state === 'ask' ? h(React.Fragment, null, h('span', { className: 'tm-soft' }, r.yours ? 'You already have a note of your own with this name.' : 'You added another version of this file before.'), h('div', { className: 'tm-row' }, h(Btn, { onClick: () => files.again(j.id, 'replace') }, 'Replace it'), h(Btn, { onClick: () => files.again(j.id, 'both') }, 'Keep both'), h(Btn, { onClick: () => files.drop(j.id) }, 'Leave out')))
    : j.state === 'stopped' ? h('span', { className: 'tm-soft' }, 'Left out. Nothing was saved.') : j.state === 'bad' ? h('span', { className: 'tm-bad' }, j.error)
    : r.status === 'same' ? h(React.Fragment, null, h('span', { className: 'tm-soft' }, 'You already added this file.'), go)
    : h(React.Fragment, null, h('span', { className: 'tm-soft' }, `Added${r.pages ? `: ${many(r.pages, 'page')}` : ''}${r.tables ? `, ${many(r.tables, 'table')}` : ''}${r.parts > 1 ? `. It is one light on the map, with its text in ${r.parts} parts` : ''}`), about(r).map((t, i) => h('span', { key: i, className: 'tm-soft' }, t)), go));
}
function FilesPanel({ files, folder, setFolder, folders, data, open, add, packs, reload, claude }) {
  const pick = useRef(null), rule = data.folders.find(f => f.name === folder.split('/')[0])?.rule ?? 'both', who = { both: 'DeepSeek and Claude may read them. A few lines go to them when a note fits your task, and more when they open it.', deepseek: 'Only DeepSeek may read them.', claude: 'Only Claude may read them.', private: 'No AI may read them. Only you.' }[rule];
  return h(React.Fragment, null, h('h2', null, 'Add files'), h('div', { className: 'tm-drop' }, h('span', null, 'Drop PDF files, Word files and web pages, a whole folder, or a TideMind pack here'), h(Btn, { go: true, onClick: () => pick.current.click() }, 'Choose files'), h('input', { ref: pick, type: 'file', multiple: true, accept: '.pdf,.docx,.docm,.html,.htm,.xhtml,.mht,.mhtml,.zip', hidden: true, onChange: e => { add([...e.target.files].map(file => KNOWN.test(file.name) ? { file, dir: '' } : { other: file.name })); e.target.value = ''; } })),
    h('div', { className: 'tm-row' }, h(Btn, { onClick: claude }, 'Bring in from Claude')),
    packs.list.map(p => h(PackCard, { key: p.id, item: p, drop: () => packs.drop(p.id), reload, open })),
    h('h3', null, 'Save the notes in'), h(Folders, { value: folder, list: folders, change: setFolder }), h('p', { className: 'tm-soft' }, who + ' You can change this in Settings.'), h('p', { className: 'tm-soft' }, 'The files are read on this PC. Your originals stay as they are.'),
    files.jobs.map(j => h(Job, { key: j.id, j, files, open })), files.jobs.some(j => ['done', 'bad', 'stopped'].includes(j.state)) && h('div', null, h(Btn, { onClick: files.clear }, 'Clear the list')));
}
// ---------- sharing a folder, and adding the pack of somebody else ----------
const post = (path, file) => fetch(url(path), { method: 'POST', headers: { 'content-type': 'application/octet-stream' }, body: file }).then(async r => { const v = await r.json().catch(() => ({})); if (!r.ok) throw new Error(v.error || 'That did not work. Try again.'); return v; }, () => { throw new Error('DeepSeek Harness does not answer, or the file has moved.'); });
// How much is in the file: every private detail is one part of the ring, hidden or kept.
function PackRing({ p }) {
  const hidden = p.findings.filter(f => f.hide).length, kept = p.findings.length - hidden, all = Math.max(1, hidden + kept), r = 27, c = 2 * Math.PI * r, part = (from, n, colour) => n > 0 && h('circle', { cx: 34, cy: 34, r, fill: 'none', stroke: colour, strokeWidth: 6, strokeDasharray: `${Math.max(1, n / all * c - (hidden && kept ? 3 : 0))} ${c}`, strokeDashoffset: -from / all * c, transform: 'rotate(-90 34 34)' });
  return h('div', { className: 'tm-gauge' }, h('svg', { width: 68, height: 68, viewBox: '0 0 68 68', 'aria-hidden': true }, h('circle', { cx: 34, cy: 34, r, fill: 'none', stroke: 'var(--over)', strokeWidth: 6 }), part(0, hidden, 'var(--sea)'), part(hidden, kept, 'var(--claude)'), h('text', { x: 34, y: 40, textAnchor: 'middle' }, p.notes.length)),
    h('div', { style: { minWidth: 0 } }, h('b', null, `${many(p.notes.length, 'note')} in the file`), h('div', { className: 'tm-soft' }, h('i', { className: 'tm-dot', style: { background: 'var(--sea)', marginRight: 6 } }), many(hidden, 'private detail') + ' hidden'), h('div', { className: 'tm-soft' }, h('i', { className: 'tm-dot', style: { background: 'var(--claude)', marginRight: 6 } }), `${kept} kept`)));
}
const LEFT = { empty: 'empty', big: 'too long', you: 'left out by you' };
function SharePanel({ data, folders, tell, act, play, first, stamp }) {
  const can = folders.filter(f => !/^(Inbox|Packs)(\/|$)/.test(f) && data.notes.some(n => n.path.startsWith(f + '/'))), [v, setV] = useState({ folder: can.includes(first) ? first : can.find(f => f.startsWith('Projects/')) ?? can[0] ?? '', name: '', about: '', from: '', words: '', leave: [], keep: [] }), [old, setOld] = useState(null), [p, setP] = useState(null), [bad, setBad] = useState(''), [seen, setSeen] = useState(null), [made, setMade] = useState(null), [busy, setBusy] = useState(false), [more, setMore] = useState({});
  const pick = (folder, o = old) => { const k = o?.shared.folders[folder]; setMade(null); setP(null); setMore({}); setV(v => ({ ...v, folder, name: k?.name || folder.split('/').at(-1) || '', about: k?.about ?? '', leave: [], keep: [] })); };
  useEffect(() => { ask('packs').then(o => { setOld(o); if (!old) { setV(v => ({ ...v, from: o.shared.from, words: o.shared.words.join(', ') })); pick(v.folder, o); } }, e => setBad(e.message)); }, [stamp]);
  const body = { folder: v.folder, name: v.name, about: v.about, words: v.words.split(/[,\n]/).map(w => w.trim()).filter(Boolean), leave: v.leave, keep: v.keep }, key = JSON.stringify(body);
  useEffect(() => { if (!old || !v.folder) return; let on = true; const t = setTimeout(() => ask('packlook', body).then(r => { if (on) { setP({ ...r, key }); setBad(''); } }, e => { if (on) { setBad(e.message); setP(null); } }), 250); return () => { on = false; clearTimeout(t); }; }, [key, !!old, stamp]);
  const put = k => e => { setMade(null); setV({ ...v, [k]: e.target.value }); }, flip = (list, id) => { setMade(null); setV({ ...v, [list]: v[list].includes(id) ? v[list].filter(x => x !== id) : [...v[list], id] }); }, top = v.folder.split('/')[0];
  if (seen) return h(React.Fragment, null, h('div', null, h(Btn, { onClick: () => setSeen(null) }, 'Back to sharing')), h('h2', null, seen.title), h('p', { className: 'tm-soft' }, 'This is exactly what the other person gets.'), h(Markdown, { text: seen.body, open: () => {} }), seen.head.source && h('p', { className: 'tm-soft' }, `From: ${seen.head.source}`));
  if (made) return h(React.Fragment, null, h('h2', null, 'Your file is ready'), h('p', null, `${many(made.notes, 'note')}, ${size(made.bytes)}. Nothing was sent. Send the file yourself, for example by email or on a USB stick.`), h('div', { className: 'tm-code' }, made.file), h('div', { className: 'tm-row' }, h(Btn, { go: true, onClick: () => ask('packshow', {}).catch(e => tell(e.message, true)) }, 'Show in folder'), h(Btn, { onClick: () => setMade(null) }, 'Share another folder')), h('p', { className: 'tm-soft' }, 'The other person opens TideMind, clicks Add files and chooses this file. Without TideMind, any text editor or Obsidian can read the notes in it.'));
  const kinds = [...new Set(p?.findings.map(f => f.kind))], warn = !p ? [] : [p.private && 'You set this folder to "Only me". The file holds its notes in plain text.', top === 'Me' && 'This folder is about you.', top === 'Conversations' && 'This folder holds what you said in chats.', p.notes.some(n => data.notes.find(x => x.path === n.from)?.top === 'Documents') && 'These notes hold the full text of documents. Share them only if you are allowed to.', ].filter(Boolean), gone = !p ? [] : [...p.left.filter(l => l.why !== 'you').slice(0, 5).map(l => `${l.title} (${LEFT[l.why]})`), p.pictures > 0 && many(p.pictures, 'picture')].filter(Boolean);
  const card = f => { const soft = f.kind === 'look', id = soft ? '+' + f.id : f.id, tap = want => () => f.hide !== want && flip('keep', id); return h('div', { key: f.id, className: 'tm-card tm-private', 'data-kept': f.hide ? undefined : '' }, h('div', { className: 'tm-row' }, h('b', null, f.value.length > 160 ? f.value.slice(0, 160) + '…' : f.value), f.always ? h('span', { className: 'tm-soft' }, 'Always hidden') : h('div', { className: 'tm-seg', role: 'group', 'aria-label': `${f.name}: ${f.value.slice(0, 60)}` }, h('button', { type: 'button', 'aria-pressed': f.hide, onClick: tap(true) }, 'Hide'), h('button', { type: 'button', 'aria-pressed': !f.hide, onClick: tap(false) }, 'Keep'))), !soft && f.notes[0]?.line && f.notes[0].line !== f.value && h('span', { className: 'tm-soft' }, f.notes[0].line), h('span', { className: 'tm-soft' }, `In ${f.notes.slice(0, 3).map(n => n.title).join(', ')}${f.count > 1 ? `, ${f.count} times` : ''}${f.also ? `. Also as ${f.also.join(' and ')}` : ''}`)); };
  return h(React.Fragment, null, h('h2', null, 'Share a folder'), h('p', { className: 'tm-soft' }, 'TideMind makes one file from a folder of notes. You see what is private first.'),
    !can.length ? h('p', null, 'There are no notes to share yet.') : h(React.Fragment, null, h(Folders, { value: v.folder, list: can, change: f => pick(f), label: 'Folder to share' }), bad && h('p', { className: 'tm-bad', role: 'alert' }, bad),
      !p ? !bad && h('p', { className: 'tm-soft', role: 'status' }, 'Looking for private details') : h(React.Fragment, null, h(PackRing, { p }), warn.map(t => h('p', { key: t, className: 'tm-warn' }, t)), gone.length > 0 && h('p', { className: 'tm-soft' }, `Not in the file: ${gone.join(', ')}.`),
        kinds.map(k => { const list = p.findings.filter(f => f.kind === k), all = more[k] || list.length <= 5; return h('div', { key: k, style: { display: 'grid', gap: 7 } }, h('h3', null, `${list[0].name} (${list.length})`), k === 'look' && h('p', { className: 'tm-soft' }, 'These sentences stay unless you hide them.'), (all ? list : list.slice(0, 4)).map(card), !all && h('div', null, h(Btn, { onClick: () => setMore({ ...more, [k]: true }) }, `Show ${list.length - 4} more`))); }),
        h('p', { className: 'tm-soft' }, 'TideMind finds patterns and can miss something, above all names. Read the notes before you send the file.'),
        h('h3', null, 'Also hide these words'), h('input', { type: 'text', value: v.words, placeholder: 'Names or words, with commas', 'aria-label': 'Also hide these words', onChange: put('words') }),
        h('h3', null, 'Notes in the file'), h('div', { className: 'tm-picks' }, data.notes.filter(n => n.path.startsWith(v.folder + '/')).slice(0, 500).map(n => { const inside = p.notes.find(x => x.from === n.path); return h('div', { key: n.path }, h('label', { className: 'tm-check' }, h('input', { type: 'checkbox', checked: !v.leave.includes(n.path), onChange: () => flip('leave', n.path) }), h('span', null, n.path.slice(v.folder.length + 1).replace(MD, ''))), inside && h('button', { type: 'button', className: 'tm-link', onClick: () => ask('packsee', { ...body, path: n.path }).then(setSeen, e => tell(e.message, true)) }, 'Read')); })),
        h('h3', null, 'Name of the pack'), h('input', { type: 'text', value: v.name, maxLength: 60, 'aria-label': 'Name of the pack', onChange: put('name') }), h('h3', null, 'What is it about? (optional)'), h('input', { type: 'text', value: v.about, maxLength: 400, 'aria-label': 'What is it about', onChange: put('about') }), h('h3', null, 'From (optional)'), h('input', { type: 'text', value: v.from, maxLength: 80, placeholder: 'The other person sees this name', 'aria-label': 'From', onChange: put('from') }),
        h('div', null, h(Btn, { go: true, disabled: busy || !p.notes.length || p.key !== key, onClick: async () => { setBusy(true); try { const r = await ask('packmake', { ...body, from: v.from, sign: p.sign }); setMade(r); play(r.paths); } catch (e) { tell(e.message, true); if (e.code === 'changed') setP(null), setV({ ...v }), ask('packlook', body).then(r => setP({ ...r, key }), () => {}); } setBusy(false); } }, busy ? 'Making the file' : 'Make the file')))),
    old?.list.length > 0 && h('div', { style: { display: 'grid', gap: 8 } }, h('h3', null, 'Packs you added'), old.list.map(k => h('div', { key: k.id, className: 'tm-card' }, h('b', null, k.name), h('span', { className: 'tm-soft' }, [many(k.notes, 'note'), k.from && `from ${k.from}`, `added ${date(k.at)}`, k.mine > 0 && `${k.mine} changed by you`].filter(Boolean).join(', ')), h('label', { className: 'tm-check' }, h('input', { type: 'checkbox', checked: k.open, onChange: e => act('packall', { id: k.id, what: e.target.checked ? 'open' : 'close' }, 'Saved.') }), h('span', null, 'DeepSeek and Claude may read it')), h('div', null, h(Btn, { onClick: () => act('packall', { id: k.id, what: 'remove' }, `"${k.name}" was removed.`, { undo: true }) }, 'Remove'))))));
}
const size = b => b < 1e6 ? `${Math.max(1, Math.round(b / 1e3))} KB` : `${(b / 1e6).toFixed(1)} MB`;
// A pack from somebody else. It is looked at first, and nothing is saved before the button.
function PackCard({ item, drop, reload, open }) {
  const [p, setP] = useState(null), [bad, setBad] = useState(''), [ai, setAi] = useState(true), [note, setNote] = useState(null), [done, setDone] = useState(null), [busy, setBusy] = useState(false);
  useEffect(() => { let on = true; (item.file.size > 25e6 ? Promise.reject(new Error('This file is too big. TideMind adds packs up to 25 MB.')) : post('packin', item.file)).then(v => { if (on) { setP(v); setAi(!v.warn.length); } }, e => on && setBad(e.message)); return () => { on = false; }; }, []);
  const add = async mode => { setBusy(true); try { const r = await ask('packadd', { id: p.sum, mode, open: ai }); setDone(r); if (r.status === 'added') await reload(); } catch (e) { setBad(e.message); } setBusy(false); }, away = h(Btn, { onClick: drop }, 'Leave out');
  if (bad) return h('div', { className: 'tm-job' }, h('b', null, item.file.name), h('span', { className: 'tm-bad', role: 'alert' }, bad), h('div', null, h(Btn, { onClick: drop }, 'Close')));
  if (!p) return h('div', { className: 'tm-job' }, h('b', null, item.file.name), h('span', { className: 'tm-soft', role: 'status' }, 'Looking into the pack'));
  if (done?.status === 'added') return h('div', { className: 'tm-job' }, h('b', null, p.name), h('span', { className: 'tm-soft' }, `Added: ${many(done.notes, 'note')} in ${done.folder}.${done.mine ? ` ${many(done.mine, 'note')} you changed stayed as ${done.mine === 1 ? 'it was' : 'they were'}.` : ''}`), h('div', { className: 'tm-row' }, h(Btn, { onClick: () => open(done.path) }, 'Open the notes'), h(Btn, { onClick: drop }, 'Close')));
  if (done?.status === 'same') return h('div', { className: 'tm-job' }, h('b', null, p.name), h('span', { className: 'tm-soft' }, 'You already added this pack.'), h('div', { className: 'tm-row' }, h(Btn, { onClick: () => open(done.path) }, 'Open the notes'), h(Btn, { onClick: () => add('replace') }, 'Add it again'), away));
  return h('div', { className: 'tm-job' }, h('h3', null, 'A pack from somebody else'), h('b', { style: { fontSize: 17 } }, p.name), h('span', { className: 'tm-soft' }, [many(p.notes.length, 'note'), p.from && `from ${p.from}`, p.made && `made ${date(Date.parse(p.made))}`].filter(Boolean).join(', ')), p.about && h('span', null, p.about),
    p.warn.length > 0 && h('div', { className: 'tm-warn' }, h('b', null, 'Look at these lines first'), h('span', null, 'They read like orders to an AI, or like risky commands.'), p.warn.slice(0, 6).map((w, i) => h('div', { key: i, className: 'tm-was' }, `${w.title}: ${w.line}`)), p.warn.length > 6 && h('span', null, `And ${p.warn.length - 6} more.`)),
    p.hidden > 0 && h('span', { className: 'tm-soft' }, `Hidden text in ${many(p.hidden, 'note')} is left out.`), p.other > 0 && h('span', { className: 'tm-soft' }, `${many(p.other, 'other file')} in the ZIP ${p.other === 1 ? 'is' : 'are'} left out.`),
    h('details', { open: p.notes.length < 6 }, h('summary', null, 'Look into the notes'), h('div', { className: 'tm-talks', style: { marginTop: 6 } }, p.notes.slice(0, 200).map(n => h('button', { key: n.i, type: 'button', 'aria-expanded': note?.i === n.i, onClick: () => note?.i === n.i ? setNote(null) : ask(`packread?id=${p.sum}&i=${n.i}`).then(x => setNote({ ...x, i: n.i }), e => setBad(e.message)) }, n.path)))), note && h('div', { className: 'tm-side-of' }, h('b', null, note.title), h('div', { style: { maxHeight: 300, overflow: 'auto' } }, h(Markdown, { text: note.body.slice(0, 40000), open: () => {} }))),
    h('label', { className: 'tm-check' }, h('input', { type: 'checkbox', checked: ai, onChange: e => setAi(e.target.checked) }), h('span', null, 'DeepSeek and Claude may read it')),
    p.have ? h(React.Fragment, null, h('span', null, `You already have a pack like this: ${p.have.name}${p.have.made ? `, made ${date(Date.parse(p.have.made))}` : ''}.${p.have.mine ? ` Your own changes in ${many(p.have.mine, 'note')} stay.` : ''}`), h('div', { className: 'tm-row' }, h(Btn, { go: true, disabled: busy, onClick: () => add('replace') }, 'Replace it'), h(Btn, { disabled: busy, onClick: () => add('both') }, 'Keep both'), away)) : h('div', { className: 'tm-row' }, h(Btn, { go: true, disabled: busy, onClick: () => add() }, busy ? 'Adding' : 'Add these notes'), away),
    h('span', { className: 'tm-soft' }, 'TideMind cannot check who made a pack. Its notes stay in the folder Packs, and one click removes them.'));
}
// ---------- help from an AI, always with its price first ----------
const cents = d => d * 100 < .1 ? 'less than 0.1 cents' : `${Number((d * 100).toFixed(1))} cents`;
function AskAI({ what, id, label, about, done, tell }) {
  const [price, setPrice] = useState(null), [busy, setBusy] = useState(false); useEffect(() => { setPrice(null); }, [id]);
  if (busy) return h('p', { className: 'tm-soft', role: 'status' }, 'The AI is reading. This can take a few minutes. You can look at other notes.');
  if (!price) return h('div', null, h(Btn, { onClick: () => ask('price?' + new URLSearchParams({ what, key: id ?? '' })).then(setPrice, e => tell(e.message, true)) }, label));
  return h('div', { className: 'tm-card' }, h('span', null, about(price)), h('span', { className: 'tm-soft' }, price.dollars === undefined ? `The price of ${price.model} is not known to TideMind. It reads about ${Math.ceil(price.input / 1000)},000 tokens.` : `It costs about ${cents(price.dollars)} of your DeepSeek credit, and at most ${cents(price.most)}.`),
    h('div', { className: 'tm-row' }, h(Btn, { go: true, onClick: async () => { setBusy(true); try { const r = await ask('think', { what, key: id }); await done(r); } catch (e) { tell(e.message, true); } setBusy(false); setPrice(null); } }, 'Start'), h(Btn, { onClick: () => setPrice(null) }, 'Not now')));
}
// ---------- old chats ----------
const chatFacts = c => [c.app, date(c.at ?? c.last), c.project, c.away && 'archived'].filter(Boolean).join(', ');
function ChatsPanel({ stamp, tell, act, show, first, settings, claude }) {
  const [q, setQ] = useState(first ?? ''), [v, setV] = useState(null), [again, setAgain] = useState(0);
  useEffect(() => { let on = true; const t = setTimeout(() => ask('chats?words=' + encodeURIComponent(q)).then(r => on && setV(r), e => tell(e.message, true)), q ? 180 : 0); return () => { on = false; clearTimeout(t); }; }, [q, stamp, again]);
  useEffect(() => { if (!v?.busy) return; const t = setTimeout(() => setAgain(n => n + 1), 1500); return () => clearTimeout(t); }, [v]);
  const n = v ? Object.values(v.count).reduce((a, b) => a + b, 0) : 0;
  return h(React.Fragment, null, h('h2', null, 'Old chats'), v && !v.can ? h('p', { className: 'tm-soft' }, 'This version of DeepSeek Harness cannot search old chats.') : v && !v.deepseek && !v.claude ? h(React.Fragment, null, h('p', { className: 'tm-soft' }, 'The search of old chats is switched off.'), h('div', null, h(Btn, { onClick: settings }, 'Open Settings'))) : h(React.Fragment, null,
    h('input', { type: 'search', value: q, autoFocus: true, placeholder: 'Search what was said', 'aria-label': 'Search old chats', onChange: e => setQ(e.target.value) }),
    v?.busy && !n && h('p', { className: 'tm-soft', role: 'status' }, 'Reading your old chats for the first time.'),
    v && !v.list.length && !(v.busy && !n) && h('p', { className: 'tm-soft' }, q.trim() ? 'No old chat has these words.' : 'There are no old chats yet.'),
    h('div', { className: 'tm-talks' }, v?.list.map(c => h('button', { key: c.key, type: 'button', onClick: () => show(c.key, c.turn) }, h('b', null, c.title), h('span', { className: 'tm-soft' }, chatFacts(c)), c.line && h('span', { className: 'tm-said' }, c.line)))),
    v && !q && v.older > 0 && n > 0 && h('div', { className: 'tm-card' }, h('span', null, `${many(v.older, 'chat')} ${v.older === 1 ? 'has' : 'have'} no note yet.`), h('span', { className: 'tm-soft' }, `TideMind writes them on this PC. That is free, and one Undo takes them all back.${v.older > 300 ? ' It writes 300 at a time, the newest first.' : ''}`), h('div', null, h(Btn, { onClick: async () => { const r = await act('keep', { all: true }, 'The notes are in Conversations. Very short chats were left out.'); if (r) setAgain(n => n + 1); } }, 'Write notes for them'))),
    v && !v.claude && h('p', { className: 'tm-soft' }, 'Your Claude chats are not included. You can switch them on in Settings.'), v && h('div', null, h(Btn, { onClick: claude }, 'Bring in Claude projects'))));
}
function ChatPanel({ id, turn, back, open, reload, act, tell, goTo, wide, setWide }) {
  const [c, setC] = useState(null), hit = useRef(null), [range, setRange] = useState([0, 0]), load = () => ask('chat?key=' + encodeURIComponent(id)).then(v => { const at = Math.max(0, v.list.findIndex(t => t.n === turn)); setRange([Math.max(0, at - 4), at + 12]); setC(v); }, e => { tell(e.message, true); back(); }); useEffect(() => { setC(null); load(); }, [id]); useEffect(() => { if (c && turn > 1) hit.current?.scrollIntoView({ block: 'start' }); }, [c]);
  if (!c) return h('p', { className: 'tm-soft', role: 'status' }, 'Opening the chat');
  return h(React.Fragment, null, h('div', { className: 'tm-row' }, h(Btn, { onClick: back }, 'All chats'), setWide && h(Btn, { 'aria-pressed': wide, onClick: () => setWide(!wide) }, wide ? 'Normal view' : 'Wide view')),
    h('div', null, h('h2', null, c.title), h('p', { className: 'tm-soft' }, `${chatFacts(c)}, ${many(c.list.length, 'message')}`)),
    h('div', { className: 'tm-row' }, goTo && c.app === 'DeepSeek' && h(Btn, { go: true, onClick: () => { let ok; try { ok = goTo(c.id); } catch {} if (ok !== 'open') tell(ok === 'archived' ? 'This chat is in the archive of DeepSeek Harness. You can still read it here.' : 'DeepSeek Harness does not list this chat any more. You can still read it here.', true); } }, 'Go to this chat'), c.note ? h(Btn, { onClick: () => open(c.note) }, 'Open its note') : h(Btn, { onClick: async () => { const r = await act('keep', { key: c.key }, 'The note is saved in Conversations.'); if (r?.path) open(r.path); } }, 'Write a note')),
    h(AskAI, { what: 'chat', id: c.key, label: c.note ? 'Write a better note with AI' : 'Write the note with AI', tell, about: p => `This sends the chat to ${p.model}, which writes a short note: what you wanted, what was decided and what is still open.${c.app === 'Claude' ? ' This chat was with Claude, so DeepSeek gets to read it.' : ''}`, done: async r => { tell(r.cost === undefined ? 'The note is saved.' : `The note is saved. It cost ${cents(r.cost)}.`); await reload(); open(r.path); } }),
    range[0] > 0 && h('div', null, h(Btn, { onClick: () => setRange([Math.max(0, range[0] - 12), range[1]]) }, `Show ${many(Math.min(12, range[0]), 'earlier message')}`)),
    c.list.slice(...range).map(t => h('div', { key: t.n, className: 'tm-turn', ref: t.n === turn ? hit : undefined, 'data-hit': t.n === turn && c.list.length > 1 ? '' : undefined }, h('div', { className: 'tm-asked' }, t.ask), h(Markdown, { text: t.answer || '*No answer*', open() {} }), t.files.length > 0 && h('p', { className: 'tm-soft' }, `Changed: ${t.files.map(f => f.split(/[\\/]/).at(-1)).join(', ')}`))),
    c.list.length > range[1] && h('div', null, h(Btn, { onClick: () => setRange([range[0], range[1] + 12]) }, `Show ${many(Math.min(12, c.list.length - range[1]), 'later message')}`)));
}
// ---------- projects from Claude Code ----------
const READS = { both: 'Claude and the AI in DeepSeek Harness may read these notes. What they open is sent to their companies.', deepseek: 'Only the AI in DeepSeek Harness may read these notes. What it opens is sent to its company.', claude: 'Only Claude may read these notes.', private: 'No AI may read these notes. Only you.' };
function ClaudeCard({ p, bring, open, act, busy, projects }) {
  const [name, setName] = useState(p.name), [off, setOff] = useState(() => p.files.filter(f => !f.on).map(f => f.key)), was = p.files.filter(f => !f.on).map(f => f.key).join(), changed = off.join() !== was, taken = p.files.filter(f => !off.includes(f.key)).length;
  useEffect(() => { setOff(p.files.filter(f => !f.on).map(f => f.key)); }, [was]);
  const what = [p.count > 0 && many(p.count, 'chat'), taken > 0 && many(taken, 'file')].filter(Boolean).join(' and '), join = !p.note && projects.find(x => x.toLowerCase() === name.trim().toLowerCase()), send = () => bring(p, { name: name.trim() || p.name, leave: off });
  return h('form', { className: 'tm-card', 'data-project': p.id, onSubmit: e => { e.preventDefault(); send(); } },
    p.note ? h('b', null, p.name) : h('label', { style: { display: 'grid', gap: 4 } }, h('span', { className: 'tm-soft' }, 'Name in TideMind'), h('input', { type: 'text', value: name, maxLength: 80, onChange: e => setName(e.target.value) })), join && h('span', null, `You have the project ${join} already. These notes join it.`),
    h('span', { className: 'tm-soft', style: { overflowWrap: 'anywhere' }, title: p.folder }, p.general ? 'What you told Claude for every project' : p.folder ? `Folder ${p.folder.split(/[\\/]/).slice(-2).join('\\')}` : 'The folder is not known', p.last ? `, last chat ${date(p.last)}` : ''),
    p.note && h('span', null, p.stop ? 'In your notes. No longer updated.' : 'In your notes. Kept up to date.'), p.slow && h('span', { className: 'tm-bad' }, 'This folder does not answer. Is it on another drive?'),
    (p.files.length > 0 || p.count > 0) && h('details', null, h('summary', null, what || 'Nothing chosen'), h('div', { className: 'tm-picks', style: { marginTop: 8 } },
      p.files.map(f => h('label', { key: f.key, className: 'tm-check' }, h('input', { type: 'checkbox', disabled: !!f.why, checked: !off.includes(f.key), onChange: e => setOff(o => p.files.map(x => x.key).filter(k => k === f.key ? !e.target.checked : o.includes(k))) }), h('span', null, f.title, h('span', { className: 'tm-soft', style: { display: 'block' } }, f.why === 'too long' ? `${f.key}, too long for a note` : f.memory ? 'Claude remembers this' : f.key)))),
      p.chats.map(c => h('div', { key: c.key }, h('span', null, c.title), h('span', { className: 'tm-soft', style: { whiteSpace: 'nowrap' } }, many(c.turns, 'message')))), p.count > p.chats.length && h('span', { className: 'tm-soft' }, `and ${p.count - p.chats.length} more chats`))),
    p.note && changed && h('span', { className: 'tm-soft' }, 'Notes that are already there stay.'),
    h('div', { className: 'tm-row' }, !p.note ? h('button', { className: 'tm-go', disabled: !!busy || !what }, busy === p.id ? 'Bringing it in\u2026' : 'Bring in') : h(React.Fragment, null, h(Btn, { onClick: () => open(p.note) }, 'Open'), changed && h('button', { className: 'tm-go', disabled: !!busy }, busy === p.id ? 'Saving\u2026' : 'Save the choice'), h(Btn, { disabled: !!busy, onClick: () => act('claudestop', { id: p.id, on: !!p.stop }, p.stop ? 'It is kept up to date again.' : 'It is no longer updated. The notes stay.') }, p.stop ? 'Keep up to date' : 'Stop updating'))));
}
function ClaudePanel({ stamp, tell, act, open, reload }) {
  const [v, setV] = useState(null), [busy, setBusy] = useState(''), [again, setAgain] = useState(0), alive = useRef(true); useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
  useEffect(() => { let on = true; ask('claude').then(r => on && setV(r), e => tell(e.message, true)); return () => { on = false; }; }, [stamp, again]);
  useEffect(() => { if (!v?.busy) return; const t = setTimeout(() => setAgain(n => n + 1), 1500); return () => clearTimeout(t); }, [v]);
  const bring = async (p, more) => { setBusy(p.id); try { const r = await ask('claudein', { id: p.id, ...more }), id = r.changed ? (await ask('changes')).list[0]?.id : undefined, got = [r.chats > 0 && many(r.chats, 'chat'), r.files > 0 && many(r.files, 'file')].filter(Boolean).join(' and '); tell(`${r.name} is in your notes${got ? `, with ${got}` : ''}.${r.hidden ? ` ${r.hidden === 1 ? 'One password or key was' : `${r.hidden} passwords or keys were`} left out.` : ''}`, false, id); await reload(); return true; } catch (e) { tell(e.message, true); return false; } finally { if (alive.current) setBusy(''); } };
  const fresh = v?.list.filter(p => !p.note && (p.count || p.files.some(f => f.on))) ?? [];
  return h(React.Fragment, null, h('h2', null, 'Bring in from Claude'), h('p', null, 'Each project from Claude Code becomes a folder in Projects: its own text files, what Claude remembers about it, and a list of its chats.'),
    !v ? h('p', { className: 'tm-soft', role: 'status' }, 'Looking for your Claude projects') : h(React.Fragment, null,
      !v.chats && v.can && h('div', { className: 'tm-card' }, h('span', null, 'Your Claude chats are not included yet.'), h('span', { className: 'tm-soft' }, 'If you include them, the AI in DeepSeek Harness can find what you told Claude.'), h('div', null, h(Btn, { onClick: () => act('settings', { claudeChats: true }, 'Your Claude chats are included.') }, 'Include my Claude chats'))),
      v.busy && h('p', { className: 'tm-soft', role: 'status' }, 'Still reading your Claude chats. The list can grow.'), !v.list.length && !v.busy && h('p', null, v.found ? 'Your Claude projects have no chats and no text files to bring in.' : 'No Claude Code project was found on this PC. Start one chat in the Code tab of Claude and come back.'),
      fresh.length > 1 && h('p', { className: 'tm-soft' }, 'Check the names first. You can bring in one project at a time, and undo each one.'), v.list.map(p => h(ClaudeCard, { key: p.id, p, bring, open, act, busy, projects: v.projects })),
      v.list.length > 0 && h('p', { className: 'tm-soft' }, READS[v.rules.notes] ?? READS.both, ' You can change this in Settings.'), v.empty > 0 && h('p', { className: 'tm-soft' }, `${many(v.empty, 'more folder')} ${v.empty === 1 ? 'has' : 'have'} nothing to bring in.`),
      h('p', { className: 'tm-soft' }, 'It happens on this PC and is free. Claude\u2019s files stay as they are, and passwords are left out. Chats and Projects from the claude.ai website are not on this PC, so they cannot come in here.')));
}
// ---------- knowledge health ----------
const KINDS = [['conflict', 'Contradictions', 'var(--bad)'], ['double', 'Double notes', '#9d8cff'], ['old', 'Old facts', '#e8a13c'], ['link', 'Links to nowhere', '#5aa9e6'], ['empty', 'Empty notes', '#8a94a0']];
function Gauge({ all, list }) {
  const ill = new Map(); for (const f of list) for (const n of f.notes) if (!ill.has(n.path)) ill.set(n.path, f.kind); const fine = Math.max(0, all - ill.size), r = 30, round = 2 * Math.PI * r, parts = KINDS.map(([k, , c]) => [c, [...ill.values()].filter(v => v === k).length]).filter(p => p[1]); let at = 0;
  const arc = (c, n, i) => { const len = n / Math.max(1, all) * round, gap = parts.length ? Math.min(3, len / 2) : 0, el = h('circle', { key: i, cx: 38, cy: 38, r, style: { stroke: c }, strokeDasharray: `${Math.max(1, len - gap)} ${round}`, strokeDashoffset: -at }); at += len; return el; };
  return h('div', { className: 'tm-gauge' }, h('svg', { width: 76, height: 76, viewBox: '0 0 76 76', role: 'img', 'aria-label': `${fine} of ${all} notes are fine` }, h('g', { transform: 'rotate(-90 38 38)', fill: 'none', strokeWidth: 7 }, fine > 0 && arc('var(--sea)', fine, 'f'), parts.map(([c, n], i) => arc(c, n, i))), h('text', { x: 38, y: 44, textAnchor: 'middle' }, all ? `${Math.floor(fine / all * 100)}%` : '')), h('div', null, h('h2', null, list.length ? `${many(list.length, 'thing')} to look at` : 'Your notes are healthy'), h('p', { className: 'tm-soft' }, `${fine.toLocaleString('en-GB')} of ${many(all, 'note')} are fine`)));
}
function Finding({ f, act, open, play, write }) {
  const colour = KINDS.find(k => k[0] === f.kind)[2], link = n => h('button', { type: 'button', className: 'tm-link', onClick: () => open(n.path) }, plain(n)), fine = text => h(Btn, { onClick: () => act('fine', { id: f.id }, 'It will not be shown again, unless the text changes.') }, text), drop = f.notes.find(n => n.path === f.drop);
  return h('div', { className: 'tm-card tm-find-card', 'data-kind': f.kind, style: { '--k': colour } }, h('b', null, f.why),
    f.kind === 'conflict' ? f.notes.map((n, i) => { const o = 1 - i, plain = !f.rows.some(r => r.table); return h('div', { key: i, className: 'tm-side-of' }, h('span', null, f.rows[i].text), h('span', { className: 'tm-soft' }, link(n), `, ${date(n.changed)}`), plain && h('div', null, h(Btn, { 'aria-label': `"${f.rows[i].text}" is right`, onClick: () => act('correct', { path: f.notes[o].path, version: f.notes[o].version, wrong: f.rows[o].raw, said: f.rows[o].text, right: f.rows[i].text }, `"${f.notes[o].title}" now says the same.`, { undo: true }) }, 'This is right'))); })
    : f.kind === 'double' ? h('span', { className: 'tm-soft' }, link(f.notes[0]), ' and ', link(f.notes[1])) : h(React.Fragment, null, h('span', { className: 'tm-soft' }, link(f.notes[0])), f.kind === 'old' && f.rows.map((r, i) => h('div', { key: i, className: 'tm-was' }, r.text, f.rows.length > 1 && h('span', { className: 'tm-soft', style: { display: 'block' } }, r.why)))),
    h('div', { className: 'tm-row' }, f.kind === 'double' && h(Btn, { onClick: () => act('remove', { path: drop.path }, `"${drop.title}" was removed.`, { undo: true }) }, `Remove "${drop.title.length > 24 ? drop.title.slice(0, 22) + '…' : drop.title}"`), f.kind === 'empty' && h(Btn, { onClick: () => act('remove', { path: f.notes[0].path }, `"${f.notes[0].title}" was removed.`, { undo: true }) }, 'Remove'), f.kind === 'link' && f.rows.length === 1 && h(Btn, { onClick: () => write(f.rows[0].text.split('/').at(-1), f.notes[0].path.split('/').slice(0, -1).join('/')) }, 'Write this note'), f.notes.length > 1 && f.notes[0].path !== f.notes[1].path && h(Btn, { onClick: () => play(f.notes.map(n => n.path)) }, 'Show'), fine(f.notes.length > 1 ? 'Both are fine' : 'It is fine')));
}
function HealthPanel({ all, stamp, act, tell, open, play, write }) {
  const [v, setV] = useState(null), [kind, setKind] = useState(null), load = () => ask('health').then(setV, e => tell(e.message, true)); useEffect(() => { load(); }, [stamp]);
  if (!v) return h('p', { className: 'tm-soft', role: 'status' }, 'Checking your notes'); const list = v.list.filter(f => !kind || f.kind === kind);
  return h(React.Fragment, null, h(Gauge, { all, list: v.list }), v.list.length > 0 && h('div', { className: 'tm-kinds', role: 'group', 'aria-label': 'Show only' }, KINDS.map(([k, t, c]) => { const n = v.list.filter(f => f.kind === k).length; return n > 0 && h('button', { key: k, type: 'button', 'aria-pressed': kind === k, onClick: () => setKind(kind === k ? null : k) }, h('i', { className: 'tm-dot', style: { background: c } }), t, h('b', null, n)); })),
    list.slice(0, 60).map(f => h(Finding, { key: f.id, f, act, open, play, write })), list.length > 60 && h('p', { className: 'tm-soft' }, `And ${list.length - 60} more. They appear when you have looked at these.`),
    h('h3', null, 'Look deeper'), h('p', { className: 'tm-soft' }, 'This check runs on your PC and is free. It compares words. An AI also understands the meaning.'), h(AskAI, { what: 'health', id: '', label: 'Ask an AI to compare them', tell, about: p => `This sends ${many(p.count, 'note')} to ${p.model}. Folders you keep from DeepSeek, your documents and your old chats stay out.`, done: async r => { tell(`${r.found ? `The AI found ${many(r.found, 'possible contradiction')}.` : 'The AI found no contradictions.'}${r.cost === undefined ? '' : ` It cost ${cents(r.cost)}.`}`); await load(); } }),
    v.hidden > 0 && h('p', { className: 'tm-soft' }, `${many(v.hidden, 'thing')} you marked as fine ${v.hidden === 1 ? 'is' : 'are'} not shown. `, h('button', { type: 'button', className: 'tm-link', onClick: () => act('fine', { all: true }, 'All findings are shown again.') }, 'Show again')));
}
const FITS = { worked: 'it works there', changed: 'something changed there since it worked', new: 'not tried there', unknown: 'not tried there', failed: 'it failed there', other: 'that PC has another system' };
const tries = n => { const v = Math.round(n * 10) / 10; return `${v} ${v === 1 ? 'try' : 'tries'}`; };
function SkillCard({ s, act, open, tell, pc }) {
  const k = 'var(--k)', step = (t, on, back) => h('span', { 'data-on': on ? '' : undefined, 'data-back': back ? '' : undefined }, t), v = pc && !pc.here ? s.fits[pc.pc] : s.state, g = s.gain, big = g && Math.max(g.before.tries, g.after.tries), does = (what, done) => h(Btn, { onClick: () => act('skill', { path: s.path, what }, done, { undo: true }) }, { make: 'Make a skill', sleep: 'Let it sleep', wake: 'Wake it up' }[what]);
  return h('div', { className: 'tm-card tm-skill', 'data-dim': s.asleep || ['failed', 'other'].includes(v) ? '' : undefined }, h('div', null, h('button', { type: 'button', className: 'tm-link', style: { fontWeight: 650, textAlign: 'left' }, onClick: () => open(s.path) }, s.title)),
    h('div', { className: 'tm-life', role: 'img', 'aria-label': `This is a ${s.skill ? 'skill' : 'lesson'}${s.shield ? ' with a shield' : ''}.` }, step('Mistake', true), step('Lesson', true), step('Skill', !!s.skill), step('Shield', !!s.shield, s.back)),
    s.back && h('div', { className: 'tm-back' }, `${s.now} right now. The AI hears it ${s.shield === 'access-entry' ? 'at the start of a chat' : 'when a task needs it'}.`),
    h('span', { className: 'tm-soft' }, s.asleep ? `It sleeps: ${s.reason ?? 'it did not help'}. No AI gets it.` : pc && !pc.here ? `${pc.name || 'That PC'}: ${FITS[v]}.` : !s.trouble && !s.worked && !s.failed ? 'TideMind has not counted yet whether it helps.' : s.say), s.failed > 0 && !s.asleep && h('span', { className: 'tm-soft' }, `It worked ${s.worked}\u00d7 and failed ${s.failed}\u00d7 on all computers.`),
    g && h('div', { className: 'tm-gain' }, h('span', null, 'Before'), h('i', { style: { width: `${g.before.tries / big * 100}%`, opacity: .45 } }), h('span', null, tries(g.before.tries)), h('span', null, 'With it'), h('i', { style: { width: `${g.after.tries / big * 100}%` } }), h('span', null, tries(g.after.tries)), h('span', { className: 'tm-soft', style: { gridColumn: '1/-1' } }, `Measured in ${many(g.before.n, 'case')} before and ${g.after.n} with it.`)),
    h('div', { className: 'tm-row' }, !s.skill && !s.asleep && does('make', 'It is a skill now.'), s.asleep ? does('wake', 'It is awake again.') : does('sleep', 'It sleeps now. No AI gets it.'), s.skill && !s.asleep && h(Btn, { title: 'Copy it, then type it in a chat', onClick: () => navigator.clipboard.writeText('/' + s.skill).then(() => tell('Copied. Paste it into a chat.'), () => tell('/' + s.skill)) }, 'Copy its command')));
}
function ThisPC({ here, act }) {
  const [name, setName] = useState(here.name), [more, setMore] = useState(null), places = here.places, set = (b, done = 'Saved.') => act('here', b, done);
  return h(React.Fragment, null, h('div', { className: 'tm-here' }, h('label', null, 'Name of this PC', h('input', { type: 'text', maxLength: 40, value: name, placeholder: 'For example Home PC', onChange: e => setName(e.target.value), onBlur: () => name !== here.name && set({ name }), onKeyDown: e => { if (e.key === 'Enter') e.currentTarget.blur(); } })),
    h('label', null, 'Place', h('select', { value: more === null ? here.at : '+', onChange: e => e.target.value === '+' ? setMore('') : (setMore(null), set({ at: e.target.value })) }, h('option', { value: '' }, 'Anywhere'), places.map(p => h('option', { key: p, value: p }, p)), h('option', { value: '+' }, 'Add a place')))),
    more !== null && h('form', { className: 'tm-row', onSubmit: e => { e.preventDefault(); if (more.trim()) { set({ at: more }); setMore(null); } } }, h('input', { type: 'text', autoFocus: true, maxLength: 40, value: more, 'aria-label': 'New place', placeholder: 'For example Office', onChange: e => setMore(e.target.value) }), h('button', { className: 'tm-go' }, 'Add')),
    h('span', { className: 'tm-soft' }, [here.os, here.app && `app ${here.app}`, here.python && `Python ${here.python}`, here.node && `Node ${here.node}`].filter(Boolean).join(', ') + '. A skill remembers where it worked, so it is not trusted blindly on another PC.'));
}
function SkillsPanel({ v, light, pc, setPc, act, open, tell, settings }) {
  if (!v) return h('p', { className: 'tm-soft', role: 'status' }, 'Looking at your skills'); const back = v.list.filter(s => s.back && !s.asleep), skills = v.list.filter(s => s.skill && !back.includes(s)), lessons = v.list.filter(s => !s.skill && !back.includes(s)), sort = l => [...l].sort((a, b) => !!b.back - !!a.back || !!a.asleep - !!b.asleep || b.worked - a.worked || a.title.localeCompare(b.title)), at = v.pcs.find(p => p.pc === pc), card = s => h(SkillCard, { key: s.path, s, act, open, tell, pc: at }), over = v.mistakes.filter(m => !m.open).length;
  return h('div', { style: { display: 'grid', gap: 12, '--k': light ? LIGHT.Skills : DARK.Skills } }, h('h2', null, 'Skills'), h('p', null, 'When something stops the AI, TideMind remembers what helped. What helped twice becomes a skill.'), !v.on && h('p', null, 'Learning is switched off. ', h('button', { type: 'button', className: 'tm-link', onClick: settings }, 'Open Settings')),
    back.length > 0 && h(React.Fragment, null, h('h3', null, 'Back right now'), sort(back).map(card)),
    h(ThisPC, { key: v.here.name + v.here.at, here: v.here, act }), v.pcs.length > 1 && h('div', { className: 'tm-kinds', role: 'group', 'aria-label': 'Show what fits on' }, v.pcs.map(p => h('button', { key: p.pc, type: 'button', 'aria-pressed': p.pc === pc, onClick: () => setPc(p.pc === pc ? null : p.pc) }, p.name || (p.here ? 'This PC' : 'PC without a name')))),
    (back.length > 0 || skills.length > 0) && h('h3', null, 'Your skills'), skills.length ? sort(skills).slice(0, 60).map(card) : h('p', { className: 'tm-soft' }, 'There is no skill yet. A lesson becomes one by itself, or you press "Make a skill".'), skills.length > 60 && h('p', { className: 'tm-soft' }, `And ${skills.length - 60} more in the folder Skills.`),
    v.packs.length > 0 && h(React.Fragment, null, h('h3', null, 'From packs'), h('p', { className: 'tm-soft' }, 'Other people wrote these. Read one before you use it. It sleeps until then.'), v.packs.map(p => h('div', { className: 'tm-card', key: p.path }, h('div', null, h('button', { type: 'button', className: 'tm-link', onClick: () => open(p.path) }, p.title), h('span', { className: 'tm-soft' }, ` from ${p.pack}`)), h('div', null, h(Btn, { onClick: () => act('skill', { path: p.path, what: 'adopt' }, 'It is one of your skills now, without proof.', { undo: true }) }, 'Use it'))))),
    lessons.length > 0 && h(React.Fragment, null, h('h3', null, 'Lessons'), sort(lessons).slice(0, 40).map(card), lessons.length > 40 && h('p', { className: 'tm-soft' }, `And ${lessons.length - 40} more in the folder Lessons.`)),
    h('h3', null, 'What stopped the AI'), v.mistakes.length ? h('details', null, h('summary', null, `${many(v.mistakes.length, 'trouble')}, ${over} solved`), h('div', { style: { display: 'grid', gap: 8, marginTop: 8 } }, v.mistakes.slice(0, 40).map(m => h('div', { key: m.key, className: 'tm-was' }, h('b', null, m.name[0].toUpperCase() + m.name.slice(1)), h('span', { className: 'tm-soft', style: { display: 'block' } }, `${tries(m.tries)} in ${many(m.chats, 'chat')}, ${m.open ? 'not solved yet' : 'works again'}, ${ago(m.last)}`), h('span', { style: { display: 'block', overflowWrap: 'anywhere' } }, m.line))), h('div', null, h(Btn, { onClick: () => act('forget', {}, 'TideMind forgot them. Your lessons and skills stay.') }, 'Forget them')))) : h('p', { className: 'tm-soft' }, 'Nothing so far. Only the error line is kept, on this PC, without your file names.'));
}
function InboxCard({ item, folders, act }) {
  const [folder, setFolder] = useState(item.folder), [body, setBody] = useState(item.body), [edit, setEdit] = useState(false), same = folder === item.folder && item.old !== undefined;
  const yes = both => act('decide', { path: item.path, yes: true, folder, body: body === item.body ? undefined : body, version: item.version, both }, `"${item.title}" is saved.`);
  return h('div', { className: 'tm-card' }, h('b', null, item.title), h('span', { className: 'tm-soft' }, `${item.by ? `From ${item.by}, ` : ''}${date(item.added)}${item.source ? `, from ${item.source}` : ''}. ${item.why ?? ''}`), edit ? h('textarea', { value: body, 'aria-label': 'Text', onChange: e => setBody(e.target.value) }) : h(Markdown, { text: body, open() {} }),
    same && h('div', null, h('span', { className: 'tm-soft' }, item.changed ? 'The note now says:' : 'It would replace:'), h('div', { className: 'tm-was' }, item.old)), h(Folders, { value: folder, list: folders, change: setFolder }),
    h('div', { className: 'tm-row' }, h(Btn, { go: true, onClick: () => yes(false) }, same ? 'Replace' : 'Approve'), same && h(Btn, { onClick: () => yes(true) }, 'Keep both'), !edit && h(Btn, { onClick: () => setEdit(true) }, 'Edit'), h(Btn, { onClick: () => act('decide', { path: item.path, yes: false, version: item.version }, `"${item.title}" was declined.`, { undo: true }) }, 'Decline')));
}
// If one panel has a problem, only this panel says so. The rest of the page stays.
class Guard extends React.Component {
  constructor(props) { super(props); this.state = { bad: false }; }
  static getDerivedStateFromError() { return { bad: true }; }
  componentDidCatch(e) { console.error('TideMind: a panel had a problem.', e); }
  render() { return this.state.bad ? h(React.Fragment, null, h('h2', null, 'This part cannot be shown'), h('p', null, 'Your notes are safe. Try again, or open another page of TideMind.'), h('div', null, h(Btn, { onClick: () => this.setState({ bad: false }) }, 'Try again'))) : this.props.children; }
}
function List({ path, stamp, empty, title, children, tell }) { const [list, setList] = useState(null); useEffect(() => { let on = true; ask(path).then(v => on && setList(v.list), e => tell(e.message, true)); return () => { on = false; }; }, [path, stamp]); return h(React.Fragment, null, h('h2', null, title), list && !list.length && h('p', { className: 'tm-soft' }, empty), list?.map(children)); }
const DID = { renamed: 'renamed', relinked: 'changed', added: 'added', changed: 'changed', removed: 'removed', moved: 'moved', accepted: 'approved', declined: 'declined', suggested: 'suggested', restored: 'restored' };
function Claude({ data, act, tell, claude }) {
  const [busy, setBusy] = useState(false), on = data.link === 'on'; const go = async want => { setBusy(true); await act('connect', { on: want }, want ? 'Connected. Start a new Claude chat to use it.' : 'Disconnected.'); setBusy(false); };
  const says = { on: data.claude ? `Connected. Claude last used your notes ${ago(data.claude)}.` : 'Connected. Start a new Claude chat. It can read your notes from then on.', old: 'The connection is out of date, because a file has moved. Connect again to repair it.', off: 'One click is enough. You need no terminal.', 'no-claude': 'Claude Code was not found on this PC. Open Claude, start one chat in its Code tab, and come back.', other: 'Claude already has another connection with the name tidemind. TideMind leaves it as it is.', broken: "Claude's settings file cannot be read, so TideMind leaves it as it is." };
  return h(React.Fragment, null, h('h3', null, 'Connect Claude Code'), h('p', { role: 'status' }, says[data.link] ?? says.off), h('p', { className: 'tm-soft' }, 'Claude can then read your notes and search your old chats, as far as the rules above allow. This adds one entry to Claude\u2019s settings on this PC and changes nothing else there.'),
    h('div', { className: 'tm-row' }, ['off', 'old'].includes(data.link) && h(Btn, { go: true, disabled: busy, onClick: () => go(true) }, busy ? 'Connecting\u2026' : data.link === 'old' ? 'Connect again' : 'Connect Claude'), (on || data.link === 'old') && h(Btn, { disabled: busy, onClick: () => go(false) }, 'Disconnect'), h(Btn, { onClick: claude }, 'Bring in Claude projects')),
    h('details', null, h('summary', null, 'Connect another program'), h('p', { className: 'tm-soft' }, 'For programs that support MCP servers. Paste this into the MCP settings of the program. It gets the same rights as Claude.'), h('div', { className: 'tm-code', style: { whiteSpace: 'pre-wrap' } }, data.byHand), h('div', { style: { marginTop: 8 } }, h(Btn, { onClick: () => navigator.clipboard.writeText(data.byHand).then(() => tell('Copied.'), () => tell('Copying did not work. Select the text instead.', true)) }, 'Copy'))));
}
function Settings({ data, act, tell, reload, claude, hidden }) {
  const [sent, setSent] = useState(null), [folder, setFolder] = useState(data.folder); useEffect(() => { ask('sent').then(setSent, () => {}); }, [data]);
  const flip = (k, text, more) => h('label', { className: 'tm-check tm-switch' }, h('input', { type: 'checkbox', checked: data[k], onChange: e => act('settings', { [k]: e.target.checked }, 'Saved.') }), h('span', null, text, h('span', { className: 'tm-soft', style: { display: 'block' } }, more)));
  return h(React.Fragment, null, h('h2', null, 'Settings'),
    h('h3', null, 'Saving'), flip('self', 'Let TideMind manage the notes itself', 'Notes are saved without asking. In Me and Preferences only your own sentences are saved. You see everything under Changes and can undo it.'),
    h('h3', null, 'What DeepSeek gets'), flip('start', 'Tell it who I am at the start of a chat', 'Your notes in Me and Preferences, once per chat.'), flip('fit', 'Give it notes that fit a new task', 'Up to three lessons, three other notes and two old chats.'),
    data.start && sent && h('details', null, h('summary', null, sent.text ? `See the start text (about ${Math.round(sent.text.length / 40) * 10} tokens)` : 'Nothing is sent yet'), h('div', { className: 'tm-was', style: { marginTop: 8 } }, sent.text || 'Write a note in Me or Preferences first.')),
    flip('learn', 'Learn from what stops it', 'TideMind remembers errors and what helped, on this PC and for free. At most 300 tokens per chat go to the AI.'),
    h('h3', null, 'Old chats'), flip('chats', 'Search my DeepSeek chats', 'They are read on this PC. Passwords and keys are left out.'), flip('claudeChats', 'Search my Claude chats too', 'Then DeepSeek can find what you told Claude. What it opens is sent to DeepSeek.'), flip('keep', 'Write a short note for each finished chat', 'Made on this PC from the words of the chat, for free. It lands in Conversations.'),
    h('h3', null, 'Keywords on the map'), flip('words', 'Connect notes by their keywords', 'Found on this PC, without any AI. Write #keyword in a note to add your own.'),
    hidden.length > 0 && h('details', null, h('summary', null, `${many(hidden.length, 'hidden keyword')}`), h('div', { className: 'tm-words', style: { marginTop: 8 } }, hidden.map(w => h('button', { key: w.key, type: 'button', title: 'Show it again', onClick: () => act('keyword', { key: w.key, name: w.name }, `"${w.name}" is shown again.`) }, w.name))), hidden.length > 1 && h('div', { style: { marginTop: 8 } }, h(Btn, { onClick: () => act('keyword', { all: true }, 'All keywords are shown again.') }, 'Show all again'))),
    h('h3', null, 'Who may read each folder'), h('div', { className: 'tm-share' }, data.folders.map(f => h(React.Fragment, { key: f.name }, h('span', null, f.name), h('select', { value: f.rule, 'aria-label': `Who may read ${f.name}`, onChange: e => act('rule', { folder: f.name, rule: e.target.value }, 'Saved.') }, [['both', 'Both'], ['deepseek', 'DeepSeek Harness only'], ['claude', 'Claude only'], ['private', 'Only me']].map(([v, t]) => h('option', { key: v, value: v }, t)))))),
    h('p', { className: 'tm-soft' }, 'The rule for Conversations also decides who may search your old chats.'), h('p', { className: 'tm-soft' }, 'DeepSeek Harness means the AI model you chose there, also if it is from another company. Notes an AI reads are sent to its company. These rules bind TideMind. An AI that may read files on your PC could still open the folder itself.'),
    h(Claude, { data, act, tell, claude }),
    h('h3', null, 'Notes folder'), h('form', { style: { display: 'grid', gap: 8 }, onSubmit: async e => { e.preventDefault(); if (await act('folder', { folder }, 'TideMind uses this folder now. No files were moved.')) reload(); } }, h('input', { type: 'text', value: folder, 'aria-label': 'Notes folder', onChange: e => setFolder(e.target.value) }), h('div', null, h('button', { className: 'tm-btn', disabled: folder === data.folder }, 'Use this folder'))));
}
function Start({ data, act }) {
  const [folder, setFolder] = useState(data.suggested), [bad, setBad] = useState('');
  return h('div', { className: 'tm-start' }, h('form', { onSubmit: async e => { e.preventDefault(); setBad(''); try { await ask('folder', { folder }); act(); } catch (x) { setBad(x.message); } } }, h('h1', null, 'One memory for DeepSeek and Claude'), h('p', null, 'TideMind keeps your preferences, projects, decisions and lessons as plain Markdown files in a folder on this PC. You can open the same folder in Obsidian.'), h('label', { style: { display: 'grid', gap: 6 } }, h('span', { className: 'tm-soft' }, 'Notes folder'), h('input', { type: 'text', value: folder, onChange: e => setFolder(e.target.value), 'aria-invalid': !!bad })), bad && h('p', { role: 'alert', style: { color: 'var(--bad)' } }, bad), h('p', { className: 'tm-soft' }, 'Notes an AI reads are sent to its company. You can keep any folder to yourself.'), h('div', null, h('button', { className: 'tm-go' }, 'Create my notes folder'))));
}

// ---------- the page ----------
function Page({ goTo }) {
  const box = useRef(null), cv = useRef(null), sphere = useRef(null), tip = useRef(null), last = useRef(null), told = useRef(0);
  const [data, setData] = useState(null), [bad, setBad] = useState(''), [size, setSize] = useState('wide'), [light, setLight] = useState(false), [panel, setPanel] = useState('note'), [path, setPath] = useState(null), [note, setNote] = useState(null), [only, setOnly] = useState(null), [q, setQ] = useState(''), [hits, setHits] = useState(null), [until, setUntil] = useState(null), [say, setSay] = useState(null), [stamp, setStamp] = useState(0), [words, setWords] = useState({ list: [], hidden: [] }), [word, setWord] = useState(null), [reach, setReach] = useState(0), [skills, setSkills] = useState(null), [pc, setPc] = useState(null);
  const tell = useCallback((text, isBad, undo) => { const n = ++told.current; setSay({ text, bad: isBad, undo }); setTimeout(() => told.current === n && setSay(null), isBad || undo ? 9000 : 3500); }, []);
  const load = useCallback(async () => { try { const d = await ask('state'); setData(d); setBad(''); setStamp(s => s + 1); } catch (e) { setBad(e.message); } }, []); useEffect(() => { load(); }, [load]);
  const act = useCallback(async (what, body, done, { undo, close } = {}) => { try { const r = await ask(what, body); let id; if (typeof undo === 'function' ? undo(r) : undo) id = (await ask('changes')).list[0]?.id; if (close) { setPath(null); setNote(null); } tell(typeof done === 'function' ? done(r) : done, false, id); await load(); return r; } catch (e) { tell(e.message, true); return undefined; } }, [load, tell]);
  const files = useFiles(load, tell), [to, setTo] = useState('Documents'), [over, setOver] = useState(false), [wide, setWide] = useState(false), depth = useRef(0), [chat, setChat] = useState(null), [talks, setTalks] = useState([]), [named, setNamed] = useState(null), [sent, setSent] = useState([]);
  // Packs are looked at first. Other files are read at once.
  const take = list => { const zips = list.filter(l => l.file && ZIP.test(l.file.name)).slice(0, 5); if (zips.length) setSent(s => [...zips.map(z => ({ id: Math.random().toString(36).slice(2), file: z.file })), ...s]); return files.add(list.filter(l => !l.file || !ZIP.test(l.file.name)), to) + zips.length; };
  const showChat = useCallback((key, turn) => { setHits(null); setChat({ key, turn }); setPanel('chats'); }, []);
  const things = useMemo(() => fold(data?.notes ?? []), [data]), ready = !!data?.folder, tops = useMemo(() => data?.folders?.map(f => f.name) ?? [], [data]), shown = data?.words === false ? NONE : words.list, look = t => colour(t, light, tops), folders = useMemo(() => [...new Set([...tops, ...(data?.notes ?? []).map(n => n.path.split('/').slice(0, -1).join('/')).filter(Boolean)])], [data, tops]);
  useEffect(() => { const el = box.current; if (!el) return; const see = () => { const w = el.clientWidth; setSize(w < 780 ? 'narrow' : w < 1020 ? 'mid' : 'wide'); const m = getComputedStyle(el.parentElement ?? el).color.match(/[\d.]+/g)?.map(Number); if (m) setLight(m[0] * .3 + m[1] * .6 + m[2] * .1 < 128); }; see(); const o = new ResizeObserver(see); o.observe(el); const t = new MutationObserver(see); for (const e of [document.documentElement, document.body]) t.observe(e, { attributes: true }); return () => { o.disconnect(); t.disconnect(); }; }, []);
  // The keywords come after the notes, so that the page never waits for them.
  useEffect(() => { if (!data?.folder) return; let on = true; ask('keywords').then(v => on && setWords(v), () => {}); return () => { on = false; }; }, [data]);
  // How well each skill is proven, for its light on the map. With a computer chosen, what does not fit there goes dark.
  useEffect(() => { if (!data?.folder) return; let on = true; ask('skills').then(v => on && setSkills(v), () => {}); return () => { on = false; }; }, [data]);
  useEffect(() => { sphere.current?.marks(new Map((skills?.list ?? []).map(s => [s.path, { power: s.skill ? Math.min(1, .25 + s.worked / 8) : Math.min(.4, s.worked / 8), shield: !!s.shield, back: s.back, dark: s.asleep || pc && ['failed', 'other'].includes(s.fits[pc]) || pc && !skills.pcs.find(p => p.pc === pc)?.here && s.fits[pc] !== 'worked' }]))); }, [skills, pc, things, ready]);
  useEffect(() => { sphere.current?.lead(panel === 'skills' ? 'Skills' : null); }, [panel, ready]);
  const showWord = useCallback(key => { setHits(null); setChat(null); setPath(null); setNote(null); setWord(key); setPanel('word'); sphere.current?.select(KEY + key); }, []);
  const choose = useCallback((p, name) => { setHits(null); setChat(null); if (p?.startsWith(KEY)) return showWord(p.slice(KEY.length)); setPanel(v => v === 'word' ? 'note' : v); if (!p) { setPath(null); setNote(null); sphere.current?.select(null); return; } const list = data?.notes ?? [], n = name ? note?.links.find(v => v.path.replace(MD, '').toLowerCase() === p.toLowerCase() || v.title.toLowerCase() === p.split('/').at(-1).toLowerCase()) ?? list.find(v => v.path.replace(MD, '').toLowerCase() === p.toLowerCase()) ?? list.find(v => v.title.toLowerCase() === p.split('/').at(-1).toLowerCase()) : { path: p }; if (!n) return tell(`There is no note called "${p}" yet.`, true); setPath(n.path); setPanel('note'); sphere.current?.select(n.path); }, [data, note, tell]);
  const latest = useRef(choose); latest.current = choose;
  useEffect(() => { if (!ready || !cv.current) return; const s = sphere.current = makeSphere(cv.current, { pick: p => latest.current(p), hover: v => { const t = tip.current; if (!t) return; t.style.display = v ? 'block' : 'none'; if (v) { t.textContent = v.title; t.style.left = `${v.x + 14}px`; t.style.top = `${v.y + 12}px`; } } }); cv.current.tidemind = s; return () => { s.stop(); sphere.current = null; }; }, [ready]);
  useEffect(() => { sphere.current?.room(size === 'narrow' ? { l: 0, r: 0, t: 0, b: 0 } : size === 'mid' ? { l: 192, r: 286, t: 62, b: 86 } : { l: 234, r: 334, t: 62, b: 86 }); }, [size, ready]);
  useEffect(() => { if (ready) sphere.current?.set(things, tops, light, shown.map(w => ({ key: w.key, name: w.name, on: w.on.map(o => o.path) }))); }, [things, light, ready, shown]);
  useEffect(() => { sphere.current?.only(only); }, [only]); useEffect(() => { sphere.current?.reach(reach); }, [reach, ready]); useEffect(() => { sphere.current?.until(until ?? Infinity); }, [until]);
  useEffect(() => { if (!path) return; let on = true; ask('note?path=' + encodeURIComponent(path)).then(n => { if (on) setNote(n); }, e => { if (on) { setNote(null); setPath(null); if (e.code !== 'none') tell(e.message, true); } }); return () => { on = false; }; }, [path, stamp]);
  // A new use by DeepSeek or Claude lights up by itself.
  const signed = useRef(null), uses = data?.uses ?? []; useEffect(() => { if (!ready) return; last.current ??= uses[0]?.at ?? 0; const t = setInterval(async () => { if (document.hidden) return; try { const v = await ask('uses'), top = v.uses[0]; if (top && top.at > last.current) { last.current = top.at; await load(); sphere.current?.play(top.paths, top.who); } else if (v.sign !== signed.current) { const first = signed.current === null; signed.current = v.sign; if (!first) await load(); } } catch {} }, 5000); return () => clearInterval(t); }, [ready]);
  useEffect(() => { if (!q.trim()) { setHits(null); return; } let on = true; const t = setTimeout(() => { ask('find?words=' + encodeURIComponent(q)).then(v => on && setHits(v.list), () => {}); ask('chats?words=' + encodeURIComponent(q)).then(v => on && setTalks(v.list.slice(0, 4)), () => on && setTalks([])); }, 160); return () => { on = false; clearTimeout(t); }; }, [q]);
  // Files that are dropped anywhere on this page belong to it, not to the chat.
  const own = f => e => { if (![...e.dataTransfer?.types ?? []].includes('Files')) return; e.preventDefault(); e.stopPropagation(); f(e); }, drop = !ready ? {} : { onDragEnter: own(() => { depth.current++; setOver(true); }), onDragOver: own(e => { e.dataTransfer.dropEffect = 'copy'; }), onDragLeave: own(() => { if (--depth.current <= 0) { depth.current = 0; setOver(false); } }), onDrop: own(async e => { depth.current = 0; setOver(false); setPanel('files'); const list = await dropped(e.dataTransfer.items); if (!take(list) && !list.length) tell('There are no PDF or Word files in it.', true); }) };
  // The edge of a panel lights up near the pointer, as if the storm shone on it.
  const calm = useMemo(() => matchMedia('(prefers-reduced-motion: reduce)').matches, []), beam = useRef(0), shine = e => { if (calm || beam.current || e.pointerType === 'touch') return; const { clientX: x, clientY: y } = e; beam.current = requestAnimationFrame(() => { beam.current = 0; for (const p of box.current?.querySelectorAll('.tm-plate') ?? []) { const r = p.getBoundingClientRect(), near = x > r.left - 260 && x < r.right + 260 && y > r.top - 260 && y < r.bottom + 260; if (!near && !p.dataset.lit) continue; if (near) p.dataset.lit = '1'; else delete p.dataset.lit; p.style.setProperty('--mx', near ? `${Math.round(x - r.left)}px` : '-999px'); p.style.setProperty('--my', near ? `${Math.round(y - r.top)}px` : '-999px'); } }); };
  const main = body => h('div', { className: 'tidemind', ...drop, ref: box, 'data-size': size, 'data-light': light ? '' : undefined, 'data-calm': calm ? '' : undefined, onPointerMove: shine }, body);
  if (!data) return main(bad && h('div', { className: 'tm-start' }, h('form', { onSubmit: e => { e.preventDefault(); load(); } }, h('h1', null, 'Your notes cannot be opened'), h('p', null, bad), h('p', { className: 'tm-soft' }, 'If the folder is on a USB stick or another drive, connect it first.'), h('div', { className: 'tm-row' }, h('button', { className: 'tm-go' }, 'Try again'), h(Btn, { onClick: () => setData({ folder: null, suggested: '' }) }, 'Choose another folder')))));
  if (!ready) return main(h(Start, { data, act: load }));
  const from = Math.min(...data.notes.map(n => n.added), Date.now()), days = Math.floor((Date.now() - from) / 864e5), at = until === null ? days : Math.floor((until - from) / 864e5), mine = things.find(n => n.parts.some(p => p.path === path)) ?? things.find(n => n.path === path && n.parts.length), live = things.filter(n => n.added <= (until ?? Infinity)), use = uses[0], tab = (id, text, n, cls, word = 'waiting') => h('button', { type: 'button', className: cls, 'aria-pressed': panel === id, onClick: () => { setChat(null); setNamed(null); setPanel(panel === id ? 'note' : id); } }, text, n > 0 && h('b', { 'aria-label': `${n} ${word}` }, n));
  const count = new Map(); for (const n of live) count.set(n.top, (count.get(n.top) ?? 0) + 1);
  const asked = q.trim().toLowerCase(), named2 = asked.length > 1 ? shown.filter(w => w.name.toLowerCase().includes(asked)).slice(0, 4) : [];
  const sub = n => n.path.split('/').slice(1, -1).join(' / '), top = Math.max(1, ...count.values());
  return main(h(React.Fragment, null,
    h('header', { className: 'tm-top' }, h('h1', null, 'TideMind'), h('div', { className: 'tm-find' }, h('input', { type: 'search', value: q, placeholder: size === 'mid' ? 'Search' : 'Search notes and old chats', 'aria-label': 'Search notes and old chats', onChange: e => setQ(e.target.value), onKeyDown: e => { if (e.key === 'Enter' && hits?.[0]) choose(hits[0].path); if (e.key === 'Escape') { setQ(''); setHits(null); } } }), hits && h('div', { className: 'tm-hits' }, named2.length > 0 && h('div', { className: 'tm-words' }, named2.map(w => h('button', { key: w.key, type: 'button', onClick: () => showWord(w.key) }, w.name))), hits.length ? hits.map(x => h('button', { key: x.path, type: 'button', onClick: () => choose(x.path) }, h('i', { className: 'tm-dot', style: { background: look(x.top), marginRight: 8 } }), x.name, h('small', null, x.page && !/, page/.test(x.name) ? `Page ${x.page}: ` : '', x.line))) : !talks.length && !named2.length && h('p', { className: 'tm-soft', style: { padding: '7px 10px' } }, 'Nothing found. Try another word.'), talks.length > 0 && h('h3', null, 'Old chats'), talks.map(c => h('button', { key: c.key, type: 'button', onClick: () => showChat(c.key, c.turn) }, c.title, h('small', null, `${chatFacts(c)}: ${c.line}`))))),
      h('div', { className: 'tm-tabs' }, tab('new', 'New note'), tab('files', 'Add files', files.jobs.filter(j => ['wait', 'read', 'ask'].includes(j.state)).length), tab('share', 'Share'), tab('chats', 'Chats'), tab('links', 'Links'), tab('skills', 'Skills', skills?.list.filter(s => s.back && !s.asleep).length ?? 0, undefined, 'troubles are back'), tab('health', 'Health', data.ill, undefined, 'things to look at'), (!data.self || data.waiting > 0 || panel === 'inbox') && tab('inbox', 'Inbox', data.waiting), tab('changes', 'Changes'), tab('settings', 'Settings'))),
    h('div', { className: 'tm-stage' }, h('canvas', { ref: cv, role: 'img', 'aria-label': `Your ${many(things.length, 'note')} as a turning sphere. All notes are also in the folder list.` }), h('div', { className: 'tm-tip', ref: tip })),
    h('nav', { className: 'tm-plate tm-tree', 'aria-label': 'Folders' }, tops.map(f => { const on = only === f || note?.top === f; return h('div', { key: f }, h('button', { type: 'button', 'aria-pressed': only === f, style: { '--k': look(f), '--w': `${(count.get(f) ?? 0) / top * 100}%` }, onClick: () => setOnly(only === f ? null : f) }, h('i', { className: 'tm-dot', style: { background: look(f) } }), h('span', null, f), h('span', { className: 'tm-n' }, count.get(f) ?? 0)), on && h('ul', null, live.filter(n => n.top === f).sort((a, b) => f === 'Conversations' ? b.path.localeCompare(a.path) : sub(a).localeCompare(sub(b)) || a.title.localeCompare(b.title)).slice(0, 200).map((n, i, all) => h('li', { key: n.path }, sub(n) && (!i || sub(all[i - 1]) !== sub(n)) && h('b', { className: 'tm-sub' }, sub(n)), h('button', { type: 'button', 'aria-current': n.path === path || n === mine, title: plain(n), onClick: () => choose(n.path) }, h('span', null, plain(n)), n.parts.length > 0 && h('span', { className: 'tm-n' }, n.pages ? many(n.pages, 'page') : many(n.parts.length, 'part')), dayOf(n) && h('span', { className: 'tm-n' }, short(dayOf(n)))))))); })),
    h('div', { className: 'tm-pick' }, h('select', { value: only ?? '', 'aria-label': 'Folder', onChange: e => setOnly(e.target.value || null) }, h('option', { value: '' }, 'All folders'), tops.map(f => h('option', { key: f, value: f }, `${f} (${count.get(f) ?? 0})`)))),
    h('aside', { className: 'tm-plate tm-side', 'aria-label': 'Details', 'data-wide': wide && (panel === 'note' && note?.body.length > 1200 || panel === 'chats' && chat) ? '' : undefined },
      h(Guard, { key: panel + (chat?.key ?? '') + (panel === 'note' ? path : '') }, panel === 'word' ? h(WordPanel, { word: shown.find(w => w.key === word), words: shown, showWord, reach, setReach, things, look, open: choose, act, close: () => { setPanel('note'); sphere.current?.select(null); } }) : panel === 'links' ? h(LinksPanel, { words: shown, hidden: words.hidden, off: data.words === false, stamp, act, open: choose, showWord }) : panel === 'files' ? h(FilesPanel, { files, folder: to, setFolder: setTo, folders: folders.filter(f => !/^Packs(\/|$)/.test(f)), data, add: take, reload: load, claude: () => setPanel('claude'), packs: { list: sent, drop: id => setSent(s => s.filter(p => p.id !== id)) }, open: p => { setPanel('note'); choose(p); } }) : panel === 'share' ? h(SharePanel, { data, folders, tell, act, stamp, first: note?.path.split('/').slice(0, -1).join('/') ?? only, play: p => { setUntil(null); setOnly(null); sphere.current?.play(p, 'Claude'); } }) : panel === 'new' ? h(NewPanel, { key: named?.title, folders, act, open: choose, first: only ?? undefined, named, notes: data.notes, words: shown }) : panel === 'chats' ? chat ? h(ChatPanel, { id: chat.key, turn: chat.turn, back: () => setChat(null), open: choose, reload: load, act, tell, goTo, wide, setWide: size === 'narrow' ? undefined : setWide }) : h(ChatsPanel, { stamp, tell, act, show: showChat, settings: () => setPanel('settings'), claude: () => setPanel('claude') }) : panel === 'claude' ? h(ClaudePanel, { stamp, tell, act, open: choose, reload: load }) : panel === 'skills' ? h(SkillsPanel, { v: skills, light, pc, setPc, act, tell, open: choose, settings: () => setPanel('settings') }) : panel === 'health' ? h(HealthPanel, { all: things.length, stamp, act, tell, open: choose, play: p => { setUntil(null); setOnly(null); sphere.current?.play(p, 'Claude'); }, write: (title, folder) => { setNamed({ title, folder }); setPanel('new'); } }) : panel === 'inbox' ? h(List, { key: 'inbox', path: 'inbox', stamp, tell, title: 'Inbox', empty: data.self ? 'Nothing is waiting. TideMind manages the notes itself. See Changes for what it did.' : 'Nothing is waiting. Notes that are not in your own words appear here first.' }, i => h(InboxCard, { key: i.path + i.version, item: i, folders, act }))
      : panel === 'changes' ? h(List, { key: 'changes', path: 'changes', stamp, tell, title: 'Changes', empty: 'No changes yet.' }, c => h('div', { className: 'tm-card', key: c.id }, h('span', null, h('b', null, c.pack ?? c.project ?? (c.word ? `Keyword "${c.word}"` : c.path.split('/').at(-1).replace(MD, ''))), c.word ? ` got its name, in ${many((c.parts ?? 0) + 1, 'note')}` : c.linked ? c.parts ? ` and ${c.parts} more: ${many(c.linked, 'link')} added by you` : ` got ${many(c.linked, 'link')}, added by you` : c.renamed ? ` was "${c.renamed.split('/').at(-1).replace(MD, '')}" before${c.links ? `. Links in ${many(c.links, 'note')} follow it` : ''}` : c.links ? ` ${DID[c.what] ?? c.what} by you. Links in ${many(c.links, 'note')} follow it` : c.pack ? ` (pack) ${DID[c.what] ?? c.what} by you, ${many((c.parts ?? 0) + 1, 'note')}` : c.project ? ` (from Claude) ${c.what === 'removed' ? 'removed' : 'brought in or updated'}, ${many((c.parts ?? 0) + 1, 'note')}` : ` ${DID[c.what] ?? c.what} by ${c.who}${c.parts ? c.who === 'TideMind' ? `, and ${c.parts} more` : `, with its ${many(c.parts, 'part')}` : ''}`), h('span', { className: 'tm-soft' }, `${ago(c.at)}, ${c.path.split('/').slice(0, -1).join('/')}`), c.was && h('div', { className: 'tm-was' }, c.was), h('div', null, h(Btn, { onClick: () => act('undo', { id: c.id }, 'Undone.') }, 'Undo'))))
      : panel === 'settings' ? h(Settings, { data, act, tell, hidden: words.hidden, reload: load, claude: () => setPanel('claude') }) : !data.notes.length ? h(React.Fragment, null, h('h2', null, 'Your sphere is still empty'), h('p', null, 'Start with one note about how you like answers. DeepSeek gets it in every new chat.'), h('div', null, h(Btn, { go: true, onClick: () => { setOnly('Preferences'); setPanel('new'); } }, 'Write the first note'))) : h(NotePanel, { note, whole: mine, notes: data.notes, stamp, reach, setReach, words: shown, showWord, wide, setWide: size === 'narrow' ? undefined : setWide, look, tell, open: choose, folders, act, showChat }))),
    h('footer', { className: 'tm-plate tm-foot' }, days > 0 ? h('label', null, h('span', null, 'Go back in time: ', h('output', null, `${at >= days ? 'today' : date(until)}, ${many(live.length, 'note')}`)), h('input', { type: 'range', min: 0, max: days, value: at, style: { '--at': `${Math.min(at, days) / Math.max(1, days) * 100}%` }, onChange: e => { const v = +e.target.value; setUntil(v >= days ? null : from + v * 864e5 + 1000); } })) : h('span', { className: 'tm-soft', style: { flex: 1 } }, many(live.length, 'note') + (data.more ? '. There are more than 20,000 files, so some are not shown.' : '')),
      reach > 0 && (path || panel === 'word') && h(Btn, { 'aria-pressed': true, title: 'Only the chosen note and its neighbours are on the map', onClick: () => setReach(0) }, 'Show whole map'),
      words.list.length > 0 && h(Btn, { 'aria-pressed': data.words !== false, title: 'Show or hide the keywords on the map', onClick: () => { if (panel === 'word') { setPanel('note'); sphere.current?.select(null); } act('settings', { words: data.words === false }, data.words === false ? 'Keywords are shown.' : 'Keywords are hidden.'); } }, 'Keywords'),
      h('div', { className: 'tm-used' }, use ? h(React.Fragment, null, h('i', { className: 'tm-dot', style: { background: `var(--${use.who === 'Claude' ? 'claude' : 'sea'})` } }), h('span', null, use.how === 'chat' ? `${use.who} read an old chat, ${ago(use.at)}` : `${use.who} ${use.how === 'start' || use.how === 'fit' ? 'got' : use.how === 'open' ? 'opened' : 'found'} ${many(use.paths.length, 'note')}, ${ago(use.at)}`), use.paths.length > 0 && h(Btn, { onClick: () => { setUntil(null); setOnly(null); sphere.current?.play(use.paths, use.who) || tell('These notes are no longer there.', true); } }, 'Show')) : h('span', { className: 'tm-soft' }, 'No AI has used your notes yet.'))),
    over && h('div', { className: 'tm-over' }, h('b', null, 'Drop to add'), h('span', { className: 'tm-soft' }, `PDF files, Word files and web pages become notes in ${to}. A TideMind pack is shown to you first.`)),
    say && h('div', { className: 'tm-say', role: 'status', 'data-bad': say.bad ? '' : undefined }, h('span', null, say.text), say.undo && h(Btn, { onClick: () => { setSay(null); act('undo', { id: say.undo }, 'It is back.'); } }, 'Undo'))));
}
function SideIcon({ size }) { const [dot, setDot] = useState(false); useEffect(() => { let on = true; const look = () => document.hidden || ask('uses').then(v => on && setDot(v.waiting > 0), () => {}); look(); const t = setInterval(look, 60e3); return () => { on = false; clearInterval(t); }; }, []); return h(Icon, { size, dot }); }

function apply(ctx) {
  ctx.effect(() => { const s = document.createElement('style'); s.id = 'dsh-tidemind-style'; s.textContent = CSS; document.head.append(s); return () => s.remove(); });
  ctx.slots.inject('sidebar.panellist', () => ctx.slots.register({ name: 'sidebar.panellist', id: PAGE, order: 30, label: () => 'TideMind' }, p => h(SideIcon, { size: typeof p?.size === 'number' ? p.size : undefined })));
  // Going to an old chat only works where the app offers it, and only for chats the app still lists.
  let space; try { ctx.inject(['uiWorkspace', 'sessions', 'workspaces'], scope => { space = scope; scope.effect(() => () => { space = undefined; }); }); } catch {}
  const goTo = id => { if (space.workspaces.list.getSnapshot().archivedSessionIds?.includes(id)) return 'archived'; if (!space.sessions.list.getSnapshot().ids?.includes(id)) return 'gone'; space.uiWorkspace.openSession(id); return 'open'; };
  ctx.slots.inject('main', () => ctx.slots.register({ name: 'main', key: PAGE }, () => h(Page, { goTo: space ? goTo : undefined })));
}
return { inject: ['slots'], apply, Markdown, fold, cut, typed, offers };
} });
