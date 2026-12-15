import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import {
  CommandController,
  type Command,
  type ServiceFile,
  type ServiceItem,
  type Slide,
  parseReference,
  scriptureSlides,
  bookNameMap,
  createService,
  addItem,
  removeItem,
  parseLyrics,
  songSlides,
  type BibleCatalog,
  type Verse,
  DEFAULT_THEME,
  applyThemeToCss,
} from '@hydra/core';
import './style.css';

declare global {
  interface Window {
    hydra?: {
      platform: string;
      isAudience: () => boolean;
      sendAudienceCommand: (cmd: unknown) => void;
      onAudienceCommand: (handler: (cmd: unknown) => void) => () => void;
      onShortcut: (handler: (acc: string) => void) => () => void;
      registerShortcut: (acc: string) => void;
      unregisterAllShortcuts: () => void;
      saveService: (service: unknown) => Promise<{ ok: boolean; path?: string; error?: string }>;
      loadService: () => Promise<{
        ok: boolean;
        service?: unknown;
        path?: string;
        backupUsed?: boolean;
        error?: string;
      }>;
      loadBibleCatalog: () => Promise<{
        books: BibleCatalog['books'];
        verses: BibleCatalog['verses'];
        meta?: unknown;
        error?: string;
      }>;
      speechStart: (opts?: { deviceId?: string }) => Promise<{ ok: boolean }>;
      speechStop: () => Promise<{ ok: boolean }>;
      speechTestWav: (opts: { path: string; fakeTranscript?: string }) => Promise<{ ok: boolean }>;
      onSpeechEvent: (handler: (msg: unknown) => void) => () => void;
      importMedia: (sourcePath: string) => Promise<{ ok: boolean; path?: string; name?: string; error?: string }>;
      chooseMediaFile: () => Promise<{ ok: boolean; path?: string }>;
    };
  }
}

type LiveState =
  | { kind: 'empty' }
  | { kind: 'blank' }
  | { kind: 'logo' }
  | { kind: 'slide'; slide: Slide }
  | { kind: 'media'; path: string; mediaType: 'image' | 'video' };

const EMPTY_CATALOG: BibleCatalog = { books: [], verses: [] };

function useIsAudience(): boolean {
  return useMemo(
    () =>
      typeof window !== 'undefined' &&
      (window.hydra?.isAudience?.() ||
        new URLSearchParams(window.location.search).get('role') === 'audience'),
    [],
  );
}

function AudienceView() {
  const [live, setLive] = useState<LiveState>({ kind: 'empty' });

  useEffect(() => {
    const unsub = window.hydra?.onAudienceCommand?.((cmd: unknown) => {
      const c = cmd as {
        type: string;
        payload?: { text?: string; footer?: string; slideId?: string };
      };
      if (c.type === 'blank') setLive({ kind: 'blank' });
      else if (c.type === 'logo') setLive({ kind: 'logo' });
      else if (c.type === 'clear') setLive({ kind: 'empty' });
      else if (c.type === 'show-slide' && c.payload) {
        setLive({
          kind: 'slide',
          slide: {
            id: c.payload.slideId ?? 'live',
            text: c.payload.text ?? '',
            footer: c.payload.footer,
          },
        });
      } else if (c.type === 'show-media' && c.payload?.path) {
        const path = c.payload.path as string;
        const mediaType =
          /\.(mp4|webm|mov)$/i.test(path) ? 'video' : 'image';
        setLive({ kind: 'media', path, mediaType });
      }
    });
    return () => unsub?.();
  }, []);

  if (live.kind === 'blank' || live.kind === 'empty') {
    return <div className="audience blank" />;
  }
  if (live.kind === 'logo') {
    return (
      <div className="audience logo">
        <div className="logo-mark">Hydra.AI Worship</div>
      </div>
    );
  }
  if (live.kind === 'media') {
    if (live.mediaType === 'video') {
      return (
        <div className="audience media">
          <video src={live.path} autoPlay controls style={{ maxWidth: '100%', maxHeight: '100%' }} />
        </div>
      );
    }
    return (
      <div className="audience media">
        <img src={live.path} alt="" style={{ maxWidth: '100%', maxHeight: '100%', objectFit: 'contain' }} />
      </div>
    );
  }
  const style = applyThemeToCss(DEFAULT_THEME.scripture);
  return (
    <div className="audience slide-view" style={style}>
      <div className="audience-text">{live.slide.text}</div>
      {live.slide.footer ? (
        <div className="audience-footer">{live.slide.footer}</div>
      ) : null}
    </div>
  );
}

