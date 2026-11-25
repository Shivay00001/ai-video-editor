// Pure-logic tests for ai-video-editor — run with: node test_pure.js
// Extracts the /*PURE-START*/..'/*PURE-END*/' block from index.html and asserts on it.
'use strict';
const fs = require('fs');
const html = fs.readFileSync(__dirname + '/index.html', 'utf8');
const m = html.match(/\/\*PURE-START\*\/([\s\S]*?)\/\*PURE-END\*\//);
if (!m) { console.error('PURE block not found'); process.exit(1); }
const P = new Function(m[1] + '; return {fmtTime, clamp, clipDuration, timelineDuration, clipAtTime, splitClip, moveClip, parseSRT, wordsOf, autoCaptions, cueAtTime, activeWord, splitSentences, breakdownScript, kenBurnsTransform, filterCSS, aspectSize, pickExportMime, exportExt};')();
const { fmtTime, clamp, clipDuration, timelineDuration, clipAtTime, splitClip, moveClip, parseSRT, wordsOf, autoCaptions, cueAtTime, activeWord, splitSentences, breakdownScript, kenBurnsTransform, filterCSS, aspectSize, pickExportMime, exportExt } = P;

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

console.log('PURE: ' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
