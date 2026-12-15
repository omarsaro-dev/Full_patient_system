import { useEffect, useId, useRef, type PointerEvent } from 'react';
import { CalendarCheck2, ScanLine, Sparkles, Star } from 'lucide-react';

export default function InteractiveTooth() {
  const stage = useRef<HTMLDivElement>(null);
  const frame = useRef(0);
  const reduceMotion = useRef(false);
  const id = 'enamel-' + useId().replace(/:/g, '');
  useEffect(() => {
    const preference = matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => { reduceMotion.current = preference.matches; };
    update(); preference.addEventListener('change', update);
    return () => { preference.removeEventListener('change', update); cancelAnimationFrame(frame.current); };
  }, []);
  function move(e: PointerEvent<HTMLDivElement>) {
    if (reduceMotion.current || e.pointerType === 'touch') return;
    const box = e.currentTarget.getBoundingClientRect();
    const x = Math.max(-1, Math.min(1, (e.clientX - box.left) / box.width * 2 - 1));
    const y = Math.max(-1, Math.min(1, (e.clientY - box.top) / box.height * 2 - 1));
    cancelAnimationFrame(frame.current);
    frame.current = requestAnimationFrame(() => {
      stage.current?.style.setProperty('--tooth-rx', `${-y * 11}deg`);
      stage.current?.style.setProperty('--tooth-ry', `${x * 16}deg`);
      stage.current?.style.setProperty('--tooth-x', `${x * 9}px`);
      stage.current?.style.setProperty('--tooth-y', `${y * 6}px`);
    });
  }
  function reset() {
    cancelAnimationFrame(frame.current);
    for (const [key, value] of [['rx', '0deg'], ['ry', '0deg'], ['x', '0px'], ['y', '0px']]) stage.current?.style.setProperty(`--tooth-${key}`, value);
  }
  const shape = 'M139 85C108 72 79 87 77 121C74 156 91 192 101 224C111 257 117 304 130 343C138 367 151 374 163 356C177 334 177 287 191 269C198 260 207 260 214 270C229 292 230 335 243 356C254 374 268 365 277 341C290 305 292 262 305 225C318 190 341 151 332 115C326 89 308 77 281 83C250 90 239 105 210 103C181 102 164 95 139 85Z';
  return <div ref={stage} className="tooth-stage" onPointerMove={move} onPointerLeave={reset} aria-label="عرض السنّة التفاعلي">
    <div className="tooth-halo"/><div className="tooth-ring ring-one"/><div className="tooth-ring ring-two"/>
    <div className="tooth-model"><svg viewBox="0 0 410 420" role="img" aria-label="مجسم سنّة لامع ثلاثي الأبعاد يميل مع حركة الماوس">
      <defs>
        <linearGradient id={`${id}-body`} x1="91" y1="86" x2="302" y2="303" gradientUnits="userSpaceOnUse"><stop stopColor="#fff"/><stop offset=".28" stopColor="#f9fdff"/><stop offset=".53" stopColor="#e5f4fc"/><stop offset=".78" stopColor="#b7d9ed"/><stop offset="1" stopColor="#f4fbff"/></linearGradient>
        <linearGradient id={`${id}-edge`} x1="90" y1="150" x2="325" y2="260" gradientUnits="userSpaceOnUse"><stop stopColor="#d8f1ff"/><stop offset=".5" stopColor="#83b6d3"/><stop offset="1" stopColor="#d4edfb"/></linearGradient>
        <linearGradient id={`${id}-shine`} x1="106" y1="95" x2="183" y2="250" gradientUnits="userSpaceOnUse"><stop stopColor="white"/><stop offset="1" stopColor="white" stopOpacity="0"/></linearGradient>
        <linearGradient id={`${id}-groove`} x1="201" y1="234" x2="210" y2="326" gradientUnits="userSpaceOnUse"><stop stopColor="#8fbad1" stopOpacity=".55"/><stop offset="1" stopColor="#c5e6fa" stopOpacity="0"/></linearGradient>
        <radialGradient id={`${id}-gloss`} cx=".31" cy=".19" r=".8"><stop stopColor="#fff" stopOpacity=".9"/><stop offset=".5" stopColor="#fff" stopOpacity="0"/></radialGradient>
        <filter id={`${id}-shadow`} x="-50%" y="-40%" width="220%" height="220%"><feDropShadow dx="12" dy="20" stdDeviation="13" floodColor="#429ac8" floodOpacity=".16"/></filter>
        <filter id={`${id}-blur`}><feGaussianBlur stdDeviation="9"/></filter>
      </defs>
      <ellipse cx="209" cy="382" rx="94" ry="9" fill="#78bfe5" opacity=".24" filter={`url(#${id}-blur)`}/>
      <g filter={`url(#${id}-shadow)`}>
        <path d={shape} transform="translate(6 6)" fill={`url(#${id}-edge)`}/>
        <path d={shape} fill={`url(#${id}-body)`} stroke="#fff" strokeWidth="1.4"/>
        <path d={shape} fill={`url(#${id}-gloss)`}/>
        <path d="M108 107C94 127 101 163 112 193C117 204 119 205 120 192C111 153 115 132 129 113C137 102 118 96 108 107Z" fill={`url(#${id}-shine)`}/>
        <path d="M153 103C173 113 192 122 215 122C239 124 257 109 278 100" fill="none" stroke="#b9d8e9" strokeWidth="4" strokeLinecap="round" opacity=".65"/>
        <path d="M155 99C181 110 201 117 219 116C239 116 260 103 276 99" fill="none" stroke="white" strokeWidth="3" strokeLinecap="round"/>
        <path d="M167 338C177 319 176 276 191 255C204 235 217 253 226 276C232 291 232 317 239 337" fill="none" stroke={`url(#${id}-groove)`} strokeWidth="7" strokeLinecap="round"/>
        <path d="M321 116C331 146 309 190 299 217C286 250 287 293 273 328" fill="none" stroke="white" strokeOpacity=".8" strokeWidth="3" strokeLinecap="round"/>
      </g>
      <path d="m315 69 4 13 13 4-13 4-4 13-4-13-13-4 13-4 4-13Z" fill="white"/><path d="m98 242 3 9 9 3-9 3-3 9-3-9-9-3 9-3 3-9Z" fill="#9bd8f8"/>
    </svg></div>
    <div className="tooth-glass tooth-rating"><span className="lux-card-icon amber"><Star size={20} fill="currentColor"/></span><div><strong><bdi>4.9</bdi> تقييم التجربة</strong><small>نموذج تقييم للبورتفليو</small></div><span className="mini-stars">★★★★★</span></div>
    <div className="tooth-glass tooth-tech"><span className="lux-card-icon"><ScanLine size={22}/></span><div><strong>أحدث أجهزة الليزر</strong><small>نموذج لتجهيزات العيادة</small></div><span className="tech-pulse"/></div>
    <div className="tooth-glass tooth-instant"><span className="lux-card-icon"><CalendarCheck2 size={22}/></span><div><strong>حجز فوري في ٣٠ ثانية</strong><small>٣ خطوات بسيطة لابتسامتك</small></div></div>
    <span className="tooth-spark"><Sparkles size={24}/></span><span className="tooth-stage-label">DESIGNED AROUND YOUR SMILE</span>
  </div>;
}
