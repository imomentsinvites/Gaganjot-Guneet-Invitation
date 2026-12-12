import React, { useCallback, useEffect, useRef, useState } from 'react';
import './styles.css';

const BASE = `${import.meta.env.BASE_URL}assets/`;
const RSVP_CONTACTS = [
  { name: 'Bhamrah Family', number: '9910779392', wa: '919910779392' },
  { name: 'Bhamrah Family', number: '7678625141', wa: '917678625141' },
];
const EVENTS = [
  // The media filenames are intentionally independent of the ceremony names
  // shown inside each supplied video.
  { id: 'sagan', title: 'Sagan', file: 'sagan.mp4' },
  { id: 'haldi', title: 'Haldi', file: 'haldi.mp4' },
  { id: 'jaggo', title: 'Jaggo', file: 'jaggo.mp4' },
  { id: 'wedding-1', title: 'Wedding-1', file: 'wedding-1.mp4' },
  { id: 'wedding-2', title: 'Wedding-2', file: 'wedding-2.mp4' },
];
const VENUES = [
  {
    name: 'Hotel Maharaja Palace',
    area: 'NH9, Rohtak, Haryana 124021',
    events: ['Sagan, Chunni & Ring Ceremony', 'Haldi, Mehendi & Jaggo Ceremony'],
    mapUrl: 'https://maps.app.goo.gl/wdgo7PtrjgizPCMr5?g_st=iw',
  },
  {
    name: 'The Romania',
    area: 'By-Pass, Delhi Road, Rohtak, Haryana 124021',
    events: ['Wedding Ceremony'],
    mapUrl: 'https://maps.app.goo.gl/qcpUPXhzYMqEwPJ39?g_st=iw',
  },
];

function waitForImage(src) {
  return new Promise(resolve => {
    const image = new Image();
    const done = () => resolve();
    image.onload = done;
    image.onerror = done;
    image.src = src;
    if (image.complete) done();
  });
}

function waitForVideoFrame(src, timeoutMs = 14000) {
  return new Promise(resolve => {
    const video = document.createElement('video');
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      clearTimeout(timeout);
      video.removeAttribute('src');
      video.load();
      resolve();
    };
    const timeout = setTimeout(finish, timeoutMs);
    video.muted = true;
    video.playsInline = true;
    video.preload = 'auto';
    video.addEventListener('loadeddata', finish, { once: true });
    video.addEventListener('error', finish, { once: true });
    video.src = src;
    video.load();
  });
}

function warmVideoMetadata(src) {
  const video = document.createElement('video');
  video.preload = 'metadata';
  video.muted = true;
  video.playsInline = true;
  video.src = src;
  video.load();
}

function Preloader({ onReady, audioRef }) {
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    let cancelled = false;
    let finished = false;
    const finish = () => {
      if (cancelled || finished) return;
      finished = true;
      setProgress(100);

      // Warm secondary media in the background. Do not keep guests waiting
      // for every event video before showing the invitation.
      warmVideoMetadata(`${BASE}parents-details.mp4`);
      EVENTS.forEach(event => {
        warmVideoMetadata(`${BASE}events/${event.file}`);
      });

      const audio = audioRef?.current;
      if (audio) {
        audio.preload = 'auto';
        audio.load();
      }
      window.setTimeout(() => {
        if (!cancelled) onReady();
      }, 180);
    };

    Promise.all([
      waitForImage(`${BASE}images/gk-monogram.png`),
      waitForImage(`${BASE}entry-image.jpg`),
      document.fonts?.ready || Promise.resolve(),
      waitForVideoFrame(`${BASE}opening-video.mp4`),
    ]).then(finish);

    // Fallback prevents a stalled network from trapping the guest at the loader.
    const fallback = window.setTimeout(finish, 16000);
    return () => {
      cancelled = true;
      window.clearTimeout(fallback);
    };
  }, [onReady, audioRef]);

  return <div className="preloader">
    <div className="preloader-mark"><img src={`${BASE}images/gk-monogram.png`} alt="GK monogram"/></div>
    <p className="preloader-kicker">A WEDDING CELEBRATION</p>
    <h1>Gaganjot Singh <em>&</em> Guneet Kaur</h1>
    <p className="preloader-caption">A new chapter begins</p>
    <div className="load-track"><span style={{ width: `${progress}%` }}/></div>
    <small>{progress === 100 ? 'Your invitation is ready' : 'Preparing your invitation…'}</small>
  </div>;
}

