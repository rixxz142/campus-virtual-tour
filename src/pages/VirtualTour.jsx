import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import PanoramaViewer from '../components/tour/PanoramaViewer.jsx';
import PhotoViewer from '../components/tour/PhotoViewer.jsx';
import FloorPlan from '../components/tour/FloorPlan.jsx';
import FloorNavigation from '../components/tour/FloorNavigation.jsx';
import VirtualGuide from '../components/guide/VirtualGuide.jsx';
import ChatPanel from '../components/guide/ChatPanel.jsx';
import { fetchGuideStatus } from '../utils/api.js';
import { canTilt, canFullscreen } from '../utils/device.js';
import { ttsSupported, speak as speakAloud, hush as hushVoice, voiceName } from '../utils/tts.js';
import { GUIDE_NAME } from '../constants/guide.js';
import { useGuideInset } from '../hooks/useGuideInset.js';
import { usePanels } from '../hooks/usePanels.js';
import { useVisited } from '../hooks/useVisited.js';
import {
  IconBack, IconPause, IconPlay, IconCompass, IconExpand, IconPlus, IconMinus, IconMap, IconChat, IconClose, IconFairy,
  IconArrow, IconLift, IconCheck, IconPhoneTilt, IconPanelLeft, IconPanelRight, IconVolume, IconVolumeOff,
} from '../components/icons.jsx';

const firstSentence = (t) => (t.match(/^[^.!?]+[.!?]/)?.[0] || t).trim();
// same breakpoint as the CSS that turns the side panels into bottom sheets
const sheetQuery = window.matchMedia('(max-width: 860px)');

