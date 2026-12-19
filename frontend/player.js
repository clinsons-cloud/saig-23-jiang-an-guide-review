// One native audio element. Each resource and each play attempt has its own token.
// A cancelled Promise must never pause (or change) the newer resource.
function createPlayer(audio, onChange = () => {}) {
  let queue = [];
  let index = -1;
  let generation = 0;
  let attempt = 0;
  let unbind = () => {};
  let status = 'idle';
  let message = '选一栋老楼，听一个故事。';
  // Actual native completion only; queue selection, pause and next do not count.
  // Kept for this page/player lifetime, never in persistent storage.
  const completedPackIds = new Set();

  function getState() {
    const pack = queue[index] ?? null;
    const duration = Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : 0;
    const currentTime = Number.isFinite(audio.currentTime) ? Math.max(0, audio.currentTime) : 0;
    const progress = duration ? Math.min(1, currentTime / duration) : 0;
    const slides = pack?.slides ?? [];
    let slide = slides[0] ?? null;
    for (const candidate of slides) {
      if (candidate.progress <= progress) slide = candidate;
    }
    const subtitle = pack?.subtitles?.find(cue => cue.start <= currentTime && currentTime < cue.end) ?? null;
    return { status, message, pack, index, count: queue.length, currentTime, duration,
      progress, slide, subtitle, muted: audio.muted, canNext: index >= 0 && index < queue.length - 1,
      completedPackIds: [...completedPackIds] };
  }

  function emit() { onChange(getState()); }
  function update(next, text) { status = next; message = text; emit(); }
  function release() {
    generation++;
    attempt++;
    unbind();
    unbind = () => {};
    audio.pause();
    audio.removeAttribute('src');
    audio.load();
  }
  function stop() {
    release();
    queue = [];
    index = -1;
    update('idle', '选一栋老楼，听一个故事。');
  }

  function fail(error) {
    attempt++;
    audio.pause();
    if (error?.name === 'NotAllowedError') {
      update('blocked', '浏览器需要你的确认，请点击播放。');
    } else {
      update('error', '音频未就绪或加载失败。可点击播放重试，或先阅读文字。');
    }
  }

  function play() {
    const pack = queue[index];
    if (!pack?.audio) {
      if (pack) update('unavailable', '音频未就绪，请先阅读讲解文字。');
      return;
    }
    if (status === 'error' || status === 'completed') {
      loadSegment(index);
      return;
    }
    const resourceToken = generation;
    const playToken = ++attempt;
    update('loading', '正在加载语音讲解，可暂停或换一个问题。');
    try {
      const pending = audio.play();
      Promise.resolve(pending).then(() => {
        if (generation !== resourceToken || attempt !== playToken) return;
        update('playing', '正在播放语音讲解');
      }, (error) => {
        if (generation !== resourceToken || attempt !== playToken) return;
        fail(error);
      });
    } catch (error) {
      if (generation === resourceToken && attempt === playToken) fail(error);
    }
  }

  function loadSegment(nextIndex, autoplay = true) {
    release();
    index = nextIndex;
    const pack = queue[index];
    if (!pack?.audio) {
      update('unavailable', '音频未就绪，请先阅读讲解文字。');
      return;
    }
    audio.src = pack.audio;
    audio.load();
    const token = generation;
    const expectedSrc = audio.src;
    const current = () => generation === token && (!audio.currentSrc || audio.currentSrc === expectedSrc);
    function metadata() {
      if (!current()) return;
      if (pack.start > 0 && pack.start < audio.duration) audio.currentTime = pack.start;
      emit();
    }
    const progress = () => { if (current()) emit(); };
    const error = () => { if (current() && audio.error) fail(audio.error); };
    const waiting = () => {
      if (current() && status === 'playing' && !audio.paused) {
        update('loading', '音频正在缓冲，可暂停或先阅读文字。');
      }
    };
    const playing = () => {
      if (current() && status === 'loading' && !audio.paused) update('playing', '正在播放语音讲解');
    };
    const paused = () => {
      if (current() && audio.paused && !audio.ended && ['playing', 'loading'].includes(status)) {
        attempt++;
        update('paused', '讲解已暂停，点击继续。');
      }
    };
    const ended = () => {
      // A queued ended event from the previous resource is not evidence that the
      // newly loaded resource has ended. Inspect the native state as well.
      if (!current() || status !== 'playing' || !audio.ended
        || !Number.isFinite(audio.duration) || audio.duration <= 0
        || audio.currentTime < audio.duration - 0.1) return;
      if (typeof pack.id === 'string') completedPackIds.add(pack.id);
      if (index < queue.length - 1) loadSegment(index + 1);
      else update('completed', '本次讲解已结束。可以继续追问。');
    };
    const bindings = [['timeupdate', progress], ['loadedmetadata', metadata], ['durationchange', progress],
      ['ended', ended], ['error', error], ['waiting', waiting], ['playing', playing], ['pause', paused]];
    for (const [event, listener] of bindings) audio.addEventListener(event, listener);
    unbind = () => {
      for (const [event, listener] of bindings) audio.removeEventListener(event, listener);
    };
    update('ready', '讲解已选好，点击播放。');
    if (autoplay) play();
  }

  function setQueue(packs, { autoplay = true, emptyMessage } = {}) {
    stop();
    queue = [...packs];
    if (queue.length) loadSegment(0, autoplay);
    else if (typeof emptyMessage === 'string' && emptyMessage.trim()) update('skipped', emptyMessage);
  }
  function pause() {
    if (!queue[index] || !['playing', 'loading'].includes(status)) return;
    attempt++;
    audio.pause();
    update('paused', '讲解已暂停，点击继续。');
  }
  function replay() { if (index >= 0) loadSegment(index); }
  function next() { if (index >= 0 && index < queue.length - 1) loadSegment(index + 1); }
  function setMuted(muted) { audio.muted = Boolean(muted); emit(); }

  return { getState, setQueue, stop, play, pause, replay, next, setMuted };
}
// Move the existing input only; native dialog owns modality and focus containment.
function createInputPanel({ doc, dialog, slot, entry, input, closeButton, onChange }) {
  const view = doc.defaultView;
  let managedOpen = false;
  let origin = null;
  let viewport = null;

  const positive = value => Number.isFinite(value) && value > 0;

  function updateViewport() {
    if (!managedOpen) return;
    const visibleHeight = positive(viewport?.height) ? viewport.height
      : positive(view?.innerHeight) ? view.innerHeight : 404;
    const windowHeight = positive(view?.innerHeight) ? view.innerHeight : visibleHeight;
    const offsetTop = Number.isFinite(viewport?.offsetTop) ? Math.max(0, viewport.offsetTop) : 0;
    dialog.style.setProperty('--input-sheet-bottom', `${Math.max(0, windowHeight - visibleHeight - offsetTop)}px`);
    dialog.style.setProperty('--input-sheet-max-height', `${Math.max(128, Math.min(380, visibleHeight - 24))}px`);
  }

  function restoreEntry() {
    if (origin.parent) origin.parent.appendChild(entry);
    else entry.remove();
    entry.hidden = origin.hidden;
  }

  function close({ restoreFocus = true } = {}) {
    if (!managedOpen) return;
    // Clear ownership before native close, whose event may arrive asynchronously.
    managedOpen = false;
    viewport?.removeEventListener('resize', updateViewport);
    viewport?.removeEventListener('scroll', updateViewport);
    view?.removeEventListener('resize', updateViewport);
    viewport = null;
    const previousFocus = origin.focus;
    restoreEntry();
    origin = null;
    doc.body.classList.remove('question-dialog-open');
    if (dialog.open) dialog.close();
    if (restoreFocus) previousFocus?.focus?.({ preventScroll: true });
    onChange?.(false);
  }

  function open() {
    if (managedOpen) {
      input.focus({ preventScroll: true });
      return true;
    }
    // Unsupported browsers remain untouched; the caller provides inline fallback.
    if (typeof dialog?.showModal !== 'function') return false;
    origin = { parent: entry.parentNode, hidden: entry.hidden, focus: doc.activeElement };
    slot.appendChild(entry);
    entry.hidden = false;
    try {
      dialog.showModal();
    } catch (error) {
      const previousFocus = origin.focus;
      restoreEntry();
      origin = null;
      previousFocus?.focus?.({ preventScroll: true });
      throw error;
    }
    managedOpen = true;
    doc.body.classList.add('question-dialog-open');
    viewport = view?.visualViewport;
    viewport?.addEventListener('resize', updateViewport);
    viewport?.addEventListener('scroll', updateViewport);
    view?.addEventListener('resize', updateViewport);
    updateViewport();
    input.focus({ preventScroll: true });
    onChange?.(true);
    return true;
  }

  closeButton?.addEventListener('click', () => close());
  dialog?.addEventListener('cancel', event => {
    if (!managedOpen) return;
    event.preventDefault();
    close();
  });
  dialog?.addEventListener('close', () => {
    // A previous close event can be queued while a new modal is already open.
    if (!dialog.open) close();
  });
  view?.addEventListener('pagehide', () => close({ restoreFocus: false }));

  return { open, close, isOpen: () => managedOpen };
}