function Envelope({ onOpen }) {
  return <section className="envelope-screen" onClick={onOpen} role="button" tabIndex={0}
    onKeyDown={e => (e.key === 'Enter' || e.key === ' ') && onOpen()}
    aria-label="Open wedding invitation" style={{backgroundImage:`url(${BASE}entry-image.jpg)`}}>
    <span className="envelope-hint">Tap anywhere to open</span>
  </section>;
}

function PetalFall() {
  return <div className="section-petals" aria-hidden="true">
    {Array.from({length:14},(_,i)=><i key={i} style={{
      '--left':`${(i*37)%100}%`,'--delay':`${-(i*1.13)%16}s`,
      '--duration':`${14+(i%6)*1.8}s`,'--size':`${5+(i%4)*2}px`,
      '--sway':`${(i%2?1:-1)*(18+(i%5)*8)}px`
    }}/>) }
  </div>;
}

function useViewportVideo(ref) {
  useEffect(() => {
    const video = ref.current;
    if (!video) return undefined;

    let active = false;
    video.loop = true;
    video.muted = true;
    video.playsInline = true;
    video.preload = 'metadata';

    const tryPlay = () => {
      if (active && video.readyState >= 2) video.play().catch(() => {});
    };
    const onReady = () => tryPlay();
    video.addEventListener('loadeddata', onReady);
    video.addEventListener('canplay', onReady);

    const observer = new IntersectionObserver(entries => {
      const entry = entries[0];
      const visible = entry.isIntersecting && entry.intersectionRatio >= 0.25;
      active = visible;
      if (visible) {
        video.preload = 'auto';
        if (video.readyState === 0) video.load();
        tryPlay();
      } else {
        video.pause();
      }
    }, { threshold: [0, 0.1, 0.25, 0.5], rootMargin: '160px 0px' });

    observer.observe(video);
    return () => {
      active = false;
      observer.disconnect();
      video.removeEventListener('loadeddata', onReady);
      video.removeEventListener('canplay', onReady);
      video.pause();
    };
  }, [ref]);
}

function VideoPanel({ src, title, className = '', id, missing = false }) {
  const ref = useRef(null);
  const [hasFrame, setHasFrame] = useState(false);
  const [failed, setFailed] = useState(false);
  useViewportVideo(ref);

  return <div className={`video-panel ${className}`} id={id}>
    {missing ? (
      <div className="video-missing">
        <span>✧</span><strong>{title}</strong><small>Celebration video will be added soon</small>
      </div>
    ) : (
      <>
        {!hasFrame && !failed && <div className="video-loading" aria-hidden="true"><span/></div>}
        {failed && <div className="video-load-error">This video is temporarily unavailable</div>}
        <video
          ref={ref}
          className={hasFrame ? 'is-ready' : ''}
          playsInline
          muted
          loop
          preload="metadata"
          onLoadedData={() => setHasFrame(true)}
          onError={() => setFailed(true)}
          aria-label={title || 'Wedding celebration video'}
        >
          <source src={src} type="video/mp4"/>
        </video>
      </>
    )}
  </div>;
}

function OpeningVideo({ onComplete, onScrollEnable }) {
  const ref = useRef(null);
  const [blocked, setBlocked] = useState(false);
  const [completed, setCompleted] = useState(false);
  const [scrollEnabled, setScrollEnabled] = useState(false);
  const enableScroll = () => { setScrollEnabled(true); onScrollEnable?.(); };
  useEffect(() => {
    const video = ref.current;
    if (!video) return;
    video.muted = true;
    video.play().then(() => setBlocked(false)).catch(() => setBlocked(true));
  }, []);
  return <section className="opening-stage" aria-label="Wedding invitation video">
    <video ref={ref} className="opening-fullscreen-video" src={`${BASE}opening-video.mp4`}
      poster={`${BASE}images/video-poster.svg`} playsInline muted autoPlay loop={false}
      preload="auto"
      onTimeUpdate={e => { const v=e.currentTarget; if (v.duration && v.currentTime >= v.duration - 3) enableScroll(); }}
      onEnded={e => {
        const video = e.currentTarget;
        video.pause();
        if (Number.isFinite(video.duration) && video.duration > 0) {
          video.currentTime = Math.max(0, video.duration - 0.04);
        }
        setCompleted(true);
        enableScroll();
        onComplete?.();
      }}/>

    {blocked && <button className="opening-play" onClick={() => ref.current?.play().then(()=>setBlocked(false)).catch(()=>{})}>Tap to play invitation</button>}
    {(scrollEnabled || completed) && <button className="opening-scroll" onClick={() => window.scrollTo({ top: window.innerHeight, behavior: 'smooth' })} aria-label="Scroll to continue">
      SCROLL DOWN <span>⌄<br/>⌄</span>
    </button>}
  </section>;
}

