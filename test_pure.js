// Pure-logic tests for ai-video-editor — run with: node test_pure.js
// Extracts the /*PURE-START*/..'/*PURE-END*/' block from index.html and asserts on it.
'use strict';
const fs = require('fs');
const html = fs.readFileSync(__dirname + '/index.html', 'utf8');
const m = html.match(/\/\*PURE-START\*\/([\s\S]*?)\/\*PURE-END\*\//);
if (!m) { console.error('PURE block not found'); process.exit(1); }
const P = new Function(m[1] + '; return {fmtTime, clamp, clipDuration, timelineDuration, clipAtTime, splitClip, moveClip, parseSRT, wordsOf, autoCaptions, cueAtTime, activeWord, splitSentences, breakdownScript, kenBurnsTransform, filterCSS, aspectSize, pickExportMime, exportExt, htmlSceneAnims, easeSmooth, easeOutBack, animStyle, validateHtmlScene, escapeXmlText, buildSceneSvg, sceneSvgUrl, stripTags, htmlSceneTemplates};')();
const { fmtTime, clamp, clipDuration, timelineDuration, clipAtTime, splitClip, moveClip, parseSRT, wordsOf, autoCaptions, cueAtTime, activeWord, splitSentences, breakdownScript, kenBurnsTransform, filterCSS, aspectSize, pickExportMime, exportExt, htmlSceneAnims, easeSmooth, easeOutBack, animStyle, validateHtmlScene, escapeXmlText, buildSceneSvg, sceneSvgUrl, stripTags, htmlSceneTemplates } = P;

let pass = 0, fail = 0;
function eq(actual, expected, name) {
  const a = JSON.stringify(actual), e = JSON.stringify(expected);
  if (a === e) { pass++; } else { fail++; console.log('FAIL ' + name + ': got ' + a + ' want ' + e); }
}
function ok(cond, name) { if (cond) pass++; else { fail++; console.log('FAIL ' + name); } }

// fmtTime / clamp
eq(fmtTime(0), '00:00.00', 'fmt 0');
eq(fmtTime(65.5), '01:05.50', 'fmt 65.5');
eq(fmtTime(125.25), '02:05.25', 'fmt 125.25');
eq(clamp(5, 0, 1), 1, 'clamp hi'); eq(clamp(-1, 0, 1), 0, 'clamp lo');

// clip durations
eq(clipDuration({ type: 'image', stillDur: 5 }), 5, 'image dur');
eq(clipDuration({ type: 'video', srcDuration: 10, trimStart: 2, trimEnd: 7 }), 5, 'video trim 2-7');
eq(clipDuration({ type: 'video', srcDuration: 10, trimStart: 2, trimEnd: 0 }), 8, 'video trim open end');
eq(clipDuration({ type: 'video', srcDuration: 10, trimStart: 0, trimEnd: 0 }), 10, 'video full');
eq(timelineDuration([
  { type: 'video', srcDuration: 10, trimStart: 0, trimEnd: 0 },
  { type: 'image', stillDur: 5 }]), 15, 'timeline 15s');

// clipAtTime
const clips = [
  { type: 'video', srcDuration: 5, trimStart: 0, trimEnd: 0 },
  { type: 'video', srcDuration: 5, trimStart: 0, trimEnd: 0 },
  { type: 'image', stillDur: 5 }];
let hit = clipAtTime(clips, 7);
eq(hit.index, 1, 'clipAt index'); eq(hit.local, 2, 'clipAt local'); eq(hit.start, 5, 'clipAt start');
eq(clipAtTime(clips, 14.9).index, 2, 'clipAt last');
eq(clipAtTime(clips, 15), null, 'clipAt end=null');
eq(clipAtTime(clips, 0).index, 0, 'clipAt zero');

// splitClip
let sp = splitClip({ id: 'c1', type: 'video', srcDuration: 10, trimStart: 2, trimEnd: 0 }, 3);
ok(sp && sp.length === 2, 'split video two parts');
eq(sp[0].trimEnd, 5, 'split a end'); eq(sp[1].trimStart, 5, 'split b start');
eq(sp[1].transition, 'none', 'split b no transition');
eq(splitClip({ id: 'c1', type: 'video', srcDuration: 10, trimStart: 0, trimEnd: 0 }, 0.1), null, 'split too early');
eq(splitClip({ id: 'c1', type: 'video', srcDuration: 10, trimStart: 0, trimEnd: 0 }, 9.95), null, 'split too late');
let spi = splitClip({ id: 'c2', type: 'image', stillDur: 6 }, 2);
eq(spi[0].stillDur, 2, 'split image a'); eq(spi[1].stillDur, 4, 'split image b');

// moveClip
let arr = [1, 2, 3];
ok(moveClip(arr, 0, 1) && arr[0] === 2 && arr[1] === 1, 'move right');
ok(!moveClip(arr, 2, 1), 'move past end false');
ok(moveClip(arr, 2, -1), 'move left');

// SRT parse
const srt = '1\n00:00:01,000 --> 00:00:04,500\nHello world\n\n2\n00:00:05.000 --> 00:00:07,000\nSecond cue here\n';
const cues = parseSRT(srt);
eq(cues.length, 2, 'srt count');
eq(cues[0].start, 1, 'srt start'); eq(cues[0].end, 4.5, 'srt end comma');
eq(cues[0].text, 'Hello world', 'srt text');
eq(cues[1].start, 5, 'srt dot decimal');
eq(parseSRT('garbage with no times').length, 0, 'srt garbage empty');
eq(parseSRT('').length, 0, 'srt empty');

// auto captions
const script30 = Array(30).fill('word').join(' ');
const caps = autoCaptions(script30, 30, 150);
ok(caps.length >= 3, 'caps count>=3');
eq(caps[0].start, 0, 'caps first start 0');
ok(caps.every(c => c.words && c.words.length > 0), 'caps have word timing');
ok(caps.every(c => c.end <= 30), 'caps within duration');
let contiguous = true;
for (let i = 1; i < caps.length; i++) if (Math.abs(caps[i].start - caps[i - 1].end) > 0.02) contiguous = false;
ok(contiguous, 'caps contiguous');
const w0 = caps[0].words[0];
ok(Math.abs(w0.end - w0.start - 0.4) < 0.02, 'word 0.4s at 150wpm');
eq(autoCaptions('', 30), [], 'caps empty script');
eq(autoCaptions('hi there', 0), [], 'caps zero duration');
eq(cueAtTime(caps, 1).text, caps[0].text, 'cueAtTime');
eq(cueAtTime(caps, 29), null, 'cueAtTime gap null');
eq(activeWord(caps[0], caps[0].start + 0.1), 0, 'active word 0');

// breakdown
const bd = breakdownScript('Your receptionist costs $1,188 a year. Mine costs $99. Once. CloudTalk charges $99 a month, Goodcall $79, Rosie $49 — every month, forever. Do the twelve-month math.');
ok(bd.scenes.length >= 2, 'breakdown scenes>=2');
eq(bd.scenes[0].hook, true, 'first scene hook');
ok(bd.scenes[0].visual.indexOf('price') >= 0, 'price visual detected');
ok(bd.hooks.length === 3, 'hooks 3');
ok(bd.titles.length >= 2, 'titles>=2');
ok(bd.titles.some(t => t.indexOf('$1,188') >= 0 || t.indexOf('math') >= 0), 'title uses number/math');
eq(breakdownScript('').scenes.length, 0, 'breakdown empty');
const bdq = breakdownScript('Is this the cheapest option? Yes, by far.');
ok(bdq.scenes.some(s => s.question), 'question flagged');

// Ken Burns / filters / aspect / mime
let kb = kenBurnsTransform('zoom-in', 0, 720, 1280);
eq(kb.sw, 720, 'kb zoom-in start full');
kb = kenBurnsTransform('zoom-in', 1, 720, 1280);
ok(kb.sw < 720 && kb.sw > 600, 'kb zoom-in end cropped');
kb = kenBurnsTransform('pan-left', 1, 720, 1280);
ok(kb.sx < (720 - kb.sw) / 2, 'kb pan-left shifts');
eq(filterCSS('grayscale'), 'grayscale(1)', 'filter gray');
eq(filterCSS('vivid'), 'saturate(1.6) contrast(1.08)', 'filter vivid');
eq(filterCSS('bogus'), 'none', 'filter fallback');
eq(aspectSize('9:16'), { w: 720, h: 1280 }, 'aspect 9:16');
eq(aspectSize('16:9'), { w: 1280, h: 720 }, 'aspect 16:9');
eq(aspectSize('1:1'), { w: 720, h: 720 }, 'aspect 1:1');
global.MediaRecorder = { isTypeSupported: (m) => m.indexOf('vp9') >= 0 };
eq(pickExportMime('webm'), 'video/webm;codecs=vp9,opus', 'mime webm vp9');
eq(exportExt('video/mp4'), 'mp4', 'ext mp4');
eq(exportExt('video/webm;codecs=vp9,opus'), 'webm', 'ext webm');
global.MediaRecorder = { isTypeSupported: () => false };
eq(pickExportMime('auto'), 'video/webm', 'mime fallback webm');

// HTML scenes (HyperFrames-style)
eq(clipDuration({ type: 'html', stillDur: 6 }), 6, 'html scene dur');
eq(timelineDuration([{ type: 'html', stillDur: 4 }, { type: 'image', stillDur: 5 }]), 9, 'timeline with html scene');
let sph = splitClip({ id: 'c9', type: 'html', stillDur: 6 }, 2);
eq(sph[0].stillDur, 2, 'split html scene a'); eq(sph[1].stillDur, 4, 'split html scene b');
eq(splitClip({ id: 'c9', type: 'html', stillDur: 6 }, 0.1), null, 'split html too early');
eq(htmlSceneAnims().length, 7, 'seven scene anims');
ok(htmlSceneAnims().indexOf('fade') >= 0 && htmlSceneAnims().indexOf('reveal') >= 0, 'anims include fade+reveal');
eq(easeSmooth(0), 0, 'ease 0'); eq(easeSmooth(1), 1, 'ease 1'); ok(easeSmooth(0.5) === 0.5, 'ease mid 0.5');
ok(Math.abs(easeOutBack(1) - 1) < 0.001, 'back ease ends at 1'); ok(easeOutBack(0.7) > 1, 'back ease overshoots');
eq(animStyle('none', 0.5), '', 'anim none empty');
eq(animStyle('fade', 0), 'opacity:0.000;', 'fade p0');
eq(animStyle('fade', 1), 'opacity:1.000;', 'fade p1');
ok(animStyle('slide-up', 1).indexOf('translateY(0.0px)') >= 0, 'slide-up ends at 0');
ok(animStyle('zoom', 1).indexOf('scale(1.000)') >= 0, 'zoom ends at 1');
ok(animStyle('reveal', 0).indexOf('inset(0 100.0% 0 0)') >= 0, 'reveal p0 fully clipped');
ok(animStyle('reveal', 1).indexOf('inset(0 0.0% 0 0)') >= 0, 'reveal p1 open');
eq(animStyle('bogus', 0.5), '', 'anim fallback empty');
eq(animStyle('fade', -1), 'opacity:0.000;', 'anim clamps p lo');
eq(animStyle('fade', 2), 'opacity:1.000;', 'anim clamps p hi');
ok(validateHtmlScene('<div style="font-size:64px">Hi</div>').ok, 'scene simple html ok');
ok(validateHtmlScene('<div><style>.a{color:red}</style>Hi</div>').ok, 'scene style block ok');
ok(!validateHtmlScene('<script>alert(1)</script>').ok, 'scene rejects script');
ok(!validateHtmlScene('<iframe src="x"></iframe>').ok, 'scene rejects iframe');
ok(!validateHtmlScene('<div onclick="x()">Hi</div>').ok, 'scene rejects event handler');
ok(!validateHtmlScene('<a href="javascript:alert(1)">x</a>').ok, 'scene rejects javascript:');
ok(!validateHtmlScene('<img src="https://example.com/x.png">').ok, 'scene rejects external img');
ok(validateHtmlScene('<img src="data:image/png;base64,AAAA">').ok, 'scene allows data: img');
ok(!validateHtmlScene('').ok, 'scene rejects empty');
ok(!validateHtmlScene('<div style="background:url(https://x.com/a.png)">').ok, 'scene rejects external css url');
eq(escapeXmlText('Fish & Chips'), 'Fish &amp; Chips', 'bare & escaped');
eq(escapeXmlText('A &amp; B &#160; C'), 'A &amp; B &#160; C', 'real entities kept');
const svg = buildSceneSvg('<div>Hi & bye</div>', '.x{color:#fff}', 720, 1280, 'fade', 0.5);
ok(svg.indexOf('<svg') === 0, 'svg starts with svg tag');
ok(svg.indexOf('foreignObject') >= 0, 'svg has foreignObject');
ok(svg.indexOf('Hi &amp; bye') >= 0, 'svg escapes bare &');
ok(svg.indexOf('width="720"') >= 0 && svg.indexOf('height="1280"') >= 0, 'svg sized 720x1280');
ok(svg.indexOf('opacity:0.500') >= 0, 'svg bakes fade at p=0.5');
ok(svg.indexOf('.x{color:#fff}') >= 0, 'svg embeds scene css');
ok(svg.indexOf('"Segoe UI"') === -1, 'svg has no double quotes inside the root style attribute (would break XML)');
ok(svg.indexOf("'Segoe UI'") >= 0, 'svg font stack uses single quotes');
ok(sceneSvgUrl(svg).indexOf('data:image/svg+xml;charset=utf-8,') === 0, 'scene url is svg data url');
eq(stripTags('<div>Hello <b>world</b></div>'), 'Hello world', 'stripTags');
const tpls = htmlSceneTemplates();
eq(tpls.length, 3, 'three scene templates');
tpls.forEach((t, i) => {
  ok(t.html && t.css !== undefined && t.dur > 0 && htmlSceneAnims().indexOf(t.anim) >= 0, 'template ' + i + ' shaped');
  ok(validateHtmlScene(t.html + '\n' + t.css).ok, 'template ' + i + ' validates');
});

console.log('PURE: ' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
