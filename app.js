'use strict';

(() => {
  const M = window.LeadSheetMusic;
  const SAMPLES = Array.isArray(window.SAMPLE_SONGS) ? window.SAMPLE_SONGS : [];
  const STORAGE_KEY = 'lead-sheet:data:v1';
  const LANG_KEY = 'lead-sheet:lang:v1';
  const VALID_LANGS = Object.keys(messages);
  const DEFAULT_PREFS = {
    view: null,          // null -> auto ('split' on desktop, 'sheet' on mobile)
    accidental: 'auto',  // 'auto' | 'sharp' | 'flat'
    fontSize: 16,        // 12..28
    columns: 1,          // 1 | 2
    chordsOnly: false,
    nashville: false,
    scrollSpeed: 1.0     // 0.5..3.0
  };

  let state = {
    songs: [],
    activeId: '',
    prefs: { ...DEFAULT_PREFS }
  };
  let songState = {};    // per-song { transpose: 0, capo: 0 }
  let undoStack = [];
  let storageOk = true;
  let currentLang = 'en';
  let saveTimer = null;
  let toastTimer = null;
  let deleteArmedId = '';
  let deleteArmTimer = null;

  // Auto-scroll state
  let scrollRaf = null;
  let scrollLastTime = 0;
  let scrollAccum = 0;
  let isScrolling = false;

  const $ = id => document.getElementById(id);

  // Elements
  const el = {
    appTitle: $('appTitle'),
    version: $('version'),
    language: $('language'),
    help: $('help'),
    helpDialog: $('helpDialog'),
    close: $('close'),
    shareBtn: $('shareBtn'),
    feedback: $('feedback'),
    songSelect: $('songSelect'),
    libraryBtn: $('libraryBtn'),
    transposeDown: $('transposeDown'),
    transposeUp: $('transposeUp'),
    transposeReset: $('transposeReset'),
    keyDisplay: $('keyDisplay'),
    shiftDisplay: $('shiftDisplay'),
    modeEdit: $('modeEdit'),
    modeSplit: $('modeSplit'),
    modeSheet: $('modeSheet'),
    scrollToggle: $('scrollToggle'),
    scrollIcon: $('scrollIcon'),
    scrollLabel: $('scrollLabel'),
    optionsBtn: $('optionsBtn'),
    printBtn: $('printBtn'),
    editorPane: $('editorPane'),
    alignBtn: $('alignBtn'),
    undoBtn: $('undoBtn'),
    clearBtn: $('clearBtn'),
    chordPalette: $('chordPalette'),
    editor: $('editor'),
    sheetPane: $('sheetPane'),
    sheetPaper: $('sheetPaper'),
    sheetTitle: $('sheetTitle'),
    sheetArtist: $('sheetArtist'),
    sheetMeta: $('sheetMeta'),
    sheetBody: $('sheetBody'),
    scrollDock: $('scrollDock'),
    scrollSlow: $('scrollSlow'),
    scrollFast: $('scrollFast'),
    scrollSpeedText: $('scrollSpeedText'),
    scrollDockStop: $('scrollDockStop'),
    optionsDialog: $('optionsDialog'),
    optionsClose: $('optionsClose'),
    capoSelect: $('capoSelect'),
    accAutoBtn: $('accAutoBtn'),
    accSharpBtn: $('accSharpBtn'),
    accFlatBtn: $('accFlatBtn'),
    fontDownBtn: $('fontDownBtn'),
    fontUpBtn: $('fontUpBtn'),
    fontSizeVal: $('fontSizeVal'),
    col1Btn: $('col1Btn'),
    col2Btn: $('col2Btn'),
    chordsOnlyCheck: $('chordsOnlyCheck'),
    nashvilleCheck: $('nashvilleCheck'),
    libraryDialog: $('libraryDialog'),
    libraryClose: $('libraryClose'),
    newSongBtn: $('newSongBtn'),
    duplicateSongBtn: $('duplicateSongBtn'),
    songList: $('songList'),
    copyTextBtn: $('copyTextBtn'),
    exportChoBtn: $('exportChoBtn'),
    importChoBtn: $('importChoBtn'),
    exportJsonBtn: $('exportJsonBtn'),
    importJsonBtn: $('importJsonBtn'),
    importChoInput: $('importChoInput'),
    importJsonInput: $('importJsonInput'),
    toast: $('toast')
  };

  // Safe storage helpers (all wrapped in try/catch for Safari Private Mode & quota limits)
  function readStorage(key) {
    try {
      return localStorage.getItem(key);
    } catch {
      storageOk = false;
      return null;
    }
  }

  function writeStorage(key, value) {
    try {
      localStorage.setItem(key, value);
      storageOk = true;
      return true;
    } catch {
      storageOk = false;
      return false;
    }
  }

  function removeStorage(key) {
    try {
      localStorage.removeItem(key);
    } catch {
      storageOk = false;
    }
  }

  function cloneSamples() {
    return SAMPLES.map(s => ({
      id: String(s.id),
      isSample: true,
      updatedAt: s.updatedAt || new Date().toISOString(),
      source: String(s.source || '')
    }));
  }

  function generateId() {
    return 'song-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 7);
  }

  function clamp(v, lo, hi) {
    return Math.min(hi, Math.max(lo, v));
  }

  function loadState() {
    const raw = readStorage(STORAGE_KEY);
    if (!raw) {
      state.songs = cloneSamples();
      state.activeId = state.songs[0]?.id || '';
      return;
    }
    try {
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object') throw Error('Invalid root');
      const songs = Array.isArray(parsed.songs)
        ? parsed.songs
            .filter(s => s && typeof s.id === 'string' && typeof s.source === 'string')
            .map(s => ({
              id: s.id,
              isSample: Boolean(s.isSample),
              updatedAt: typeof s.updatedAt === 'string' ? s.updatedAt : new Date().toISOString(),
              source: s.source
            }))
        : [];
      state.songs = songs.length ? songs : cloneSamples();
      const prefs = parsed.prefs && typeof parsed.prefs === 'object' ? parsed.prefs : {};
      state.prefs = {
        view: ['edit', 'split', 'sheet'].includes(prefs.view) ? prefs.view : null,
        accidental: ['auto', 'sharp', 'flat'].includes(prefs.accidental) ? prefs.accidental : 'auto',
        fontSize: Number.isFinite(prefs.fontSize) ? clamp(Math.round(prefs.fontSize), 12, 28) : 16,
        columns: prefs.columns === 2 ? 2 : 1,
        chordsOnly: Boolean(prefs.chordsOnly),
        nashville: Boolean(prefs.nashville),
        scrollSpeed: Number.isFinite(prefs.scrollSpeed) ? clamp(Number(prefs.scrollSpeed), 0.5, 3.0) : 1.0
      };
      const ss = parsed.songState && typeof parsed.songState === 'object' ? parsed.songState : {};
      songState = {};
      for (const [id, v] of Object.entries(ss)) {
        if (v && typeof v === 'object') {
          songState[id] = {
            transpose: Number.isInteger(v.transpose) ? clamp(v.transpose, -11, 11) : 0,
            capo: Number.isInteger(v.capo) ? clamp(v.capo, 0, 11) : 0
          };
        }
      }
      state.activeId = state.songs.some(s => s.id === parsed.activeId)
        ? parsed.activeId
        : (state.songs[0]?.id || '');
    } catch {
      // Corrupt saved data fallback
      state.songs = cloneSamples();
      state.prefs = { ...DEFAULT_PREFS };
      songState = {};
      state.activeId = state.songs[0]?.id || '';
    }
  }

  function persistNow() {
    clearTimeout(saveTimer);
    saveTimer = null;
    try {
      const payload = JSON.stringify({
        songs: state.songs,
        activeId: state.activeId,
        prefs: state.prefs,
        songState
      });
      writeStorage(STORAGE_KEY, payload);
    } catch {
      storageOk = false;
    }
  }

  function scheduleSave() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(persistNow, 220);
  }

  function getActiveSong() {
    let song = state.songs.find(s => s.id === state.activeId);
    if (!song && state.songs.length) {
      song = state.songs[0];
      state.activeId = song.id;
    }
    return song || null;
  }

  function getSongAdjust(id) {
    if (!songState[id]) songState[id] = { transpose: 0, capo: 0 };
    return songState[id];
  }

  function extractTitle(source) {
    const parsed = M.parseSong(source);
    if (parsed.meta.title) return parsed.meta.title;
    const firstNonEmpty = String(source || '').split('\n').map(l => l.trim()).find(l => l && !l.startsWith('{'));
    return firstNonEmpty ? firstNonEmpty.replace(/\[[^\]]+\]/g, '').trim().slice(0, 40) || ui('untitled') : ui('untitled');
  }

  function ui(key) {
    return typeof getUiText === 'function' ? getUiText(currentLang, key) : key;
  }

  function msg(key) {
    const dict = messages[currentLang] || messages.en;
    return dict[key] || messages.en[key] || key;
  }

  // Toast feedback (top-layer popover so it stays visible above <dialog>)
  function showToast(text) {
    if (!el.toast) return;
    el.toast.textContent = text;
    clearTimeout(toastTimer);
    if (typeof el.toast.showPopover === 'function') {
      try {
        if (!el.toast.matches(':popover-open')) el.toast.showPopover();
      } catch {
        el.toast.classList.add('show');
      }
    } else {
      el.toast.classList.add('show');
    }
    toastTimer = setTimeout(() => {
      if (typeof el.toast.hidePopover === 'function') {
        try {
          if (el.toast.matches(':popover-open')) el.toast.hidePopover();
        } catch { /* ignore */ }
      }
      el.toast.classList.remove('show');
    }, 1900);
  }

  // Language resolution following languages.md priority order
  function resolveLanguage() {
    const params = new URLSearchParams(location.search);
    const paramLang = matchLanguage(params.get('lang'));
    if (paramLang) return { lang: paramLang, manual: null };
    const saved = matchLanguage(readStorage(LANG_KEY));
    if (saved) return { lang: saved, manual: saved };
    return { lang: detectLanguage(navigator.languages, navigator.language), manual: null };
  }

  function populateLanguageSelect() {
    el.language.replaceChildren();
    const autoOpt = document.createElement('option');
    autoOpt.value = '';
    autoOpt.textContent = msg('auto');
    el.language.append(autoOpt);
    // Highlight bilingual Beta options first, keep all 18 template languages selectable
    const priority = ['zh-TW', 'en'];
    const rest = VALID_LANGS.filter(c => !priority.includes(c));
    for (const code of [...priority, ...rest]) {
      const opt = document.createElement('option');
      opt.value = code;
      opt.textContent = messages[code].name;
      el.language.append(opt);
    }
  }

  function applyLanguage(lang, selectValue) {
    currentLang = messages[lang] ? lang : 'en';
    document.documentElement.lang = currentLang;
    document.documentElement.dir = currentLang === 'ar' ? 'rtl' : 'ltr';
    if (selectValue !== undefined) el.language.value = selectValue;

    // Template data-text keys (all 18 languages)
    for (const node of document.querySelectorAll('[data-text]')) {
      const key = node.dataset.text;
      if (key === 'browserUpdates' && typeof installedMode !== 'undefined' && installedMode) {
        node.textContent = msg('updates');
      } else {
        node.textContent = msg(key);
      }
    }
    // Bilingual product keys (en + zh-TW, fallback en)
    for (const node of document.querySelectorAll('[data-ui]')) {
      node.textContent = ui(node.dataset.ui);
    }
    el.appTitle.textContent = ui('appName');
    document.title = ui('appName');
    el.language.setAttribute('aria-label', msg('language'));
    el.help.setAttribute('aria-label', msg('help'));
    el.close.setAttribute('aria-label', msg('close'));
    el.optionsClose.setAttribute('aria-label', msg('close'));
    el.libraryClose.setAttribute('aria-label', msg('close'));
    el.songSelect.setAttribute('aria-label', ui('songSelectLabel'));
    el.transposeDown.setAttribute('aria-label', ui('transposeDown'));
    el.transposeUp.setAttribute('aria-label', ui('transposeUp'));
    el.transposeReset.setAttribute('aria-label', ui('transposeReset'));
    el.scrollSlow.setAttribute('aria-label', ui('scrollSpeedDown'));
    el.scrollFast.setAttribute('aria-label', ui('scrollSpeedUp'));
    el.editor.setAttribute('placeholder', ui('editorPlaceholder'));
    el.editor.setAttribute('aria-label', ui('editorTitle'));
    el.scrollLabel.textContent = ui(isScrolling ? 'scrollStop' : 'scrollStart');
    if (el.feedback) {
      el.feedback.setAttribute('href', 'https://peterkuo.github.io/webApps/feedback/?app=lead-sheet&lang=' + encodeURIComponent(currentLang));
    }
    // Rebuild localized auto option & capo labels
    if (el.language.options[0]) el.language.options[0].textContent = msg('auto');
    populateCapoSelect();
    renderSongSelect();
    renderLibraryList();
    renderSheet();
  }

  function populateCapoSelect() {
    const song = getActiveSong();
    const curCapo = song ? getSongAdjust(song.id).capo : 0;
    el.capoSelect.replaceChildren();
    for (let i = 0; i <= 11; i++) {
      const opt = document.createElement('option');
      opt.value = String(i);
      opt.textContent = i === 0 ? ui('capoOff') : (currentLang === 'zh-TW' ? `第 ${i} ${ui('capoFret')}` : `${ui('capoFret')} ${i}`);
      el.capoSelect.append(opt);
    }
    el.capoSelect.value = String(curCapo);
  }

  // View Mode
  function effectiveView() {
    if (state.prefs.view) return state.prefs.view;
    return window.matchMedia('(min-width: 900px)').matches ? 'split' : 'sheet';
  }

  function applyView() {
    const v = effectiveView();
    document.body.dataset.view = v;
    el.modeEdit.setAttribute('aria-pressed', String(v === 'edit'));
    el.modeSplit.setAttribute('aria-pressed', String(v === 'split'));
    el.modeSheet.setAttribute('aria-pressed', String(v === 'sheet'));
  }

  // Undo helpers
  function pushUndo(snapshot) {
    undoStack.push(snapshot);
    if (undoStack.length > 20) undoStack.shift();
    el.undoBtn.disabled = false;
  }

  function performUndo() {
    const last = undoStack.pop();
    if (!last) {
      el.undoBtn.disabled = true;
      return;
    }
    if (last.type === 'source') {
      const song = state.songs.find(s => s.id === last.id);
      if (song) {
        song.source = last.source;
        song.updatedAt = new Date().toISOString();
        state.activeId = song.id;
        el.editor.value = song.source;
      }
    } else if (last.type === 'delete') {
      state.songs.splice(last.index, 0, last.song);
      state.activeId = last.song.id;
      if (last.adjust) songState[last.song.id] = last.adjust;
      el.editor.value = last.song.source;
    }
    el.undoBtn.disabled = undoStack.length === 0;
    persistNow();
    renderAll();
    showToast(ui('undoDone'));
  }

  // Render Song Select
  function renderSongSelect() {
    el.songSelect.replaceChildren();
    for (const song of state.songs) {
      const opt = document.createElement('option');
      opt.value = song.id;
      opt.textContent = extractTitle(song.source);
      el.songSelect.append(opt);
    }
    if (state.activeId) el.songSelect.value = state.activeId;
  }

  // Render Library Dialog list
  function renderLibraryList() {
    el.songList.replaceChildren();
    for (const song of state.songs) {
      const parsed = M.parseSong(song.source);
      const adj = getSongAdjust(song.id);
      const li = document.createElement('li');
      li.className = 'song-item' + (song.id === state.activeId ? ' active' : '');

      const openBtn = document.createElement('button');
      openBtn.type = 'button';
      openBtn.className = 'song-item-open';
      const title = document.createElement('span');
      title.className = 'song-item-title';
      title.textContent = extractTitle(song.source);
      const meta = document.createElement('span');
      meta.className = 'song-item-meta';
      const parts = [];
      if (parsed.meta.key) parts.push(M.formatPrettyAcc(M.transposeKeyName(parsed.meta.key, adj.transpose, state.prefs.accidental)));
      if (parsed.meta.tempo) parts.push(parsed.meta.tempo + ' BPM');
      if (song.isSample) parts.push(ui('sampleBadge'));
      meta.textContent = parts.join(' · ') || '—';
      openBtn.append(title, meta);
      openBtn.addEventListener('click', () => {
        selectSong(song.id);
        el.libraryDialog.close();
      });

      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'song-item-del' + (deleteArmedId === song.id ? ' armed' : '');
      delBtn.textContent = deleteArmedId === song.id ? ui('confirmDelete') : ui('deleteSong');
      delBtn.disabled = state.songs.length <= 1;
      delBtn.addEventListener('click', () => handleDeleteSong(song.id));

      li.append(openBtn, delBtn);
      el.songList.append(li);
    }
  }

  function handleDeleteSong(id) {
    if (state.songs.length <= 1) return;
    if (deleteArmedId !== id) {
      deleteArmedId = id;
      clearTimeout(deleteArmTimer);
      deleteArmTimer = setTimeout(() => {
        deleteArmedId = '';
        renderLibraryList();
      }, 3000);
      renderLibraryList();
      return;
    }
    deleteArmedId = '';
    clearTimeout(deleteArmTimer);
    const idx = state.songs.findIndex(s => s.id === id);
    if (idx === -1) return;
    const [removed] = state.songs.splice(idx, 1);
    const adj = songState[id] ? { ...songState[id] } : null;
    pushUndo({ type: 'delete', song: removed, index: idx, adjust: adj });
    delete songState[id];
    if (state.activeId === id) {
      state.activeId = state.songs[Math.max(0, idx - 1)].id;
      el.editor.value = getActiveSong().source;
    }
    persistNow();
    renderAll();
    showToast(ui('deletedSong'));
  }

  function selectSong(id) {
    const song = state.songs.find(s => s.id === id);
    if (!song) return;
    stopScroll();
    persistNow();
    state.activeId = song.id;
    el.editor.value = song.source;
    persistNow();
    renderAll();
    window.scrollTo({ top: 0, behavior: 'auto' });
  }

  // Render diatonic quick-insert chips for the current song's effective play key
  function renderChordPalette(baseKey, shift) {
    el.chordPalette.replaceChildren();
    const chords = M.getDiatonicPalette(baseKey || 'C', shift, state.prefs.accidental);
    for (const ch of chords) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'palette-chip';
      btn.textContent = M.formatPrettyAcc(ch);
      btn.setAttribute('aria-label', ui('quickInsert') + ' ' + ch);
      btn.addEventListener('click', () => insertChordAtCursor(ch));
      el.chordPalette.append(btn);
    }
  }

  function insertChordAtCursor(chord) {
    const song = getActiveSong();
    if (!song) return;
    pushUndo({ type: 'source', id: song.id, source: el.editor.value });
    const start = el.editor.selectionStart ?? el.editor.value.length;
    const end = el.editor.selectionEnd ?? start;
    const tag = '[' + chord + ']';
    const val = el.editor.value;
    el.editor.value = val.slice(0, start) + tag + val.slice(end);
    song.source = el.editor.value;
    song.updatedAt = new Date().toISOString();
    el.editor.focus({ preventScroll: true });
    el.editor.setSelectionRange(start + tag.length, start + tag.length);
    scheduleSave();
    renderSheet();
    renderSongSelect();
  }

  // Render Lead Sheet (100% safe DOM construction via createElement + textContent)
  function renderSheet() {
    const song = getActiveSong();
    if (!song) return;
    const adj = getSongAdjust(song.id);
    const parsed = M.parseSong(song.source);
    const baseKey = parsed.meta.key || 'C';
    const soundingKey = M.transposeKeyName(baseKey, adj.transpose, state.prefs.accidental);
    const shift = adj.transpose - adj.capo;
    const playKey = M.transposeKeyName(baseKey, shift, state.prefs.accidental);
    const useSharps = M.shouldUseSharps(playKey, state.prefs.accidental);

    // Update transpose readout
    el.keyDisplay.textContent = M.formatPrettyAcc(soundingKey || 'C');
    el.shiftDisplay.textContent = adj.transpose === 0 ? ui('resetKey') : (adj.transpose > 0 ? '+' + adj.transpose : String(adj.transpose));

    // Update sheet options UI sync
    el.capoSelect.value = String(adj.capo);
    el.accAutoBtn.setAttribute('aria-pressed', String(state.prefs.accidental === 'auto'));
    el.accSharpBtn.setAttribute('aria-pressed', String(state.prefs.accidental === 'sharp'));
    el.accFlatBtn.setAttribute('aria-pressed', String(state.prefs.accidental === 'flat'));
    el.col1Btn.setAttribute('aria-pressed', String(state.prefs.columns === 1));
    el.col2Btn.setAttribute('aria-pressed', String(state.prefs.columns === 2));
    el.fontSizeVal.textContent = state.prefs.fontSize + 'px';
    el.chordsOnlyCheck.checked = state.prefs.chordsOnly;
    el.nashvilleCheck.checked = state.prefs.nashville;
    document.documentElement.style.setProperty('--sheet-font', state.prefs.fontSize + 'px');

    renderChordPalette(baseKey, shift);

    // Sheet header
    el.sheetTitle.textContent = parsed.meta.title || ui('untitled');
    el.sheetArtist.textContent = parsed.meta.artist || '';
    el.sheetMeta.replaceChildren();

    const addPill = (text, accent = false) => {
      const span = document.createElement('span');
      span.className = 'meta-pill' + (accent ? ' accent' : '');
      span.textContent = text;
      el.sheetMeta.append(span);
    };
    if (parsed.meta.key || adj.transpose !== 0) {
      addPill(`${ui('keyPrefix')} ${M.formatPrettyAcc(soundingKey)}`, true);
    }
    if (adj.capo > 0) {
      addPill(`${ui('capoLabel')} ${adj.capo} · ${ui('playPrefix')} ${M.formatPrettyAcc(playKey)}`, true);
    }
    if (parsed.meta.tempo) addPill(`${parsed.meta.tempo} BPM`);
    if (parsed.meta.time) addPill(parsed.meta.time);
    if (state.prefs.nashville) addPill('1–7');

    // Sheet body
    el.sheetBody.className = 'sheet-body' +
      (state.prefs.columns === 2 ? ' cols-2' : '') +
      (state.prefs.chordsOnly ? ' chords-only' : '');
    el.sheetBody.replaceChildren();

    if (!parsed.blocks.length) {
      const empty = document.createElement('div');
      empty.className = 'empty-sheet';
      const strong = document.createElement('strong');
      strong.textContent = ui('emptySheetTitle');
      const hint = document.createElement('p');
      hint.textContent = ui('emptySheetHint');
      empty.append(strong, hint);
      el.sheetBody.append(empty);
      return;
    }

    const fmtChord = raw => M.formatChordLabel(raw, {
      shift,
      useSharps,
      nashville: state.prefs.nashville,
      keyStr: baseKey,
      soundingShift: adj.transpose,
      pretty: true,
      accidental: state.prefs.accidental
    });

    for (const block of parsed.blocks) {
      const section = document.createElement('section');
      section.className = 'song-section' + (block.kind !== 'default' ? ' ' + block.kind : '');
      if (block.label) {
        const label = document.createElement('h2');
        label.className = 'section-label';
        label.textContent = block.label;
        section.append(label);
      }

      for (const ln of block.lines) {
        if (ln.type === 'blank') {
          const gap = document.createElement('div');
          gap.className = 'blank-gap';
          section.append(gap);
          continue;
        }
        if (ln.type === 'comment') {
          const p = document.createElement('p');
          p.className = 'song-comment';
          p.textContent = ln.text;
          section.append(p);
          continue;
        }
        if (ln.type === 'chordbar') {
          const row = document.createElement('div');
          row.className = 'chordbar-row';
          row.dir = 'ltr';
          for (const tok of ln.tokens) {
            const span = document.createElement('span');
            if (tok.isBar) {
              span.className = 'bar-sep';
              span.textContent = tok.chord;
            } else {
              span.className = 'bar-chord';
              span.textContent = fmtChord(tok.chord);
            }
            row.append(span);
          }
          section.append(row);
          continue;
        }
        if (ln.type === 'lyric') {
          if (state.prefs.chordsOnly) {
            const chs = ln.segments.filter(s => s.chord).map(s => fmtChord(s.chord));
            if (chs.length) {
              const row = document.createElement('div');
              row.className = 'chord-only-row';
              row.dir = 'ltr';
              for (const ch of chs) {
                const span = document.createElement('span');
                span.textContent = ch;
                row.append(span);
              }
              section.append(row);
            }
            continue;
          }
          if (!ln.hasChord) {
            const row = document.createElement('div');
            row.className = 'lyric-line no-chord';
            row.textContent = ln.segments.map(s => s.lyric).join('');
            section.append(row);
            continue;
          }
          const row = document.createElement('div');
          row.className = 'lyric-line';
          for (const seg of ln.segments) {
            const box = document.createElement('span');
            box.className = 'seg';
            const chordSpan = document.createElement('span');
            chordSpan.className = 'seg-chord' + (seg.chord ? '' : ' empty');
            chordSpan.dir = 'ltr';
            chordSpan.textContent = seg.chord ? fmtChord(seg.chord) : '\u00a0';
            const lyricSpan = document.createElement('span');
            lyricSpan.className = 'seg-lyric';
            lyricSpan.textContent = seg.lyric || '\u00a0';
            box.append(chordSpan, lyricSpan);
            row.append(box);
          }
          section.append(row);
        }
      }
      el.sheetBody.append(section);
    }
  }

  function renderAll() {
    applyView();
    renderSongSelect();
    renderLibraryList();
    renderSheet();
    el.undoBtn.disabled = undoStack.length === 0;
  }

  // Auto-scroll engine (smooth delta-time requestAnimationFrame)
  function updateScrollUI() {
    el.scrollToggle.setAttribute('aria-pressed', String(isScrolling));
    el.scrollLabel.textContent = ui(isScrolling ? 'scrollStop' : 'scrollStart');
    el.scrollDock.hidden = !isScrolling;
    el.scrollSpeedText.textContent = state.prefs.scrollSpeed.toFixed(1) + '×';
    el.scrollIcon.replaceChildren();
    const ns = 'http://www.w3.org/2000/svg';
    if (isScrolling) {
      const r1 = document.createElementNS(ns, 'rect');
      r1.setAttribute('x', '6'); r1.setAttribute('y', '5'); r1.setAttribute('width', '4'); r1.setAttribute('height', '14'); r1.setAttribute('rx', '1');
      const r2 = document.createElementNS(ns, 'rect');
      r2.setAttribute('x', '14'); r2.setAttribute('y', '5'); r2.setAttribute('width', '4'); r2.setAttribute('height', '14'); r2.setAttribute('rx', '1');
      el.scrollIcon.append(r1, r2);
    } else {
      const poly = document.createElementNS(ns, 'polygon');
      poly.setAttribute('points', '6 4 20 12 6 20 6 4');
      el.scrollIcon.append(poly);
    }
  }

  function scrollStep(ts) {
    if (!isScrolling) return;
    if (!scrollLastTime) scrollLastTime = ts;
    const dt = Math.min((ts - scrollLastTime) / 1000, 0.12);
    scrollLastTime = ts;
    const pxPerSec = 34 * state.prefs.scrollSpeed;
    scrollAccum += pxPerSec * dt;
    if (scrollAccum >= 1) {
      const delta = Math.floor(scrollAccum);
      scrollAccum -= delta;
      window.scrollBy(0, delta);
      const maxScroll = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
      if (window.scrollY >= maxScroll - 2) {
        stopScroll();
        showToast(ui('scrollDone'));
        return;
      }
    }
    scrollRaf = requestAnimationFrame(scrollStep);
  }

  function startScroll() {
    if (isScrolling) return;
    // In edit-only mode on mobile, switch to sheet view automatically so scrolling makes sense
    if (effectiveView() === 'edit') {
      state.prefs.view = 'sheet';
      applyView();
    }
    isScrolling = true;
    scrollLastTime = 0;
    scrollAccum = 0;
    updateScrollUI();
    scrollRaf = requestAnimationFrame(scrollStep);
  }

  function stopScroll() {
    isScrolling = false;
    if (scrollRaf !== null) {
      cancelAnimationFrame(scrollRaf);
      scrollRaf = null;
    }
    scrollLastTime = 0;
    scrollAccum = 0;
    updateScrollUI();
  }

  // Expose busy guard for site.js manual update reload protection
  window.isLeadSheetBusy = () => isScrolling || Boolean(document.querySelector('dialog[open]'));

  // File download & clipboard helpers
  function safeFileStem(name) {
    const clean = String(name || 'lead-sheet').trim().replace(/[<>:"/\\|?*\x00-\x1f]/g, '-').slice(0, 60);
    return clean || 'lead-sheet';
  }

  function downloadFile(filename, content, mime) {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.setAttribute('href', url);
    a.download = filename;
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  async function copyString(text, okMsg) {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(text);
        showToast(okMsg);
        return;
      }
    } catch { /* fallback below */ }
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.append(ta);
      ta.select();
      const ok = document.execCommand('copy');
      ta.remove();
      showToast(ok ? okMsg : ui('copyFailed'));
    } catch {
      showToast(ui('copyFailed'));
    }
  }

  // Event bindings
  function bindEvents() {
    el.language.addEventListener('change', () => {
      const val = el.language.value;
      if (val) {
        writeStorage(LANG_KEY, val);
        applyLanguage(val, val);
      } else {
        removeStorage(LANG_KEY);
        applyLanguage(detectLanguage(navigator.languages, navigator.language), '');
      }
    });

    el.help.addEventListener('click', () => el.helpDialog.showModal());
    el.optionsBtn.addEventListener('click', () => el.optionsDialog.showModal());
    el.libraryBtn.addEventListener('click', () => {
      deleteArmedId = '';
      renderLibraryList();
      el.libraryDialog.showModal();
    });

    // Backdrop click closes native dialogs cleanly
    for (const dlg of [el.helpDialog, el.optionsDialog, el.libraryDialog]) {
      dlg.addEventListener('click', ev => {
        if (ev.target === dlg) dlg.close();
      });
    }

    el.songSelect.addEventListener('change', () => selectSong(el.songSelect.value));

    el.transposeDown.addEventListener('click', () => {
      const song = getActiveSong();
      if (!song) return;
      const adj = getSongAdjust(song.id);
      adj.transpose = adj.transpose - 1 < -11 ? 0 : adj.transpose - 1;
      scheduleSave();
      renderSheet();
      renderLibraryList();
    });

    el.transposeUp.addEventListener('click', () => {
      const song = getActiveSong();
      if (!song) return;
      const adj = getSongAdjust(song.id);
      adj.transpose = (adj.transpose + 1) > 11 ? 0 : adj.transpose + 1;
      scheduleSave();
      renderSheet();
      renderLibraryList();
    });

    el.transposeReset.addEventListener('click', () => {
      const song = getActiveSong();
      if (!song) return;
      const adj = getSongAdjust(song.id);
      adj.transpose = 0;
      scheduleSave();
      renderSheet();
      renderLibraryList();
    });

    for (const [btn, mode] of [[el.modeEdit, 'edit'], [el.modeSplit, 'split'], [el.modeSheet, 'sheet']]) {
      btn.addEventListener('click', () => {
        state.prefs.view = mode;
        if (mode === 'edit') stopScroll();
        applyView();
        scheduleSave();
      });
    }

    el.scrollToggle.addEventListener('click', () => (isScrolling ? stopScroll() : startScroll()));
    el.scrollDockStop.addEventListener('click', stopScroll);
    el.scrollSlow.addEventListener('click', () => {
      state.prefs.scrollSpeed = clamp(Math.round((state.prefs.scrollSpeed - 0.25) * 100) / 100, 0.5, 3.0);
      updateScrollUI();
      scheduleSave();
    });
    el.scrollFast.addEventListener('click', () => {
      state.prefs.scrollSpeed = clamp(Math.round((state.prefs.scrollSpeed + 0.25) * 100) / 100, 0.5, 3.0);
      updateScrollUI();
      scheduleSave();
    });

    el.printBtn.addEventListener('click', () => {
      stopScroll();
      window.print();
    });

    // Editor live sync
    el.editor.addEventListener('input', () => {
      const song = getActiveSong();
      if (!song) return;
      song.source = el.editor.value;
      song.updatedAt = new Date().toISOString();
      scheduleSave();
      renderSheet();
      renderSongSelect();
    });

    el.alignBtn.addEventListener('click', () => {
      const song = getActiveSong();
      if (!song) return;
      const before = el.editor.value;
      const after = M.convertTwoLineToChordPro(before);
      if (after === before) {
        showToast(ui('alignNone'));
        return;
      }
      pushUndo({ type: 'source', id: song.id, source: before });
      el.editor.value = after;
      song.source = after;
      song.updatedAt = new Date().toISOString();
      persistNow();
      renderSheet();
      renderSongSelect();
      showToast(ui('alignDone'));
    });

    el.undoBtn.addEventListener('click', performUndo);

    el.clearBtn.addEventListener('click', () => {
      const song = getActiveSong();
      if (!song || !el.editor.value) return;
      pushUndo({ type: 'source', id: song.id, source: el.editor.value });
      el.editor.value = '';
      song.source = '';
      song.updatedAt = new Date().toISOString();
      persistNow();
      renderSheet();
      renderSongSelect();
      showToast(ui('clearDone'));
    });

    // Options Dialog controls
    el.capoSelect.addEventListener('change', () => {
      const song = getActiveSong();
      if (!song) return;
      const adj = getSongAdjust(song.id);
      adj.capo = clamp(Number(el.capoSelect.value) || 0, 0, 11);
      scheduleSave();
      renderSheet();
    });

    for (const [btn, pref] of [[el.accAutoBtn, 'auto'], [el.accSharpBtn, 'sharp'], [el.accFlatBtn, 'flat']]) {
      btn.addEventListener('click', () => {
        state.prefs.accidental = pref;
        scheduleSave();
        renderSheet();
        renderLibraryList();
      });
    }

    el.fontDownBtn.addEventListener('click', () => {
      state.prefs.fontSize = clamp(state.prefs.fontSize - 1, 12, 28);
      scheduleSave();
      renderSheet();
    });
    el.fontUpBtn.addEventListener('click', () => {
      state.prefs.fontSize = clamp(state.prefs.fontSize + 1, 12, 28);
      scheduleSave();
      renderSheet();
    });

    el.col1Btn.addEventListener('click', () => {
      state.prefs.columns = 1;
      scheduleSave();
      renderSheet();
    });
    el.col2Btn.addEventListener('click', () => {
      state.prefs.columns = 2;
      scheduleSave();
      renderSheet();
    });

    el.chordsOnlyCheck.addEventListener('change', () => {
      state.prefs.chordsOnly = el.chordsOnlyCheck.checked;
      scheduleSave();
      renderSheet();
    });
    el.nashvilleCheck.addEventListener('change', () => {
      state.prefs.nashville = el.nashvilleCheck.checked;
      scheduleSave();
      renderSheet();
    });

    // Library actions
    el.newSongBtn.addEventListener('click', () => {
      const id = generateId();
      const song = {
        id,
        isSample: false,
        updatedAt: new Date().toISOString(),
        source: ui('newSongTemplate')
      };
      state.songs.unshift(song);
      state.activeId = id;
      el.editor.value = song.source;
      persistNow();
      renderAll();
      el.libraryDialog.close();
      state.prefs.view = window.matchMedia('(min-width: 900px)').matches ? 'split' : 'edit';
      applyView();
      el.editor.focus({ preventScroll: true });
    });

    el.duplicateSongBtn.addEventListener('click', () => {
      const cur = getActiveSong();
      if (!cur) return;
      const id = generateId();
      const copy = {
        id,
        isSample: false,
        updatedAt: new Date().toISOString(),
        source: cur.source
      };
      const curAdj = getSongAdjust(cur.id);
      songState[id] = { ...curAdj };
      state.songs.unshift(copy);
      state.activeId = id;
      el.editor.value = copy.source;
      persistNow();
      renderAll();
    });

    // Backup & Export
    el.copyTextBtn.addEventListener('click', () => {
      const song = getActiveSong();
      if (!song) return;
      const adj = getSongAdjust(song.id);
      const text = M.exportPlainText(song.source, {
        transpose: adj.transpose,
        capo: adj.capo,
        accidental: state.prefs.accidental,
        nashville: state.prefs.nashville,
        chordsOnly: state.prefs.chordsOnly
      });
      copyString(text, ui('copiedText'));
    });

    el.exportChoBtn.addEventListener('click', () => {
      const song = getActiveSong();
      if (!song) return;
      const adj = getSongAdjust(song.id);
      const cho = M.exportTransposedChordPro(song.source, {
        transpose: adj.transpose,
        capo: adj.capo,
        accidental: state.prefs.accidental
      });
      downloadFile(safeFileStem(extractTitle(song.source)) + '.cho', cho, 'text/plain;charset=utf-8');
      showToast(ui('choSaved'));
    });

    el.importChoBtn.addEventListener('click', () => el.importChoInput.click());
    el.importChoInput.addEventListener('change', async () => {
      const file = el.importChoInput.files?.[0];
      el.importChoInput.value = '';
      if (!file) return;
      try {
        const text = await file.text();
        if (!text.trim()) throw Error('Empty file');
        const id = generateId();
        state.songs.unshift({
          id,
          isSample: false,
          updatedAt: new Date().toISOString(),
          source: text.replaceAll('\r\n', '\n')
        });
        state.activeId = id;
        el.editor.value = text.replaceAll('\r\n', '\n');
        persistNow();
        renderAll();
        showToast(ui('importSuccess'));
      } catch {
        showToast(ui('importInvalid'));
      }
    });

    el.exportJsonBtn.addEventListener('click', () => {
      persistNow();
      const date = new Date().toISOString().slice(0, 10);
      const payload = JSON.stringify({
        app: 'lead-sheet',
        schema: 1,
        exportedAt: new Date().toISOString(),
        songs: state.songs,
        songState,
        prefs: state.prefs
      }, null, 2);
      downloadFile(`lead-sheet-backup-${date}.json`, payload, 'application/json;charset=utf-8');
      showToast(ui('backupSaved'));
    });

    el.importJsonBtn.addEventListener('click', () => el.importJsonInput.click());
    el.importJsonInput.addEventListener('change', async () => {
      const file = el.importJsonInput.files?.[0];
      el.importJsonInput.value = '';
      if (!file) return;
      try {
        const raw = await file.text();
        const data = JSON.parse(raw);
        if (!data || !Array.isArray(data.songs)) throw Error('Invalid backup');
        const imported = data.songs.filter(s => s && typeof s.source === 'string' && s.source.trim().length > 0);
        if (!imported.length) throw Error('No valid songs');
        const existingIds = new Set(state.songs.map(s => s.id));
        for (const s of imported) {
          const newId = (!s.id || existingIds.has(s.id)) ? generateId() : String(s.id);
          existingIds.add(newId);
          state.songs.unshift({
            id: newId,
            isSample: Boolean(s.isSample),
            updatedAt: typeof s.updatedAt === 'string' ? s.updatedAt : new Date().toISOString(),
            source: s.source
          });
          if (data.songState && typeof s.id === 'string' && data.songState[s.id]) {
            const v = data.songState[s.id];
            songState[newId] = {
              transpose: Number.isInteger(v.transpose) ? clamp(v.transpose, -11, 11) : 0,
              capo: Number.isInteger(v.capo) ? clamp(v.capo, 0, 11) : 0
            };
          }
        }
        state.activeId = state.songs[0].id;
        el.editor.value = state.songs[0].source;
        persistNow();
        renderAll();
        showToast(ui('importSuccess'));
      } catch {
        showToast(ui('importInvalid'));
      }
    });

    // Share clean tool URL (R053: inside Help top, zero user content)
    el.shareBtn.addEventListener('click', async () => {
      const shareUrl = location.protocol === 'file:'
        ? 'https://peterkuo.github.io/lead-sheet/'
        : location.origin + location.pathname;
      if (navigator.share) {
        try {
          await navigator.share({ title: ui('appName'), url: shareUrl });
          return;
        } catch (err) {
          if (err && err.name === 'AbortError') return;
        }
      }
      copyString(shareUrl, ui('shareDone'));
    });

    // Keyboard shortcuts: Space toggles auto-scroll when not editing text
    document.addEventListener('keydown', ev => {
      if (ev.code !== 'Space' || ev.ctrlKey || ev.metaKey || ev.altKey) return;
      const tag = document.activeElement?.tagName;
      if (tag === 'TEXTAREA' || tag === 'INPUT' || tag === 'SELECT' || tag === 'BUTTON') return;
      if (document.querySelector('dialog[open]')) return;
      ev.preventDefault();
      if (isScrolling) stopScroll();
      else startScroll();
    });

    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') {
        stopScroll();
        if (saveTimer !== null) persistNow();
      }
    });

    window.addEventListener('pagehide', () => {
      if (saveTimer !== null) persistNow();
    });
    window.addEventListener('resize', () => {
      if (!state.prefs.view) applyView();
    });
  }

  // Boot
  el.version.textContent = typeof RELEASE === 'string' ? RELEASE : 'v001';
  loadState();
  populateLanguageSelect();
  const { lang, manual } = resolveLanguage();
  const active = getActiveSong();
  if (active) el.editor.value = active.source;
  applyLanguage(lang, manual ?? '');
  updateScrollUI();
  bindEvents();
  renderAll();
  if (!storageOk) showToast(ui('storageWarning'));
})();