function ConfettiBurst({ anchorRef, trigger }) {
  useEffect(() => {
    if (!trigger || !anchorRef.current) return;
    const rect = anchorRef.current.getBoundingClientRect();
    const originX = rect.left + rect.width / 2;
    const originY = rect.top + rect.height * 0.42;
    const canvas = document.createElement('canvas');
    canvas.setAttribute('aria-hidden', 'true');
    Object.assign(canvas.style, {
      position: 'fixed', inset: '0', width: '100vw', height: '100vh',
      pointerEvents: 'none', zIndex: '10050'
    });
    document.body.appendChild(canvas);

    const ctx = canvas.getContext('2d');
    if (!ctx) { canvas.remove(); return; }
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const width = window.innerWidth;
    const height = window.innerHeight;
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.scale(dpr, dpr);

    const colors = ['#a92f50', '#7d263f', '#d6ad57', '#f1d78b', '#f3dce0', '#d98ca1'];
    const particles = Array.from({ length: 125 }, () => ({
      x: originX,
      y: originY,
      vx: (Math.random() - 0.5) * 17,
      vy: (Math.random() - 0.82) * 20,
      size: 4 + Math.random() * 6,
      stretch: 0.45 + Math.random() * 0.55,
      color: colors[Math.floor(Math.random() * colors.length)],
      rotation: Math.random() * Math.PI * 2,
      spin: (Math.random() - 0.5) * 0.24,
      gravity: 0.24 + Math.random() * 0.2,
      opacity: 1
    }));

    let frameId = 0;
    let disposed = false;
    const step = () => {
      if (disposed) return;
      ctx.clearRect(0, 0, width, height);
      let active = false;
      for (const p of particles) {
        if (p.opacity <= 0) continue;
        active = true;
        p.x += p.vx;
        p.y += p.vy;
        p.vy += p.gravity;
        p.vx *= 0.992;
        p.rotation += p.spin;
        p.opacity -= 0.0065;

        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rotation);
        ctx.globalAlpha = Math.max(0, p.opacity);
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.size / 2, -p.size * p.stretch / 2, p.size, p.size * p.stretch);
        ctx.restore();
      }
      if (active) frameId = requestAnimationFrame(step);
      else canvas.remove();
    };
    frameId = requestAnimationFrame(step);

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      canvas.remove();
    };
  }, [trigger, anchorRef]);
  return null;
}

