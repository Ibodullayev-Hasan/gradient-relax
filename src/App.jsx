import { useCallback, useEffect, useRef, useState } from "react";
import { createAudio } from "./audio.js";
import Sky from "./Sky.jsx";

// Sensorli ekranmi (telefon/planshet)?
const TOUCH = window.matchMedia("(pointer: coarse)").matches;
// Brauzer to'liq ekranni qo'llaydimi? (iPhone Safari qo'llamaydi, u yerda tugma chiqmaydi)
const CAN_FULL = !!(document.fullscreenEnabled || document.webkitFullscreenEnabled);

export default function App() {
  const [on, setOn] = useState(false);
  const [mute, setMute] = useState(false);
  const [gone, setGone] = useState(false);
  const [full, setFull] = useState(false);
  const [ui, setUi] = useState(true);
  const uiRef = useRef(true);
  const uiTimer = useRef(0);
  const cv = useRef(null);
  const st = useRef(null);
  const au = useRef(null);
  const live = useRef(false);
  const ptr = useRef({ x: 0.5, y: 0.5, tx: 0.5, ty: 0.5, seen: -1e9 });

  const start = useCallback(() => {
    if (au.current) {
      au.current.resume(); // ilova almashgandan yoki qo'ng'iroqdan keyin musiqani qayta yoqadi
      return;
    }
    try {
      au.current = createAudio();
    } catch (e) {
      console.error(e);
    }
    live.current = true;
    setOn(true);
  }, []);

  // Brauzer qoidasi: musiqa faqat bosish / tugma bosish bilan boshlanadi
  // (sichqoncha harakati "user gesture" hisoblanmaydi).
  useEffect(() => {
    window.addEventListener("pointerup", start);
    window.addEventListener("keydown", start);
    return () => {
      window.removeEventListener("pointerup", start);
      window.removeEventListener("keydown", start);
      if (au.current) {
        au.current.stop();
        au.current = null;
      }
    };
  }, [start]);

  useEffect(() => {
    if (!on) return;
    const id = setTimeout(() => setGone(true), 6000);
    return () => clearTimeout(id);
  }, [on]);

  // Gradient: har bir blok rangi x, y va vaqtga bog'liq; kursor atrofida yorug'lik
  useEffect(() => {
    const cvs = cv.current;
    const ctx = cvs.getContext("2d");
    const off = document.createElement("canvas");
    const octx = off.getContext("2d");
    const slow = window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 0.3 : 1;
    let cols = 0, rows = 0, img = null, raf = 0, lvl = 0.35;
    let cr, sa, ca, gx, gy, cg, sb, cb; // oldindan hisoblangan qiymatlar

    const size = () => {
      const w = st.current.clientWidth, hh = st.current.clientHeight;
      const res = TOUCH ? 120 : 140; // telefonda sal yengilroq
      const cell = Math.max(2, Math.round(Math.min(w, hh) / res)); // kichik katak = silliq gradient
      cvs.width = w;
      cvs.height = hh;
      cols = Math.ceil(w / cell);
      rows = Math.ceil(hh / cell);
      off.width = cols;
      off.height = rows;
      img = octx.createImageData(cols, rows);
      cr = new Float32Array(cols); sa = new Float32Array(cols); ca = new Float32Array(cols); gx = new Float32Array(cols);
      gy = new Float32Array(rows); cg = new Float32Array(rows); sb = new Float32Array(rows); cb = new Float32Array(rows);
    };
    size();

    const move = (e) => {
      const p = ptr.current;
      p.tx = e.clientX / innerWidth;
      p.ty = e.clientY / innerHeight;
      p.seen = performance.now();
      if (au.current) au.current.tone(p.tx);
    };
    addEventListener("resize", size);
    addEventListener("pointermove", move);
    addEventListener("pointerdown", move); // telefonda bosilgan joyga yorug'lik o'tadi

    const frame = (now) => {
      const t = (now / 1000) * slow;
      const p = ptr.current;
      const d = img.data;

      // kursor 2.5 soniya qimirlamasa, o'zi aylanib yuradi
      if (now - p.seen > 2500) {
        p.tx = 0.5 + 0.32 * Math.sin(t * 0.35);
        p.ty = 0.5 + 0.28 * Math.sin(t * 0.23 + 1);
      }
      p.x += (p.tx - p.x) * 0.06;
      p.y += (p.ty - p.y) * 0.06;
      lvl += ((live.current ? 1 : 0.35) - lvl) * 0.02;

      const asp = cvs.width / cvs.height;

      // x va y bo'yicha qiymatlarni bir marta hisoblaymiz (har piksel uchun emas)
      for (let x = 0; x < cols; x++) {
        const u = x / cols;
        const dx = (u - p.x) * asp;
        const a = t * 0.6 + u * 3;
        cr[x] = 255 * (0.5 + 0.5 * Math.sin(6.283 * (u * 0.6 + t * 0.04)));
        sa[x] = Math.sin(a);
        ca[x] = Math.cos(a);
        gx[x] = Math.exp(-dx * dx * 16);
      }
      for (let y = 0; y < rows; y++) {
        const v = y / rows;
        const dy = v - p.y;
        cg[y] = 255 * (0.5 + 0.5 * Math.sin(6.283 * (v * 0.5 + t * 0.03 + 0.25)));
        sb[y] = Math.sin(v * 2);
        cb[y] = Math.cos(v * 2);
        gy[y] = Math.exp(-dy * dy * 16);
      }

      let k = 0;
      for (let y = 0; y < rows; y++) {
        for (let x = 0; x < cols; x++) {
          const gl = gx[x] * gy[y];
          const r = cr[x] + 90 * gl;
          const g = cg[y] + 90 * gl;
          const b = 128 + 100 * (sa[x] * cb[y] + ca[x] * sb[y]) + 100 * gl;
          d[k] = Math.min(255, r) * lvl;
          d[k + 1] = Math.min(255, g) * lvl;
          d[k + 2] = Math.max(0, Math.min(255, b)) * lvl;
          d[k + 3] = 255;
          k += 4;
        }
      }
      octx.putImageData(img, 0, 0);
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(off, 0, 0, cols, rows, 0, 0, cvs.width, cvs.height);
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(raf);
      removeEventListener("resize", size);
      removeEventListener("pointermove", move);
      removeEventListener("pointerdown", move);
    };
  }, []);

  // To'liq ekran holatini kuzatamiz (Esc bilan chiqilganda ham yangilanadi)
  useEffect(() => {
    const sync = () => setFull(!!(document.fullscreenElement || document.webkitFullscreenElement));
    document.addEventListener("fullscreenchange", sync);
    document.addEventListener("webkitfullscreenchange", sync);
    return () => {
      document.removeEventListener("fullscreenchange", sync);
      document.removeEventListener("webkitfullscreenchange", sync);
    };
  }, []);

  const toggleFull = useCallback(() => {
    if (!CAN_FULL) return;
    const d = document;
    const el = d.documentElement;
    if (d.fullscreenElement || d.webkitFullscreenElement) {
      (d.exitFullscreen || d.webkitExitFullscreen).call(d);
    } else {
      const req = el.requestFullscreen || el.webkitRequestFullscreen;
      const p = req && req.call(el);
      if (p && p.catch) p.catch(() => {});
    }
  }, []);

  // F tugmasi yoki ikki marta bosish: to'liq ekran
  useEffect(() => {
    const onKey = (e) => {
      if ((e.key === "f" || e.key === "F") && !e.ctrlKey && !e.metaKey && !e.altKey) toggleFull();
    };
    const onDbl = (e) => {
      if (!e.target.closest(".tools")) toggleFull();
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("dblclick", onDbl);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("dblclick", onDbl);
    };
  }, [toggleFull]);

  // Kino pleyer kabi: to'liq ekranda 3.5 soniya qimirlamasangiz kursor va tugmalar yashirinadi
  const wake = useCallback(() => {
    if (!uiRef.current) {
      uiRef.current = true;
      setUi(true);
    }
    clearTimeout(uiTimer.current);
    uiTimer.current = setTimeout(() => {
      uiRef.current = false;
      setUi(false);
    }, 3500);
  }, []);

  useEffect(() => {
    wake();
    window.addEventListener("pointermove", wake);
    window.addEventListener("pointerdown", wake);
    return () => {
      window.removeEventListener("pointermove", wake);
      window.removeEventListener("pointerdown", wake);
      clearTimeout(uiTimer.current);
    };
  }, [wake]);

  useEffect(() => {
    document.body.classList.toggle("idle", full && !ui);
  }, [full, ui]);

  const toggle = () => {
    const m = !mute;
    setMute(m);
    if (au.current) au.current.mute(m);
  };

  return (
    <>
      <Sky awake={on} />
      <div className="stage" ref={st}>
        <canvas ref={cv} />
      </div>
      <div className={"hint" + (gone ? " off" : "")}>
        {on
          ? TOUCH ? "barmoq bilan suring" : "sichqonchani harakatlantiring"
          : "musiqa uchun ekranga bosing"}
      </div>
      <div className="tools">
        {CAN_FULL && (
          <button
            className="btn"
            onClick={toggleFull}
            aria-label={full ? "To'liq ekrandan chiqish" : "To'liq ekran"}
          >
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor"
              strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d={full ? "M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5" : "M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"} />
            </svg>
          </button>
        )}
        {on && (
          <button className="btn" onClick={toggle} aria-label={mute ? "Ovozni yoqish" : "Ovozni o'chirish"}>
            {mute ? "🔇" : "🔊"}
          </button>
        )}
      </div>
    </>
  );
}
