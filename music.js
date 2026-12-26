'use strict';

// Pure music theory & ChordPro parser engine (zero DOM dependencies).
// Handles chord detection, enharmonic transposition, capo shapes,
// Nashville numbers, 2-line chord-over-lyric conversion, and CJK-aware text export.
(() => {
  const NOTE_PC = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  const SHARPS = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
  const FLATS = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];
  const SHARP_KEYS = new Set(['G', 'D', 'A', 'E', 'B', 'F#', 'C#', 'Em', 'Bm', 'F#m', 'C#m', 'G#m', 'D#m', 'A#m']);
  const FLAT_KEYS = new Set(['F', 'Bb', 'Eb', 'Ab', 'Db', 'Gb', 'Cb', 'Dm', 'Gm', 'Cm', 'Fm', 'Bbm', 'Ebm', 'Abm']);
  const NASHVILLE_DEG = ['1', 'b2', '2', 'b3', '3', '4', 'b5', '5', 'b6', '6', 'b7', '7'];

  const SECTION_WORDS = /^(?:verse|chorus|pre-?chorus|bridge|intro|outro|solo|interlude|coda|tag|ending|hook|refrain|instrumental|vamp|turnaround|pre|ch|br|主歌|副歌|導歌|橋段|前奏|間奏|尾奏|獨奏|重複|樂段)(?:\s*[\dA-Za-z\-]+|\s*[:：].*)?$/i;

  const CHORD_QUAL = '(?:maj|min|M|m|dim|aug|sus|add|alt|dom|ø|°|\\+|Δ|−|-)?[0-9]*(?:[#b♯♭+\\-](?:5|9|11|13))?';
  const CHORD_RE = new RegExp(
    `^(?:N\\.?C\\.?|[A-G](?:[#b♯♭]{1,2})?(?:${CHORD_QUAL})*(?:\\([A-Za-z0-9#b♯♭+\\-,/\\s]+\\))?(?:\\/[A-G](?:[#b♯♭]{1,2})?)?)$`
  );
  const KEY_RE = /^([A-G])([#b♯♭]{0,2})(m|min|maj)?$/i;
  const BAR_TOKEN_RE = /^(?:\|\|?|\|:|:\||%|\/|\\-|–|—|x\d+|\(\s*x\d+\s*\)|\.{2,})$/i;

  function mod12(n) {
    return ((n % 12) + 12) % 12;
  }

  function normalizeAsciiAcc(s) {
    return String(s || '')
      .replaceAll('♯', '#')
      .replaceAll('♭', 'b')
      .replaceAll('𝄪', '##')
      .replaceAll('𝄫', 'bb');
  }

  function formatPrettyAcc(s) {
    return String(s || '')
      .replace(/([A-G])#/g, '$1♯')
      .replace(/([A-G])b(?![a-z])/g, '$1♭')
      .replace(/\/([A-G])#/g, '/$1♯')
      .replace(/\/([A-G])b(?![a-z])/g, '/$1♭')
      .replace(/([0-9(])#/g, '$1♯')
      .replace(/([0-9(])b(?=[0-9])/g, '$1♭');
  }

  function noteToPc(letter, acc = '') {
    const base = NOTE_PC[letter.toUpperCase()];
    if (base === undefined) return null;
    let delta = 0;
    for (const ch of normalizeAsciiAcc(acc)) {
      if (ch === '#') delta += 1;
      else if (ch === 'b') delta -= 1;
    }
    return mod12(base + delta);
  }

  function pcToNote(pc, useSharps) {
    const table = useSharps ? SHARPS : FLATS;
    return table[mod12(pc)];
  }

  function parseKey(keyStr) {
    if (!keyStr) return null;
    const clean = normalizeAsciiAcc(keyStr.trim()).replace(/\s+/g, '');
    const m = KEY_RE.exec(clean);
    if (!m) return null;
    const pc = noteToPc(m[1], m[2] || '');
    if (pc === null) return null;
    const minor = Boolean(m[3] && /^m(?:in)?$/.test(m[3]) && m[3] !== 'M');
    const canonicalRoot = (m[2] === '#' ? SHARPS[pc] : m[2] === 'b' ? FLATS[pc] : m[1].toUpperCase() + (m[2] || ''));
    return { pc, minor, name: canonicalRoot + (minor ? 'm' : ''), acc: m[2] || '' };
  }

  function shouldUseSharps(keyStr, pref = 'auto') {
    if (pref === 'sharp') return true;
    if (pref === 'flat') return false;
    if (!keyStr) return false;
    const clean = normalizeAsciiAcc(keyStr.trim()).replace(/\s+/g, '');
    if (SHARP_KEYS.has(clean)) return true;
    if (FLAT_KEYS.has(clean)) return false;
    if (clean.includes('#')) return true;
    if (clean.includes('b')) return false;
    return false; // Neutral keys (C / Am) default to flat spellings for borrowed chords (Bb, Eb)
  }

  function transposeKeyName(keyStr, semitones, pref = 'auto') {
    const parsed = parseKey(keyStr);
    if (!parsed) return keyStr || '';
    const newPc = mod12(parsed.pc + semitones);
    let useSharps;
    if (pref === 'sharp') useSharps = true;
    else if (pref === 'flat') useSharps = false;
    else {
      // Natural key signature spelling when transposing
      const sharpPcs = new Set([2, 4, 7, 9, 11]); // D, E, G, A, B
      const sharpMinorPcs = new Set([4, 6, 9, 11, 1, 8]); // Em, F#m, Am, Bm, C#m, G#m
      if (newPc === 6) useSharps = true; // F# preferred by default for major/pop unless flat selected
      else if (parsed.minor) useSharps = sharpMinorPcs.has(newPc);
      else useSharps = sharpPcs.has(newPc);
    }
    return pcToNote(newPc, useSharps) + (parsed.minor ? 'm' : '');
  }

  function isChordToken(raw) {
    if (!raw) return false;
    const clean = normalizeAsciiAcc(raw.trim());
    if (!clean || clean.length > 20) return false;
    if (SECTION_WORDS.test(clean)) return false;
    // Reject plain words like "Add", "Dim", "Ma", "Be", "Go", "Am."
    if (/^[A-G][a-z]{2,}$/.test(clean) && !/^[A-G](?:maj|min|dim|aug|sus|add|alt)$/.test(clean)) return false;
    return CHORD_RE.test(clean);
  }

  function splitChord(raw) {
    const clean = normalizeAsciiAcc(raw.trim());
    if (/^N\.?C\.?$/i.test(clean)) return { isNC: true, raw: 'N.C.' };
    const m = /^([A-G])([#b]{0,2})(.*?)(?:\/([A-G])([#b]{0,2}))?$/.exec(clean);
    if (!m) return null;
    const rootPc = noteToPc(m[1], m[2]);
    const bassPc = m[4] ? noteToPc(m[4], m[5] || '') : null;
    return {
      isNC: false,
      rootLetter: m[1],
      rootAcc: m[2],
      rootPc,
      quality: m[3] || '',
      bassLetter: m[4] || '',
      bassAcc: m[5] || '',
      bassPc
    };
  }

  function transposeChord(raw, semitones, useSharps, pretty = true) {
    if (!raw) return '';
    const parts = splitChord(raw);
    if (!parts) return raw;
    if (parts.isNC) return 'N.C.';
    const root = pcToNote(parts.rootPc + semitones, useSharps);
    const bass = parts.bassPc !== null ? '/' + pcToNote(parts.bassPc + semitones, useSharps) : '';
    const out = root + parts.quality + bass;
    return pretty ? formatPrettyAcc(out) : out;
  }

  function chordToNashville(raw, keyStr, semitones = 0) {
    const parts = splitChord(raw);
    if (!parts) return raw;
    if (parts.isNC) return 'N.C.';
    const parsedKey = parseKey(keyStr) || { pc: 0, minor: false };
    const targetKeyPc = mod12(parsedKey.pc + semitones);
    const rootPc = mod12(parts.rootPc + semitones);
    const deg = NASHVILLE_DEG[mod12(rootPc - targetKeyPc)];
    const bass = parts.bassPc !== null
      ? '/' + NASHVILLE_DEG[mod12(parts.bassPc + semitones - targetKeyPc)]
      : '';
    return formatPrettyAcc(deg + parts.quality + bass);
  }

  function getDiatonicPalette(keyStr, semitones = 0, pref = 'auto') {
    const parsed = parseKey(keyStr) || { pc: 0, minor: false, name: 'C' };
    const newKeyName = transposeKeyName(parsed.name, semitones, pref);
    const useSharps = shouldUseSharps(newKeyName, pref);
    const root = mod12(parsed.pc + semitones);
    const intervals = parsed.minor
      ? [[0, 'm'], [2, 'dim'], [3, ''], [5, 'm'], [7, 'm'], [7, '7'], [8, ''], [10, '']]
      : [[0, ''], [2, 'm'], [4, 'm'], [5, ''], [7, ''], [7, '7'], [9, 'm'], [11, 'dim']];
    const chords = intervals.map(([off, q]) => pcToNote(root + off, useSharps) + q);
    // Add one common slash chord (V/7 or I/3) for quick pop writing
    if (!parsed.minor) {
      chords.splice(5, 0, pcToNote(root + 7, useSharps) + '/' + pcToNote(root + 11, useSharps));
    }
    return chords;
  }

  function isPureChordLine(line) {
    const trimmed = line.trim();
    if (!trimmed) return false;
    if (/^\{.*\}$/.test(trimmed) || /^\[[^\]]+\]$/.test(trimmed) || /^#/.test(trimmed)) return false;
    if (/[\u3040-\u30ff\u3400-\u9fff\uac00-\ud7af]/.test(trimmed)) return false; // CJK lyric line
    const tokens = trimmed.replaceAll('|', ' | ').split(/\s+/).filter(Boolean);
    if (!tokens.length) return false;
    let chordCount = 0;
    for (const tok of tokens) {
      if (BAR_TOKEN_RE.test(tok)) continue;
      if (isChordToken(tok)) {
        chordCount++;
        continue;
      }
      return false;
    }
    // Single bare "A" or "Am" alone without a bar could be a lyric word; allow multi-token or bar lines or explicit chord shapes
    if (chordCount === 1 && tokens.length === 1 && /^(?:A|I)$/.test(tokens[0])) return false;
    return chordCount > 0;
  }

  function parseDirective(line) {
    const m = /^\{\s*([a-zA-Z_]+)\s*(?::\s*(.*?))?\s*\}$/.exec(line.trim());
    if (!m) return null;
    return { name: m[1].toLowerCase(), value: (m[2] ?? '').trim() };
  }

  function parseChordProLine(line) {
    const segments = [];
    const re = /\[([^\]]+)\]/g;
    let last = 0;
    let match;
    let hasChord = false;
    while ((match = re.exec(line)) !== null) {
      if (match.index > last) {
        const text = line.slice(last, match.index);
        if (segments.length === 0) {
          segments.push({ chord: '', lyric: text });
        } else {
          segments[segments.length - 1].lyric += text;
        }
      }
      const token = match[1].trim();
      if (isChordToken(token)) {
        hasChord = true;
        segments.push({ chord: token, lyric: '' });
      } else {
        // Non-chord bracket inside text stays literal
        const lit = '[' + match[1] + ']';
        if (segments.length === 0) segments.push({ chord: '', lyric: lit });
        else segments[segments.length - 1].lyric += lit;
      }
      last = re.lastIndex;
    }
    if (last < line.length) {
      const tail = line.slice(last);
      if (segments.length === 0) segments.push({ chord: '', lyric: tail });
      else segments[segments.length - 1].lyric += tail;
    }
    return { segments, hasChord };
  }

  // Group segments nicely so English words keep chord anchors at the exact syllable
  // without breaking mid-word awkwardly, while CJK stays character-friendly.
  function parseSong(source) {
    const text = String(source || '').replaceAll('\r\n', '\n').replaceAll('\r', '\n');
    const lines = text.split('\n');
    const meta = {
      title: '',
      artist: '',
      key: '',
      tempo: '',
      time: '',
      capo: ''
    };
    const blocks = [];
    let currentSection = { kind: 'default', label: '', lines: [] };
    let inferredKey = '';

    const pushSection = () => {
      // Trim trailing blank lines inside each section
      while (currentSection.lines.length && currentSection.lines[currentSection.lines.length - 1].type === 'blank') {
        currentSection.lines.pop();
      }
      if (currentSection.label || currentSection.lines.length) {
        blocks.push(currentSection);
      }
      currentSection = { kind: 'default', label: '', lines: [] };
    };

    for (let i = 0; i < lines.length; i++) {
      const raw = lines[i];
      const trimmed = raw.trim();

      if (!trimmed) {
        if (currentSection.lines.length && currentSection.lines[currentSection.lines.length - 1].type !== 'blank') {
          currentSection.lines.push({ type: 'blank' });
        }
        continue;
      }

      const dir = parseDirective(trimmed);
      if (dir) {
        const { name, value } = dir;
        if (name === 'title' || name === 't') meta.title = value;
        else if (name === 'subtitle' || name === 'st' || name === 'artist' || name === 'a') meta.artist = value;
        else if (name === 'key' || name === 'k') meta.key = value;
        else if (name === 'tempo' || name === 'bpm') meta.tempo = value;
        else if (name === 'time') meta.time = value;
        else if (name === 'capo') meta.capo = value;
        else if (name === 'start_of_chorus' || name === 'soc') {
          pushSection();
          currentSection = { kind: 'chorus', label: value || 'Chorus', lines: [] };
        } else if (name === 'start_of_verse' || name === 'sov') {
          pushSection();
          currentSection = { kind: 'verse', label: value || 'Verse', lines: [] };
        } else if (name === 'start_of_bridge' || name === 'sob') {
          pushSection();
          currentSection = { kind: 'bridge', label: value || 'Bridge', lines: [] };
        } else if (name === 'end_of_chorus' || name === 'eoc' || name === 'end_of_verse' || name === 'eov' || name === 'end_of_bridge' || name === 'eob') {
          pushSection();
        } else if (name === 'comment' || name === 'c' || name === 'comment_italic' || name === 'ci') {
          currentSection.lines.push({ type: 'comment', text: value });
        }
        continue;
      }

      // Section label: [Verse 1], [Chorus], # Bridge, or bare "Chorus:"
      const bracketSec = /^\[([^\]]+)\]$/.exec(trimmed);
      if (bracketSec && !isChordToken(bracketSec[1])) {
        pushSection();
        const label = bracketSec[1].trim();
        const kind = /chorus|副歌|hook|refrain/i.test(label) ? 'chorus' :
          /bridge|橋段/i.test(label) ? 'bridge' :
          /intro|outro|前奏|尾奏|間奏|solo|interlude/i.test(label) ? 'instrumental' : 'verse';
        currentSection = { kind, label, lines: [] };
        continue;
      }
      if (/^#{1,3}\s+(.+)$/.test(trimmed)) {
        pushSection();
        const label = trimmed.replace(/^#{1,3}\s+/, '').trim();
        const kind = /chorus|副歌/i.test(label) ? 'chorus' : /bridge|橋段/i.test(label) ? 'bridge' : 'verse';
        currentSection = { kind, label, lines: [] };
        continue;
      }

      // Pure chord-bar line (no inline brackets)
      if (!trimmed.includes('[') && isPureChordLine(raw)) {
        const tokens = trimmed.replaceAll('|', ' | ').split(/\s+/).filter(Boolean).map(tok => {
          if (isChordToken(tok)) {
            if (!inferredKey && parseKey(tok.replace(/(maj7|7|sus\d?|add\d+|dim7?|aug|9|11|13)/i, ''))) {
              const p = splitChord(tok);
              if (p && !p.isNC) inferredKey = pcToNote(p.rootPc, p.rootAcc === '#') + (/^m(?!aj)/.test(p.quality) ? 'm' : '');
            }
            return { chord: tok, isBar: false };
          }
          return { chord: tok, isBar: true };
        });
        currentSection.lines.push({ type: 'chordbar', tokens });
        continue;
      }

      // Inline ChordPro line or plain lyric line
      const parsed = parseChordProLine(raw);
      if (parsed.hasChord && !inferredKey) {
        const firstChord = parsed.segments.find(s => s.chord)?.chord;
        if (firstChord) {
          const p = splitChord(firstChord);
          if (p && !p.isNC) inferredKey = pcToNote(p.rootPc, p.rootAcc === '#') + (/^m(?!aj)/.test(p.quality) ? 'm' : '');
        }
      }
      currentSection.lines.push({ type: 'lyric', segments: parsed.segments, hasChord: parsed.hasChord });
    }
    pushSection();

    if (!meta.key && inferredKey) meta.key = inferredKey;
    return { meta, blocks, inferredKey: !meta.key ? '' : inferredKey };
  }

  // Convert two-line pasted chord-above-lyric text into inline ChordPro [C]lyric format.
  function convertTwoLineToChordPro(source) {
    const lines = String(source || '').replaceAll('\r\n', '\n').replaceAll('\r', '\n').split('\n');
    const out = [];
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      const next = lines[i + 1];
      if (next !== undefined && isPureChordLine(line) && next.trim() && !isPureChordLine(next) && !/^\{|^\[|^#/.test(next.trim())) {
        // Extract chord positions in visual columns (CJK counts as 2 cols)
        const chords = [];
        const re = /\S+/g;
        let m;
        while ((m = re.exec(line)) !== null) {
          if (isChordToken(m[0])) {
            chords.push({ col: visualWidth(line.slice(0, m.index)), token: m[0] });
          }
        }
        // Map visual column to character index in next line
        const insertions = [];
        for (const ch of chords) {
          let w = 0;
          let pos = 0;
          while (pos < next.length && w < ch.col) {
            w += charWidth(next[pos]);
            pos++;
          }
          insertions.push({ pos, pad: Math.max(0, ch.col - w), token: ch.token });
        }
        // Apply right-to-left
        let merged = next;
        for (let k = insertions.length - 1; k >= 0; k--) {
          const ins = insertions[k];
          if (ins.pos >= merged.length && ins.pad > 0) {
            merged = merged + ' '.repeat(Math.min(ins.pad, 12)) + '[' + ins.token + ']';
          } else {
            merged = merged.slice(0, ins.pos) + '[' + ins.token + ']' + merged.slice(ins.pos);
          }
        }
        out.push(merged);
        i++; // skip lyric line consumed
      } else {
        out.push(line);
      }
    }
    return out.join('\n');
  }

  function charWidth(ch) {
    if (!ch) return 0;
    const code = ch.codePointAt(0);
    // CJK, fullwidth forms, Hiragana, Katakana, Hangul
    if (
      (code >= 0x1100 && code <= 0x115f) ||
      (code >= 0x2e80 && code <= 0x303e) ||
      (code >= 0x3040 && code <= 0xa4cf) ||
      (code >= 0xac00 && code <= 0xd7a3) ||
      (code >= 0xf900 && code <= 0xfaff) ||
      (code >= 0xfe10 && code <= 0xfe6f) ||
      (code >= 0xff00 && code <= 0xff60) ||
      (code >= 0xffe0 && code <= 0xffe6)
    ) return 2;
    return 1;
  }

  function visualWidth(str) {
    let w = 0;
    for (const ch of String(str || '')) w += charWidth(ch);
    return w;
  }

  function formatChordLabel(raw, opts) {
    const { shift = 0, useSharps = false, nashville = false, keyStr = 'C', soundingShift = 0, pretty = true, accidental = 'auto' } = opts || {};
    if (nashville) return chordToNashville(raw, keyStr, soundingShift);
    if (shift === 0 && accidental === 'auto') {
      const parts = splitChord(raw);
      if (!parts) return raw;
      if (parts.isNC) return 'N.C.';
      return pretty ? formatPrettyAcc(normalizeAsciiAcc(raw.trim())) : normalizeAsciiAcc(raw.trim());
    }
    return transposeChord(raw, shift, useSharps, pretty);
  }

  function exportPlainText(source, opts = {}) {
    const parsed = parseSong(source);
    const { transpose = 0, capo = 0, accidental = 'auto', nashville = false, chordsOnly = false } = opts;
    const soundingKey = transposeKeyName(parsed.meta.key || 'C', transpose, accidental);
    const playKey = transposeKeyName(parsed.meta.key || 'C', transpose - capo, accidental);
    const useSharps = shouldUseSharps(playKey, accidental);
    const shift = transpose - capo;
    const lines = [];

    if (parsed.meta.title) lines.push(parsed.meta.title);
    const metaParts = [];
    if (parsed.meta.artist) metaParts.push(parsed.meta.artist);
    if (parsed.meta.key) metaParts.push(capo > 0 ? `Key ${soundingKey} (Capo ${capo}, play ${playKey})` : `Key ${soundingKey}`);
    if (parsed.meta.tempo) metaParts.push(`${parsed.meta.tempo} BPM`);
    if (parsed.meta.time) metaParts.push(parsed.meta.time);
    if (metaParts.length) lines.push(metaParts.join(' · '));
    lines.push('');

    for (const block of parsed.blocks) {
      if (block.label) lines.push(`[${block.label}]`);
      for (const ln of block.lines) {
        if (ln.type === 'blank') {
          lines.push('');
        } else if (ln.type === 'comment') {
          lines.push(`(${ln.text})`);
        } else if (ln.type === 'chordbar') {
          lines.push(ln.tokens.map(t => t.isBar ? t.chord : formatChordLabel(t.chord, {
            shift, useSharps, nashville, keyStr: parsed.meta.key || 'C', soundingShift: transpose, pretty: false, accidental
          })).join(' '));
        } else if (ln.type === 'lyric') {
          if (chordsOnly) {
            const chs = ln.segments.filter(s => s.chord).map(s => formatChordLabel(s.chord, {
              shift, useSharps, nashville, keyStr: parsed.meta.key || 'C', soundingShift: transpose, pretty: false, accidental
            }));
            if (chs.length) lines.push(chs.join('   '));
            continue;
          }
          if (!ln.hasChord) {
            lines.push(ln.segments.map(s => s.lyric).join(''));
            continue;
          }
          let chordLine = '';
          let lyricLine = '';
          for (const seg of ln.segments) {
            const label = seg.chord ? formatChordLabel(seg.chord, {
              shift, useSharps, nashville, keyStr: parsed.meta.key || 'C', soundingShift: transpose, pretty: false, accidental
            }) : '';
            const lyric = seg.lyric || '';
            const cw = visualWidth(label);
            const lw = visualWidth(lyric);
            const targetW = Math.max(lw, label ? cw + 1 : 0);
            chordLine += label + ' '.repeat(Math.max(0, targetW - cw));
            lyricLine += lyric + ' '.repeat(Math.max(0, targetW - lw));
          }
          lines.push(chordLine.trimEnd());
          if (lyricLine.trim()) lines.push(lyricLine.trimEnd());
        }
      }
      lines.push('');
    }
    return lines.join('\n').trim() + '\n';
  }

  function exportTransposedChordPro(source, opts = {}) {
    const { transpose = 0, capo = 0, accidental = 'auto' } = opts;
    const parsed = parseSong(source);
    const playKey = transposeKeyName(parsed.meta.key || 'C', transpose - capo, accidental);
    const useSharps = shouldUseSharps(playKey, accidental);
    const shift = transpose - capo;
    const out = [];
    for (const raw of String(source || '').replaceAll('\r\n', '\n').split('\n')) {
      const dir = parseDirective(raw);
      if (dir && (dir.name === 'key' || dir.name === 'k')) {
        out.push(`{key: ${transposeKeyName(dir.value, transpose, accidental)}}`);
        continue;
      }
      if (dir && dir.name === 'capo') {
        out.push(`{capo: ${capo}}`);
        continue;
      }
      if (!raw.includes('[') && isPureChordLine(raw)) {
        out.push(raw.replace(/[^\s|]+/g, tok => isChordToken(tok) ? transposeChord(tok, shift, useSharps, false) : tok));
        continue;
      }
      out.push(raw.replace(/\[([^\]]+)\]/g, (full, tok) =>
        isChordToken(tok) ? '[' + transposeChord(tok, shift, useSharps, false) + ']' : full
      ));
    }
    return out.join('\n');
  }

  const api = {
    mod12,
    normalizeAsciiAcc,
    formatPrettyAcc,
    parseKey,
    shouldUseSharps,
    transposeKeyName,
    isChordToken,
    splitChord,
    transposeChord,
    chordToNashville,
    getDiatonicPalette,
    isPureChordLine,
    parseSong,
    convertTwoLineToChordPro,
    visualWidth,
    formatChordLabel,
    exportPlainText,
    exportTransposedChordPro
  };

  if (typeof window !== 'undefined') window.LeadSheetMusic = api;
  if (typeof module !== 'undefined') module.exports = api;
})();