function ScratchCard({ kind, heading, subtitle, children, image, onRevealAgain, onReveal }) {
  const canvasRef = useRef(null);
  const drawing = useRef(false);
  const last = useRef(null);
  const revealedRef = useRef(false);
  const [revealed,setRevealed] = useState(false);
  const [burst,setBurst] = useState(0);
  const frameRef = useRef(null);
  const paint = useCallback(() => {
    const canvas=canvasRef.current; if(!canvas) return;
    const rect=canvas.getBoundingClientRect(); if(!rect.width || !rect.height) return;
    const dpr=Math.min(window.devicePixelRatio||1,2);
    canvas.width=Math.round(rect.width*dpr); canvas.height=Math.round(rect.height*dpr);
    const ctx=canvas.getContext('2d'); ctx.setTransform(dpr,0,0,dpr,0,0);
    const g=ctx.createLinearGradient(0,0,rect.width,rect.height);
    g.addColorStop(0,'#b98b35');g.addColorStop(.22,'#f8e99b');g.addColorStop(.48,'#c49a42');g.addColorStop(.72,'#fff0a8');g.addColorStop(1,'#a77a2e');
    ctx.globalCompositeOperation='source-over';ctx.fillStyle=g;ctx.fillRect(0,0,rect.width,rect.height);
    for(let i=0;i<230;i++){ctx.fillStyle=`rgba(255,255,255,${Math.random()*.32})`;ctx.beginPath();ctx.arc(Math.random()*rect.width,Math.random()*rect.height,Math.random()*1.5,0,Math.PI*2);ctx.fill();}
    ctx.textAlign='center';ctx.fillStyle='#513719';ctx.font='600 16px Marcellus, Georgia';ctx.fillText('✦  SCRATCH TO REVEAL  ✦',rect.width/2,rect.height/2+5);
  },[]);
  useEffect(()=>{paint();const resize=()=>{if(!revealedRef.current)paint();};window.addEventListener('resize',resize);return()=>window.removeEventListener('resize',resize);},[paint]);
  const getPoint=e=>{const r=canvasRef.current.getBoundingClientRect();return{x:e.clientX-r.left,y:e.clientY-r.top};};
  const scratch=e=>{
    if(!drawing.current||revealedRef.current)return;
    const p=getPoint(e),ctx=canvasRef.current.getContext('2d');
    ctx.globalCompositeOperation='destination-out';ctx.lineWidth=Math.max(34,canvasRef.current.clientWidth*.12);ctx.lineCap='round';ctx.lineJoin='round';
    ctx.beginPath();if(last.current){ctx.moveTo(last.current.x,last.current.y);ctx.lineTo(p.x,p.y);}else{ctx.arc(p.x,p.y,ctx.lineWidth/2,0,Math.PI*2);}ctx.stroke();last.current=p;
    checkProgress();
  };
  const checkProgress=()=>{
    const canvas=canvasRef.current;if(!canvas||revealedRef.current)return;
    const ctx=canvas.getContext('2d'),data=ctx.getImageData(0,0,canvas.width,canvas.height).data;
    let transparent=0,total=0;
    // Sample every fourth pixel for responsive mobile performance.
    for(let i=3;i<data.length;i+=16){total++;if(data[i]<32)transparent++;}
    if(transparent/total>=0.70)complete();
  };
  const complete=()=>{
    if(revealedRef.current)return;
    revealedRef.current=true;drawing.current=false;setRevealed(true);setBurst(v=>v+1);onReveal?.();
  };
  const reset=()=>{revealedRef.current=false;drawing.current=false;last.current=null;setRevealed(false);setTimeout(paint,60);onRevealAgain?.();};
  return <section className={`scratch-section paper-section ${kind}-scratch`}>
    <p className="eyebrow">{kind==='date'?'A LITTLE SURPRISE AWAITS':'A GLIMPSE OF US'}</p>
    <h2>{heading}</h2>
    {subtitle&&<p className="scratch-subtitle">{subtitle}</p>}
    <div ref={frameRef} className={`scratch-frame ${revealed?'is-revealed':''} ${image?'photo-frame':'date-frame'}`}>
      <div className="scratch-underlay">{children}</div>
      {!revealed&&<canvas ref={canvasRef} onPointerDown={e=>{e.preventDefault();drawing.current=true;e.currentTarget.setPointerCapture(e.pointerId);scratch(e);}} onPointerMove={scratch} onPointerUp={()=>{drawing.current=false;last.current=null;}} onPointerCancel={()=>{drawing.current=false;last.current=null;}}/>}
    </div>
    <ConfettiBurst anchorRef={frameRef} trigger={burst}/>
    <p className="scratch-hint">{revealed?'The surprise is revealed!':'Scratch with your finger to reveal'}</p>
    {revealed&&kind === 'photo'&&<button className="reveal-again" onClick={reset}>↻ &nbsp; REVEAL AGAIN</button>}
  </section>;
}