function OperatorApp() {
  const [service, setService] = useState<ServiceFile>(() => createService());
  const [catalog, setCatalog] = useState<BibleCatalog>(EMPTY_CATALOG);
  const [refInput, setRefInput] = useState('');
  const [searchInput, setSearchInput] = useState('');
  const [previewSlides, setPreviewSlides] = useState<Slide[]>([]);
  const [previewIndex, setPreviewIndex] = useState(0);
  const [live, setLive] = useState<LiveState>({ kind: 'empty' });
  const [status, setStatus] = useState('Ready');
  const [lyricsInput, setLyricsInput] = useState('');
  const [songTitle, setSongTitle] = useState('');
  const [autoMode, setAutoMode] = useState(false);
  const [speechLog, setSpeechLog] = useState<string>('Speech: idle');
  const [announcementText, setAnnouncementText] = useState('');
  const [mediaPreview, setMediaPreview] = useState<{ path: string } | null>(null);

  const typingRef = useRef(false);
  const controller = useMemo(() => new CommandController(), []);

  useEffect(() => {
    const unsub = window.hydra?.onSpeechEvent?.((msg: unknown) => {
      const m = msg as { type?: string; message?: string; reference?: { normalized?: string }; transcript?: string };
      if (m.type === 'log' || m.type === 'error') {
        setSpeechLog(`Speech: ${m.message ?? m.type}`);
      } else if (m.type === 'detection' && m.reference) {
        const ref = m.reference as {
          bookId: string;
          bookName: string;
          chapter: number;
          startVerse?: number;
          endVerse?: number;
          normalized: string;
          confidence: number;
        };
        setSpeechLog(`Heard: ${m.transcript ?? ''} → ${ref.normalized}`);
        // Same typed command path as manual entry
        controller.dispatch({
          type: 'go-to-reference',
          payload: {
            bookId: ref.bookId,
            bookName: ref.bookName,
            chapter: ref.chapter,
            startVerse: ref.startVerse,
            endVerse: ref.endVerse,
            normalized: ref.normalized,
            confidence: ref.confidence,
          },
        });
        // Auto go-live with countdown is Milestone 3 completion; for now
        // detection only fills preview (safe default while auto is opt-in).
      } else if (m.type === 'ready') {
        setSpeechLog('Speech: worker ready');
      } else if (m.type === 'level') {
        // keep quiet for level noise
      }
    });
    return () => unsub?.();
  }, [controller]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const data = await window.hydra?.loadBibleCatalog?.();
        if (cancelled || !data) return;
        if (data.error) {
          setStatus(data.error);
          return;
        }
        setCatalog({ books: data.books ?? [], verses: data.verses ?? [] });
        setStatus(`KJV loaded: ${data.verses?.length ?? 0} verses`);
      } catch (err) {
        if (!cancelled) setStatus(`Bible load failed: ${String(err)}`);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);
  // Auto-load last service (if any)
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const result = await window.hydra?.loadService?.();
      if (cancelled || !result?.ok || !result.service) return;
      setService(result.service as ServiceFile);
      setStatus(
        result.backupUsed
          ? `Recovered from backup`
          : `Restored last service`,
      );
    })();
    return () => {
      cancelled = true;
    };
  }, []);



  const handleCommand = useCallback(
    (command: Command) => {
      switch (command.type) {
        case 'go-live': {
          if (mediaPreview && !previewSlides.length) {
            const path = mediaPreview.path;
            const mediaType = /\.(mp4|webm|mov)$/i.test(path) ? 'video' : 'image';
            setLive({ kind: 'media', path, mediaType });
            window.hydra?.sendAudienceCommand?.({
              type: 'show-media',
              payload: { path },
            });
            setStatus(`Live media`);
            break;
          }
          const slide = previewSlides[previewIndex];
          if (!slide) {
            setStatus('Nothing to send live');
            return;
          }
          setLive({ kind: 'slide', slide });
          window.hydra?.sendAudienceCommand?.({
            type: 'show-slide',
            payload: {
              slideId: slide.id,
              text: slide.text,
              footer: slide.footer,
            },
          });
          setStatus(`Live: ${slide.footer ?? slide.id}`);
          break;
        }
        case 'clear':
          setLive({ kind: 'empty' });
          window.hydra?.sendAudienceCommand?.({ type: 'clear' });
          setStatus('Cleared');
          break;
        case 'blank':
          setLive({ kind: 'blank' });
          window.hydra?.sendAudienceCommand?.({ type: 'blank' });
          setStatus('Blank');
          break;
        case 'logo':
          setLive({ kind: 'logo' });
          window.hydra?.sendAudienceCommand?.({ type: 'logo' });
          setStatus('Logo');
          break;
        case 'next':
          setPreviewIndex((i) =>
            previewSlides.length ? Math.min(i + 1, previewSlides.length - 1) : 0,
          );
          break;
        case 'previous':
          setPreviewIndex((i) => Math.max(i - 1, 0));
          break;
        case 'show-slide':
          // reserved for item load
          break;
        case 'go-to-reference': {
          const ref = command.payload;
          const nameMap = bookNameMap(catalog);
          const verses: Verse[] = [];
          const start = ref.startVerse ?? 1;
          const end = ref.endVerse ?? start;
          for (let v = start; v <= end; v++) {
            const found = catalog.verses.find(
              (x) =>
                x.bookId === ref.bookId &&
                x.chapter === ref.chapter &&
                x.verse === v &&
                x.translationId === 'KJV',
            );
            if (found) verses.push(found);
          }
          if (!verses.length) {
            setStatus(`No verses for ${ref.normalized}`);
            return;
          }
          const slides = scriptureSlides(verses, {
            bookNameById: nameMap,
          });
          setPreviewSlides(slides);
          setPreviewIndex(0);
          setStatus(`Preview: ${ref.normalized}`);
          break;
        }
        case 'load-item': {
          const item = service.items.find((x) => x.id === command.payload.itemId);
          if (!item) {
            setStatus('Item not found');
            break;
          }
          const payload = item.payload as { slide?: Slide; slides?: Slide[] };
          if (payload?.slides && Array.isArray(payload.slides)) {
            setPreviewSlides(payload.slides);
            setPreviewIndex(0);
            setStatus(`Loaded: ${item.title}`);
          } else if (payload?.slide) {
            setPreviewSlides([payload.slide]);
            setPreviewIndex(0);
            setStatus(`Loaded: ${item.title}`);
          } else if (item.type === 'media' && (payload as { path?: string })?.path) {
            setMediaPreview({ path: (payload as { path: string }).path });
            setPreviewSlides([]);
            setPreviewIndex(0);
            setStatus(`Loaded media: ${item.title}`);
          } else {
            setStatus(`Item has no slides: ${item.title}`);
          }
          break;
        }
        default:
          break;
      }
    },
    [catalog, previewIndex, previewSlides, service.items, mediaPreview],
  );

  // Keep controller handler fresh
  useEffect(() => {
    controller.setHandler(handleCommand);
  }, [controller, handleCommand]);

  // Keyboard: Right, Left, Space, B, L, C, Esc — only when not typing
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (typingRef.current) return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable)
      ) {
        return;
      }
      const key = e.key;
      if (key === 'ArrowRight') {
        e.preventDefault();
        controller.dispatch({ type: 'next' });
      } else if (key === 'ArrowLeft') {
        e.preventDefault();
        controller.dispatch({ type: 'previous' });
      } else if (key === ' ' || key === 'Spacebar') {
        // Space = GO LIVE (not Next)
        e.preventDefault();
        controller.goLive({ slideId: previewSlides[previewIndex]?.id ?? '' });
      } else if (key === 'b' || key === 'B') {
        e.preventDefault();
        controller.dispatch({ type: 'blank' });
      } else if (key === 'l' || key === 'L') {
        e.preventDefault();
        controller.dispatch({ type: 'logo' });
      } else if (key === 'c' || key === 'C') {
        e.preventDefault();
        controller.dispatch({ type: 'clear' });
      } else if (key === 'Escape') {
        // Esc cancels pending auto/countdown only — never clears the audience
        e.preventDefault();
        setStatus('Cancelled');
      } else if (key === 'Enter' && e.ctrlKey) {
        e.preventDefault();
        controller.goLive({ slideId: previewSlides[previewIndex]?.id ?? '' });
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [controller, previewIndex, previewSlides]);

  const onRefSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const result = parseReference(refInput, catalog);
    if (!result.ok) {
      setStatus(result.reason);
      return;
    }
    controller.dispatch({ type: 'go-to-reference', payload: result.reference });
  };

  const onSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchInput.trim();
    if (!q) {
      setStatus('Empty search');
      return;
    }
    // Simple word search → first matching verse as reference
    const hits = catalog.verses.filter(
      (v) =>
        v.translationId === 'KJV' &&
        v.text.toLowerCase().includes(q.toLowerCase()),
    );
    if (!hits.length) {
      setStatus('No results');
      setPreviewSlides([]);
      return;
    }
    const v = hits[0];
    const book = catalog.books.find((b) => b.id === v.bookId);
    controller.dispatch({
      type: 'go-to-reference',
      payload: {
        bookId: v.bookId,
        bookName: book?.name ?? v.bookId,
        chapter: v.chapter,
        startVerse: v.verse,
        endVerse: v.verse,
        normalized: `${book?.name ?? v.bookId} ${v.chapter}:${v.verse}`,
        confidence: 1,
      },
    });
    setStatus(`${hits.length} hit(s); showing first`);
  };

  const addCurrentToService = () => {
    const slide = previewSlides[previewIndex];
    if (!slide) return;
    const item: ServiceItem = {
      id: crypto.randomUUID(),
      type: 'scripture',
      title: slide.footer ?? slide.id,
      payload: { slide },
    };
    setService((s) => addItem(s, item));
    setStatus(`Added: ${item.title}`);
  };

  const onSave = async () => {
    const result = await window.hydra?.saveService?.(service);
    if (result?.ok) setStatus(`Saved: ${result.path ?? 'ok'}`);
    else setStatus(`Save failed: ${result?.error ?? 'unknown'}`);
  };

  const onLoad = async () => {
    const result = await window.hydra?.loadService?.();
    if (result?.ok && result.service) {
      setService(result.service as ServiceFile);
      setStatus(
        result.backupUsed
          ? `Loaded backup: ${result.path}`
          : `Loaded: ${result.path}`,
      );
    } else {
      setStatus(`Open failed: ${result?.error ?? 'no file'}`);
    }
  };

  const onPreviewSong = () => {
    if (!lyricsInput.trim()) {
      setStatus('Paste lyrics with [Verse 1] / [Chorus] markers');
      return;
    }
    const song = parseLyrics(lyricsInput);
    song.title = songTitle.trim() || 'Untitled song';
    const slides = songSlides(song);
    setPreviewSlides(slides);
    setPreviewIndex(0);
    setStatus(`Song preview: ${song.title} (${slides.length} slides)`);
  };

  const addSongToService = () => {
    if (!previewSlides.length) return;
    const item: ServiceItem = {
      id: crypto.randomUUID(),
      type: 'song',
      title: songTitle.trim() || 'Song',
      payload: { slides: previewSlides },
    };
    setService((s) => addItem(s, item));
    setStatus(`Added song: ${item.title}`);
  };


  const currentPreview = previewSlides[previewIndex];

  return (
    <main>
      <header>
        <strong>Hydra.AI Worship</strong>
        <span>
          Service: {service.name} · {service.items.length} item(s) · {status}
        </span>
        <button type="button" onClick={() => void onSave()}>
          Save
        </button>
        <button type="button" onClick={() => void onLoad()}>
          Open
        </button>
        <button
          type="button"
          onClick={() => controller.dispatch({ type: 'blank' })}
        >
          Blank
        </button>
        <button
          type="button"
          onClick={() => controller.dispatch({ type: 'logo' })}
        >
          Logo
        </button>
        <button
          type="button"
          onClick={() => controller.clear({ reason: 'operator' })}
        >
          Clear
        </button>
      </header>

      <section className="workspace">
        <aside>
          <h2>Service order</h2>
          <form className="ref-form" onSubmit={onRefSubmit}>
            <input
              value={refInput}
              onChange={(e) => setRefInput(e.target.value)}
              onFocus={() => {
                typingRef.current = true;
              }}
              onBlur={() => {
                typingRef.current = false;
              }}
              placeholder="John 3:16"
              aria-label="Bible reference"
            />
            <button type="submit">Preview</button>
          </form>
          <form className="ref-form" onSubmit={onSearch}>
            <input
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              onFocus={() => {
                typingRef.current = true;
              }}
              onBlur={() => {
                typingRef.current = false;
              }}
              placeholder="Search words…"
              aria-label="Word search"
            />
            <button type="submit">Search</button>
          </form>
          <button type="button" onClick={addCurrentToService}>
            ＋ Add current to service
          </button>
          <h2>Songs</h2>
          <input
            value={songTitle}
            onChange={(e) => setSongTitle(e.target.value)}
            onFocus={() => {
              typingRef.current = true;
            }}
            onBlur={() => {
              typingRef.current = false;
            }}
            placeholder="Song title"
            aria-label="Song title"
            style={{ width: '100%', marginBottom: 8 }}
          />
          <textarea
            value={lyricsInput}
            onChange={(e) => setLyricsInput(e.target.value)}
            onFocus={() => {
              typingRef.current = true;
            }}
            onBlur={() => {
              typingRef.current = false;
            }}
            placeholder={"[Verse 1]\nLine one\n\n[Chorus]\nSing it"}
            aria-label="Song lyrics"
            rows={8}
            style={{ width: '100%', fontFamily: 'inherit' }}
          />
          <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
            <button type="button" onClick={onPreviewSong}>
              Preview song
            </button>
            <button type="button" onClick={addSongToService}>
              ＋ Add song
            </button>
            <button
              type="button"
              onClick={async () => {
                const picked = await window.hydra?.chooseMediaFile?.();
                if (!picked?.ok || !picked.path) return;
                const imported = await window.hydra?.importMedia?.(picked.path);
                if (imported?.ok && imported.path) {
                  const item: ServiceItem = {
                    id: crypto.randomUUID(),
                    type: 'media',
                    title: imported.name ?? 'Media',
                    payload: { path: imported.path },
                  };
                  setService((s) => addItem(s, item));
                  setStatus(`Imported media: ${item.title}`);
                } else {
                  setStatus(`Media import failed: ${imported?.error ?? 'unknown'}`);
                }
              }}
            >
              ＋ Import media
            </button>
          </div>
          <h2>Announcement</h2>
          <textarea
            value={announcementText}
            onChange={(e) => setAnnouncementText(e.target.value)}
            onFocus={() => { typingRef.current = true; }}
            onBlur={() => { typingRef.current = false; }}
            placeholder="Welcome / notices (one paragraph per slide)"
            rows={4}
            style={{ width: '100%', fontFamily: 'inherit' }}
          />
          <button
            type="button"
            style={{ marginTop: 8 }}
            onClick={() => {
              const parts = announcementText
                .split(/\n\s*\n/)
                .map((s) => s.trim())
                .filter(Boolean);
              if (!parts.length) {
                setStatus('Empty announcement');
                return;
              }
              const slides = parts.map((text, i) => ({
                id: `ann-${i}`,
                text,
                footer: 'Announcement',
              }));
              setPreviewSlides(slides);
              setPreviewIndex(0);
              setStatus(`Announcement: ${slides.length} slide(s)`);
            }}
          >
            Preview announcement
          </button>
          <button
            type="button"
            style={{ marginTop: 8, marginLeft: 8 }}
            onClick={() => {
              const parts = announcementText
                .split(/\n\s*\n/)
                .map((s) => s.trim())
                .filter(Boolean);
              if (!parts.length) return;
              const slides = parts.map((text, i) => ({
                id: `ann-${i}`,
                text,
                footer: 'Announcement',
              }));
              const item: ServiceItem = {
                id: crypto.randomUUID(),
                type: 'announcement',
                title: parts[0].slice(0, 40) || 'Announcement',
                payload: { slides },
              };
              setService((s) => addItem(s, item));
              setStatus(`Added announcement`);
            }}
          >
            ＋ Add announcement
          </button>
          <ol>
            {service.items.length === 0 ? (
              <li className="muted">No items yet</li>
            ) : (
              service.items.map((item) => (
                <li key={item.id} className="service-item">
                  <button
                    type="button"
                    className="linkish"
                    onClick={() =>
                      controller.dispatch({
                        type: 'load-item',
                        payload: { itemId: item.id },
                      })
                    }
                  >
                    {item.title} · {item.type}
                  </button>
                  <button
                    type="button"
                    className="linkish danger"
                    title="Remove"
                    onClick={() => {
                      setService((s) => removeItem(s, item.id));
                      setStatus(`Removed: ${item.title}`);
                    }}
                  >
                    ×
                  </button>
                </li>
              ))
            )}
          </ol>
        </aside>

        <article>
          <h2>Slide preview</h2>
          <div className="slide">
            {currentPreview ? (
              <>
                {currentPreview.text}
                {currentPreview.footer ? (
                  <small>{currentPreview.footer}</small>
                ) : null}
              </>
            ) : (
              <span className="muted">Type a reference and press Preview</span>
            )}
          </div>
          <nav>
            <button
              type="button"
              onClick={() => controller.dispatch({ type: 'previous' })}
              disabled={!previewSlides.length}
            >
              Previous
            </button>
            <button
              type="button"
              className="live"
              onClick={() =>
                controller.goLive({
                  slideId: currentPreview?.id ?? '',
                })
              }
              disabled={!currentPreview}
            >
              GO LIVE
            </button>
            <button
              type="button"
              onClick={() => controller.dispatch({ type: 'next' })}
              disabled={!previewSlides.length}
            >
              Next
            </button>
          </nav>
          <p className="muted">
            Keys: ← → · Space GO LIVE · B blank · L logo · C clear · Esc cancel · Ctrl+Enter live
            (disabled while typing)
          </p>
        </article>

        <aside>
          <h2>Live output</h2>
          <div className="monitor">
            {live.kind === 'slide' ? (
              <>
                <div>{live.slide.text}</div>
                <small>{live.slide.footer}</small>
              </>
            ) : live.kind === 'blank' ? (
              '(blank)'
            ) : live.kind === 'logo' ? (
              'Logo'
            ) : (
              'No live slide'
            )}
          </div>
          <h3>Next in preview</h3>
          <div className="next">
            {previewSlides[previewIndex + 1]?.text?.slice(0, 80) ?? '—'}
          </div>
          <p className="muted">
            Catalog: {catalog.verses.length} verses
            {catalog.verses.length === 0
              ? ' (load KJV via build / download:kjv)'
              : ''}
          </p>
          <h2>Auto scripture</h2>
          <label className="auto-switch">
            <input
              type="checkbox"
              checked={autoMode}
              onChange={(e) => setAutoMode(e.target.checked)}
            />
            <span>Auto mode {autoMode ? 'ON' : 'OFF'}</span>
          </label>
          <p className="muted">{speechLog}</p>
          <p className="muted">
            Auto is off at startup. When on, spoken references can go live after
            a countdown (Milestone 3). Worker runs in a separate process.
          </p>
        </aside>
      </section>
      <footer>Scripture · Songs · Media · Announcements</footer>
    </main>
  );
}

function App() {
  const audience = useIsAudience();
  return audience ? <AudienceView /> : <OperatorApp />;
}

createRoot(document.getElementById('root')!).render(<App />);