export default function VirtualTour({ tour, initialLocation, onExit }) {
  const byId = useMemo(() => Object.fromEntries(tour.locations.map((l) => [l.id, l])), [tour]);
  const [locId, setLocId] = useState(byId[initialLocation] ? initialLocation : tour.floors[0].entryLocation);
  const [playing, setPlaying] = useState(!window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const [hint, setHint] = useState(true);
  const [talking, setTalking] = useState(false);
  const [voiceTalking, setVoiceTalking] = useState(false); // her voice is playing
  const [voiceOn, setVoiceOn] = useState(() => {
    try { return localStorage.getItem('bina-voice') !== 'off'; } catch { return true; }
  });
  const [guideMode, setGuideMode] = useState('knowledge');
  const [sheet, setSheet] = useState(null); // mobile: 'plan' | 'guide' | null
  const [fairy, setFairy] = useState(true); // fairy flying inside the panorama
  const [say, setSay] = useState(null);
  const [pointed, setPointed] = useState(null); // index of the hotspot she is showing
  const viewerRef = useRef(null);
  const sayId = useRef(0);
  const tipIndex = useRef(0);
  const [panels, togglePanel] = usePanels();
  const inset = useGuideInset(panels.guide);
  const [tilt, setTilt] = useState(false); // phone motion sensor steers the view
  const [notice, setNotice] = useState('');
  const headingRef = useRef(null);
  const visited = useVisited(locId);

  const location = byId[locId];
  const floor = tour.floors.find((f) => f.id === location.floorId);
  const floorLocations = tour.locations.filter((l) => l.floorId === floor.id);
  const pois = tour.pois.filter((p) => p.locationId === locId);
  const exits = location.hotspots.filter((h) => h.type === 'nav' && byId[h.target]);
  const isVideo = location.media.type === 'video';
  const fairyOn = isVideo && fairy;

  useEffect(() => { fetchGuideStatus().then((s) => setGuideMode(s.mode)); }, []);

  useEffect(() => {
    const url = new URL(window.location.href);
    url.searchParams.set('at', locId);
    window.history.replaceState(null, '', url);
    document.title = `${location.name} · Tur Virtual BINUS Bandung`;
  }, [locId, location.name]);

  const go = useCallback((id) => {
    if (byId[id]) { setLocId(id); setSheet(null); }
  }, [byId]);

  const speak = useCallback((next) => {
    sayId.current += 1;
    setSay(next ? { ...next, id: sayId.current } : null);
  }, []);

  const hush = useCallback(() => {
    speak(null);
    setPointed(null);
    viewerRef.current?.release?.();
  }, [speak]);

  // "Buka denah" in Bina's card: the plan sheet on phones, the plan panel on wide screens
  const openPlan = useCallback(() => {
    hush();
    if (sheetQuery.matches) setSheet('plan');
    else if (!panels.plan) togglePanel('plan');
  }, [hush, panels.plan, togglePanel]);
  // left out on wide screens while the plan panel is already showing (it would do nothing)
  const planAction = useMemo(
    () => (sheetQuery.matches || !panels.plan ? { label: 'Buka denah', run: openPlan } : null),
    [openPlan, panels.plan],
  );

  // She flies to a way out and says where it leads.
  const showExit = useCallback((hs) => {
    const to = byId[hs.target];
    if (!fairyOn) { go(hs.target); return; }
    viewerRef.current?.show(hs.u, hs.v, 12);
    setPointed(location.hotspots.indexOf(hs));
    speak({
      title: hs.label,
      text: `${hs.floorChange ? `Lift ini membawamu ke ${tour.floors.find((f) => f.id === to.floorId).name}. ` : ''}${firstSentence(to.summary)}`,
      actions: [
        { label: `Pergi ke ${to.name}`, primary: true, run: () => go(hs.target) },
        planAction,
      ].filter(Boolean),
    });
  }, [byId, fairyOn, go, location.hotspots, planAction, speak, tour.floors]);

  // She flies to a point of interest and explains it.
  const showPoi = useCallback((poi, hs) => {
    if (!poi || !hs) return;
    if (!fairyOn) { viewerRef.current?.lookTo(hs.u, hs.v); return; }
    viewerRef.current?.show(hs.u, hs.v, 14);
    setPointed(location.hotspots.indexOf(hs));
    // the cards go through the points once, in order, and end at the plan (no loop back)
    const i = pois.findIndex((p) => p.id === poi.id);
    const next = pois[i + 1];
    speak({
      title: poi.name,
      text: poi.description,
      step: pois.length > 1 ? `${i + 1}/${pois.length}` : null,
      actions: next
        ? [{ label: 'Info berikutnya', primary: true, run: () => showPoi(next, location.hotspots.find((h) => h.poi === next.id)) }, planAction].filter(Boolean)
        : [planAction].filter(Boolean),
    });
  }, [fairyOn, location.hotspots, planAction, pois, speak]);

  // Arrival: she flies in, names the room and offers the ways out.
  useEffect(() => {
    hush();
    tipIndex.current = 0;
    if (!fairyOn) return undefined;
    const t = setTimeout(() => {
      const first = pois[0];
      speak({
        title: location.name,
        text: location.summary,
        actions: [
          ...(first ? [{ label: 'Lihat info di sini', primary: true, run: () => showPoi(first, location.hotspots.find((h) => h.poi === first.id)) }] : []),
          planAction,
        ].filter(Boolean),
      });
    }, 1100);
    return () => clearTimeout(t);
  }, [locId, fairyOn]); // eslint-disable-line react-hooks/exhaustive-deps

  // Tapping the fairy: the next thing worth knowing here.
  const onFairyTap = useCallback(() => {
    const tips = [
      ...pois.map((p) => () => showPoi(p, location.hotspots.find((h) => h.poi === p.id))),
      ...exits.map((hs) => () => showExit(hs)),
      () => speak({ title: null, text: 'Ada yang mau ditanyakan? Ketik pertanyaanmu di kolom tanya, nanti aku jawab dari data kampus.' }),
    ];
    // one pass through the tips; after that she keeps offering the question box
    tips[Math.min(tipIndex.current, tips.length - 1)]();
    tipIndex.current += 1;
  }, [exits, location.hotspots, pois, showExit, showPoi, speak]);

  // She reads every bubble aloud (Web Speech API), in a female Indonesian voice when the device has one.
  const sayAloud = useCallback((text) => {
    speakAloud(text, { onStart: () => setVoiceTalking(true), onEnd: () => setVoiceTalking(false) });
  }, []);
  useEffect(() => {
    if (!say || !voiceOn) { hushVoice(); return; }
    sayAloud(say.title ? `${say.title}. ${say.text}` : say.text);
  }, [say?.id, voiceOn]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => hushVoice(), []);

  const toggleVoice = () => {
    const next = !voiceOn;
    setVoiceOn(next);
    try { localStorage.setItem('bina-voice', next ? 'on' : 'off'); } catch { /* storage off */ }
    if (next && !voiceName()) setNotice('Perangkat ini belum punya suara Bahasa Indonesia, jadi suara Bina memakai suara bawaan browser.');
  };

  // A bubble without buttons goes away a while after she finishes talking.
  useEffect(() => {
    if (!say || talking || voiceTalking) return undefined;
    const t = setTimeout(hush, say.actions?.length ? 22000 : 9000);
    return () => clearTimeout(t);
  }, [say, talking, voiceTalking, hush]);

  const onView = useCallback((u, fov) => headingRef.current?.(u, fov), []);

  // M folds the plan, B folds Bina's panel (not while typing a question)
  useEffect(() => {
    const onKey = (e) => {
      if (e.target.closest?.('input, textarea') || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === 'm' || e.key === 'M') togglePanel('plan');
      if (e.key === 'b' || e.key === 'B') togglePanel('guide');
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [togglePanel]);

  useEffect(() => {
    if (!notice) return undefined;
    const t = setTimeout(() => setNotice(''), 4500);
    return () => clearTimeout(t);
  }, [notice]);

  const toggleTilt = async () => {
    const ok = await viewerRef.current?.setGyro(!tilt);
    if (!tilt && !ok) {
      setNotice(window.isSecureContext
        ? 'Sensor gerak tidak terbaca di perangkat ini. Seret layar untuk melihat sekeliling.'
        : 'Sensor gerak hanya jalan lewat HTTPS. Buka tur dari alamat https untuk mencobanya.');
      return;
    }
    setTilt(!tilt);
    setHint(false);
    if (!tilt) setNotice('Gerakkan HP untuk melihat sekeliling. Seret layar untuk memutar ruangan.');
  };

  // the viewer is rebuilt on photo points, so the sensor switches off there
  useEffect(() => { if (!isVideo) setTilt(false); }, [isVideo]);

  const toggleFullscreen = () => {
    if (document.fullscreenElement) document.exitFullscreen();
    else document.documentElement.requestFullscreen?.();
  };

  const onReply = useCallback((reply) => {
    if (fairyOn) speak({ title: null, text: reply });
    else if (voiceOn) sayAloud(reply);
  }, [fairyOn, speak, voiceOn, sayAloud]);

  const floorVisited = floorLocations.filter((l) => visited.has(l.id)).length;

  return (
    <div className={`tour${panels.guide ? '' : ' no-guide'}${panels.plan ? '' : ' no-plan'}`}>
      {isVideo ? (
        <PanoramaViewer
          ref={viewerRef}
          location={location}
          pois={pois}
          playing={playing}
          onNavigate={go}
          onViewChange={onView}
          onFirstInteraction={() => setHint(false)}
          insetRight={inset}
          guideOn={fairy}
          talking={talking || voiceTalking}
          say={say}
          guideName={GUIDE_NAME}
          onSayClose={hush}
          onTyping={setTalking}
          onFairyTap={onFairyTap}
          onPoiFocus={showPoi}
          pointed={pointed}
        />
      ) : (
        <PhotoViewer location={location} pois={pois} onNavigate={go} />
      )}

      <header className="tour-top">
        <button type="button" className="btn-icon btn-ghost" onClick={onExit} aria-label="Kembali ke halaman awal">
          <IconBack />
        </button>
        <div className="where" key={locId}>
          <span className="where-code">{location.code}</span>
          <h1 className="where-name">{location.name}</h1>
          <span className="where-floor">{floor.name}{isVideo ? '' : ' · foto'}</span>
        </div>
        <FloorNavigation
          floors={tour.floors}
          activeFloorId={floor.id}
          onSelect={(fid) => fid !== floor.id && go(tour.floors.find((f) => f.id === fid).entryLocation)}
        />
      </header>

      <aside
        className={`panel panel-plan${sheet === 'plan' ? ' is-open' : ''}${panels.plan ? '' : ' is-folded'}`}
        aria-label="Denah lantai"
        inert={!panels.plan && window.innerWidth > 860 ? '' : undefined}
      >
        <button type="button" className="sheet-close btn-icon btn-ghost" onClick={() => setSheet(null)} aria-label="Tutup denah"><IconClose /></button>
        <button type="button" className="panel-fold" onClick={() => togglePanel('plan')} aria-label="Sembunyikan denah" title="Sembunyikan denah (M)">
          <IconPanelLeft />
        </button>
        <FloorPlan
          floor={floor}
          locations={floorLocations}
          activeId={locId}
          visited={visited}
          onSelect={go}
          headingRef={headingRef}
        />
        <div className="progress" aria-label={`${floorVisited} dari ${floorLocations.length} titik di ${floor.name} sudah dikunjungi`}>
          <span className="progress-bar"><i style={{ width: `${(floorVisited / floorLocations.length) * 100}%` }} /></span>
          <span className="progress-text">{floorVisited}/{floorLocations.length} dikunjungi</span>
        </div>
        <ol className="stops">
          {floorLocations.map((l) => (
            <li key={l.id}>
              <button
                type="button"
                className={`stop${l.id === locId ? ' is-active' : ''}${visited.has(l.id) ? ' is-seen' : ''}`}
                onClick={() => go(l.id)}
                aria-current={l.id === locId ? 'location' : undefined}
              >
                <span className="stop-code">{l.code}</span>
                <span className="stop-name">{l.name}</span>
                {visited.has(l.id) && l.id !== locId && <span className="stop-seen" aria-label="sudah dikunjungi"><IconCheck /></span>}
              </button>
            </li>
          ))}
        </ol>
      </aside>

      <aside
        className={`panel panel-guide${sheet === 'guide' ? ' is-open' : ''}${panels.guide ? '' : ' is-folded'}`}
        aria-label="Pemandu virtual"
        inert={!panels.guide && window.innerWidth > 860 ? '' : undefined}
      >
        <button type="button" className="sheet-close btn-icon btn-ghost" onClick={() => setSheet(null)} aria-label="Tutup pemandu"><IconClose /></button>
        <button type="button" className="panel-fold" onClick={() => togglePanel('guide')} aria-label={`Sembunyikan panel ${GUIDE_NAME}`} title={`Sembunyikan panel ${GUIDE_NAME} (B)`}>
          <IconPanelRight />
        </button>
        <div className={`guide-head${fairyOn ? ' is-flying' : ''}`}>
          {!fairyOn && <VirtualGuide greetKey={locId} talking={talking || voiceTalking} />}
          <div className="guide-intro" key={locId}>
            <span className="guide-who">{GUIDE_NAME} · peri pemandu</span>
            <p>{location.summary}</p>
            {fairyOn && <span className="guide-tip">Ketuk {GUIDE_NAME} di layar untuk cerita berikutnya.</span>}
          </div>
        </div>

        {pois.length > 0 && (
          <section className="guide-block">
            <h2 className="guide-label">Di ruangan ini</h2>
            <ul className="poi-list">
              {pois.map((p) => {
                const hs = location.hotspots.find((h) => h.poi === p.id);
                const active = pointed !== null && location.hotspots[pointed] === hs;
                return (
                  <li key={p.id}>
                    <button
                      type="button"
                      className={`poi${active ? ' is-active' : ''}`}
                      onClick={() => { showPoi(p, hs); setSheet(null); }}
                      disabled={!isVideo}
                    >
                      <span className="poi-cat">{p.category}</span>
                      <span className="poi-name">{p.name}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
        )}

        {exits.length > 0 && (
          <section className="guide-block">
            <h2 className="guide-label">Jalan dari sini</h2>
            <ul className="exit-list">
              {exits.map((hs) => (
                <li key={hs.target + hs.u}>
                  <button
                    type="button"
                    className={`exit${hs.floorChange ? ' is-lift' : ''}`}
                    onClick={() => { showExit(hs); setSheet(null); }}
                    onDoubleClick={() => go(hs.target)}
                  >
                    <span className="exit-icon" aria-hidden="true">{hs.floorChange ? <IconLift /> : <IconArrow />}</span>
                    <span className="exit-name">{hs.label}</span>
                    <span className="exit-code">{byId[hs.target].code}</span>
                    {visited.has(hs.target) && <span className="exit-seen" aria-label="sudah dikunjungi"><IconCheck /></span>}
                  </button>
                </li>
              ))}
            </ul>
          </section>
        )}

        <ChatPanel location={location} pois={pois} mode={guideMode} onReply={onReply} onTalking={fairyOn ? undefined : setTalking} />
      </aside>

      {!panels.plan && (
        <button type="button" className="panel-tab panel-tab-plan" onClick={() => togglePanel('plan')} title="Tampilkan denah (M)">
          <IconMap /> Denah <span className="pill-count">{floorVisited}/{floorLocations.length}</span>
        </button>
      )}
      {!panels.guide && (
        <button type="button" className="panel-tab panel-tab-guide" onClick={() => togglePanel('guide')} title={`Tampilkan panel ${GUIDE_NAME} (B)`}>
          <IconChat /> Tanya {GUIDE_NAME}
        </button>
      )}

      {isVideo && (
        <div className="dock" role="toolbar" aria-label="Kontrol panorama">
          <button type="button" className="btn-icon" onClick={() => setPlaying((p) => !p)} aria-label={playing ? 'Jeda video' : 'Putar video'} title={playing ? 'Jeda' : 'Putar'}>
            {playing ? <IconPause /> : <IconPlay />}
          </button>
          <button type="button" className="btn-icon" onClick={() => viewerRef.current?.zoom(-8)} aria-label="Perbesar" title="Perbesar"><IconPlus /></button>
          <button type="button" className="btn-icon" onClick={() => viewerRef.current?.zoom(8)} aria-label="Perkecil" title="Perkecil"><IconMinus /></button>
          <button type="button" className="btn-icon" onClick={() => viewerRef.current?.recenter()} aria-label="Kembali ke arah awal" title="Arah awal"><IconCompass /></button>
          <button
            type="button"
            className={`btn-icon${fairy ? ' is-on' : ''}`}
            onClick={() => setFairy((w) => !w)}
            aria-pressed={fairy}
            aria-label={fairy ? `Sembunyikan peri ${GUIDE_NAME}` : `Panggil peri ${GUIDE_NAME}`}
            title={fairy ? `Sembunyikan ${GUIDE_NAME}` : `Panggil ${GUIDE_NAME}`}
          >
            <IconFairy />
          </button>
          {ttsSupported && (
            <button
              type="button"
              className={`btn-icon${voiceOn ? ' is-on' : ''}`}
              onClick={toggleVoice}
              aria-pressed={voiceOn}
              aria-label={voiceOn ? `Matikan suara ${GUIDE_NAME}` : `Nyalakan suara ${GUIDE_NAME}`}
              title={voiceOn ? 'Suara aktif' : 'Suara mati'}
            >
              {voiceOn ? <IconVolume /> : <IconVolumeOff />}
            </button>
          )}
          {canTilt && (
            <button
              type="button"
              className={`btn-icon${tilt ? ' is-on' : ''}`}
              onClick={toggleTilt}
              aria-pressed={tilt}
              aria-label={tilt ? 'Matikan sensor gerak' : 'Lihat sekeliling dengan menggerakkan HP'}
              title="Sensor gerak"
            >
              <IconPhoneTilt />
            </button>
          )}
          {canFullscreen && (
            <button type="button" className="btn-icon" onClick={toggleFullscreen} aria-label="Layar penuh" title="Layar penuh"><IconExpand /></button>
          )}
        </div>
      )}

      <div className="mobile-tabs">
        <button type="button" className="btn-pill" onClick={() => setSheet(sheet === 'plan' ? null : 'plan')} aria-expanded={sheet === 'plan'}>
          <IconMap /> Denah <span className="pill-count">{floorVisited}/{floorLocations.length}</span>
        </button>
        <button type="button" className="btn-pill" onClick={() => setSheet(sheet === 'guide' ? null : 'guide')} aria-expanded={sheet === 'guide'}>
          <IconChat /> Tanya {GUIDE_NAME}
        </button>
      </div>

      {isVideo && hint && !say && !notice && (
        <p className="drag-hint" aria-hidden="true">{canTilt ? 'Seret layar, atau nyalakan sensor gerak' : 'Seret untuk melihat sekeliling'}</p>
      )}
      {notice && <p className="toast" role="status">{notice}</p>}
    </div>
  );
}