function Countdown() {
  const [dateRevealed, setDateRevealed] = useState(false);
  const target=new Date('2027-01-31T00:00:00+05:30').getTime();
  const [now,setNow]=useState(Date.now());
  useEffect(()=>{const id=setInterval(()=>setNow(Date.now()),1000);return()=>clearInterval(id);},[]);
  const diff=Math.max(0,target-now);
  const values=[Math.floor(diff/86400000),Math.floor(diff/3600000)%24,Math.floor(diff/60000)%60,Math.floor(diff/1000)%60];
  return <section className="countdown-section paper-section" id="countdown">
    <PetalFall/>
    <p className="eyebrow">COUNTDOWN TO CELEBRATIONS</p><h2>Save The Date</h2>
    <div className="countdown-divider" aria-hidden="true"><span>✧</span></div>
    <ScratchCard kind="date" heading="" subtitle="" onReveal={() => setDateRevealed(true)}>
      <div className="date-reveal">
        <small>SAVE THE DATE</small><strong>31st January 2027</strong><span>Gaganjot Singh &amp; Guneet Kaur</span>
      </div>
    </ScratchCard>
    {dateRevealed && <div className="countdown-grid countdown-below">{values.map((v,i)=><div key={i}><strong>{String(v).padStart(2,'0')}</strong><span>{['DAYS','HOURS','MINUTES','SECONDS'][i]}</span></div>)}</div>}
    {dateRevealed && diff===0&&<p className="countdown-finished">Today, we begin forever.</p>}
  </section>;
}

function ParentsSection() {
  return <section className="parents-section" id="parents" aria-label="Parents' details video">
    <VideoPanel src={`${BASE}parents-details.mp4`} className="parents-video"/>
  </section>;
}

function VenueSection() {
  return <section className="venue-section" id="venues">
    <p className="eyebrow">FIND YOUR WAY TO THE CELEBRATIONS</p><h2>Our Celebration Venues</h2>
    <p className="venue-intro">We look forward to welcoming you.</p>
    <div className="venue-list">{VENUES.map(v=><article className="venue-card" key={v.name}>
      <span className="venue-pin">⌖</span><h3>{v.name}</h3><p>{v.area}</p>
      <div className="venue-events">{v.events.map(event=><p key={event}>{event}</p>)}</div>
      <a href={v.mapUrl} target="_blank" rel="noreferrer">OPEN IN GOOGLE MAPS ↗</a>
    </article>)}</div>
  </section>;
}

function RSVPContacts() {
  return <section className="rsvp-contact-section paper-section" aria-label="RSVP contacts">
    <div className="rsvp-contact-card">
      <h2>RSVP</h2><p className="contact-family">Bhamrah Family</p>
      <div className="contact-numbers">{RSVP_CONTACTS.map(c=><a key={c.number} href={`tel:${c.number}`}>☎ &nbsp; +91 {c.number}</a>)}</div>
    </div>
  </section>;
}

function RSVP() {
  const [name,setName]=useState(''),[phone,setPhone]=useState(''),[guests,setGuests]=useState('1'),[attendance,setAttendance]=useState('Joyfully accepting'),[message,setMessage]=useState('');
  const [submitted,setSubmitted]=useState(false);
  const [secondaryUrl,setSecondaryUrl]=useState('');
  const submit=e=>{
    e.preventDefault();
    const body=[`Wedding RSVP — Gaganjot Singh & Guneet Kaur`,`Name: ${name}`,`Phone: ${phone}`,`Guests: ${guests}`,`Attendance: ${attendance}`,`Message: ${message||'—'}`].join('\n');
    const urls=RSVP_CONTACTS.map(c=>`https://wa.me/${c.wa}?text=${encodeURIComponent(body)}`);
    setSecondaryUrl(urls[1]);
    setSubmitted(true);
    window.open(urls[0],'_blank','noopener,noreferrer');
  };
  return <section className="rsvp-section paper-section" id="rsvp">
    <p className="eyebrow">JOIN THE CELEBRATION</p><h2>Confirm Your Attendance</h2>
    <p className="rsvp-intro">Kindly RSVP and let us know if you can join us.</p>
    <form onSubmit={submit} className="rsvp-form">
      <label>Your name<input value={name} onChange={e=>setName(e.target.value)} placeholder="Enter your name" required maxLength={80}/></label>
      <label>Phone number<input type="tel" inputMode="numeric" pattern="[0-9+() -]{8,18}" value={phone} onChange={e=>setPhone(e.target.value)} placeholder="Your contact number" required/></label>
      <label>Number of guests<select value={guests} onChange={e=>setGuests(e.target.value)}>{Array.from({length:10},(_,i)=><option key={i+1} value={String(i+1)}>{i+1}</option>)}</select></label>
      <label>Will you be joining us?<select value={attendance} onChange={e=>setAttendance(e.target.value)}><option>Joyfully accepting</option><option>Regretfully declining</option><option>Yet to confirm</option></select></label>
      <label>A little message (optional)<textarea rows="3" value={message} onChange={e=>setMessage(e.target.value)} placeholder="Send your wishes..."/></label>
      <button className="rsvp-submit" type="submit">SEND RSVP ON WHATSAPP</button>
    </form>
    {submitted&&<div className="rsvp-followup"><p>To share your RSVP with the second family contact as well:</p><a href={secondaryUrl} target="_blank" rel="noreferrer">MESSAGE SECOND RSVP CONTACT ↗</a></div>}
  </section>;
}

function WithLove() {
  return <section className="with-love-section paper-section" id="with-love">
    <div className="with-love-card"><h2>With Love</h2><p className="compliments-kicker">WITH BEST COMPLIMENTS</p><div className="with-love-divider">✧</div>
      <div className="compliments-list">
        <span>Dadke & Nanke</span>
      </div>
    </div>
  </section>;
}

export default function App() {
  const [ready,setReady]=useState(false),[opened,setOpened]=useState(false),[musicOn,setMusicOn]=useState(false),[openingScrollEnabled,setOpeningScrollEnabled]=useState(false);
  const audioRef=useRef(null);
  const onReady=useCallback(()=>setReady(true),[]);
  const openInvitation=()=>{
    if(opened)return;
    setOpened(true);
    const audio=audioRef.current;
    if(audio){
      audio.volume=0.75;
      audio.preload='auto';
      const playPromise=audio.play();
      if(playPromise && typeof playPromise.then==='function'){
        playPromise.then(()=>setMusicOn(true)).catch(()=>setMusicOn(false));
      }
    }
  };
  useEffect(()=>{
    if(!opened || openingScrollEnabled) return;
    const previous=document.body.style.overflow;
    document.body.style.overflow='hidden';
    return ()=>{document.body.style.overflow=previous;};
  },[opened,openingScrollEnabled]);
  const toggleMusic=async()=>{const audio=audioRef.current;if(!audio)return;if(musicOn){audio.pause();setMusicOn(false);}else{try{await audio.play();setMusicOn(true);}catch{setMusicOn(false);}}};
  return <main className="site-shell">
    <audio ref={audioRef} src={`${BASE}music/wedding-music.mp3`} loop preload="none"/>
    {!ready&&<Preloader onReady={onReady} audioRef={audioRef}/>}
    {ready&&!opened&&<Envelope onOpen={openInvitation}/>}
    {opened&&<>
      <button className={`music-control ${musicOn?'is-playing':''}`} onClick={toggleMusic} aria-label={musicOn?'Pause wedding music':'Play wedding music'}>{musicOn?'Ⅱ':'♫'}</button>
      <OpeningVideo onScrollEnable={()=>setOpeningScrollEnabled(true)}/>
      <ParentsSection/>
      <Countdown/>
      <ScratchCard kind="photo" heading="Something to cherish" subtitle="Scratch to uncover a favourite moment.">
        <div className="couple-photo"><img src={`${BASE}images/couple-reveal.jpg`} alt="Gaganjot Singh and Guneet Kaur"/></div>
      </ScratchCard>
      <section className="events-section" id="events"><div className="section-heading"><p className="eyebrow">THE CELEBRATIONS</p><h2>Join Us For The Festivities</h2><span className="heading-flourish">✧　❀　✧</span></div>
        {EVENTS.map(event=><article className="event-block" key={event.id} aria-label={`${event.title} video`}>
          <VideoPanel src={`${BASE}events/${event.file}`} title={event.title} className="event-video" />
        </article>)}
      </section>
      <VenueSection/>
      <WithLove/>
      <RSVPContacts/>
      <RSVP/>
      <footer className="site-footer"><img src={`${BASE}images/gk-monogram.png`} alt="GK monogram"/><p>With love & blessings</p><h2>Gaganjot Singh <i>&</i> Guneet Kaur</h2><small>29 – 31 JANUARY 2027</small></footer>
    </>}
  </main>;
}
