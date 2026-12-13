import { useEffect, useRef } from "react";
import "./sky.css";

// Yaltiroq zarralar ranglari (R, G, B)
const TINTS = [
  [255, 120, 200], // pushti
  [110, 200, 255], // havorang
  [170, 130, 255], // binafsha
  [255, 220, 140], // oltin
];

// Yumshoq "nur" sprayti: bir marta chizib, keyin nusxalab ishlatamiz
function makeSprite([r, g, b]) {
  const s = 64;
  const c = document.createElement("canvas");
  c.width = c.height = s;
  const x = c.getContext("2d");
  const grd = x.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
  grd.addColorStop(0, "rgba(255,255,255,1)");
  grd.addColorStop(0.15, `rgba(${r},${g},${b},0.9)`);
  grd.addColorStop(0.5, `rgba(${r},${g},${b},0.18)`);
  grd.addColorStop(1, `rgba(${r},${g},${b},0)`);
  x.fillStyle = grd;
  x.fillRect(0, 0, s, s);
  return c;
}

export default function Sky({ awake }) {
  const cv = useRef(null);
  const wake = useRef(0.7);

  useEffect(() => {
    wake.current = awake ? 1 : 0.7; // musiqa boshlanganda osmon yorishadi
  }, [awake]);

  useEffect(() => {
    const cvs = cv.current;
    const ctx = cvs.getContext("2d");
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const sprites = TINTS.map(makeSprite);
    const m = { x: 0.5, y: 0.5, tx: 0.5, ty: 0.5 };
    let W = 0, H = 0, stars = [], motes = [], shoot = null;
    let nextShoot = 4, raf = 0, gain = 0.7, last = performance.now();

    const fit = () => {
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      W = innerWidth;
      H = innerHeight;
      cvs.width = W * dpr;
      cvs.height = H * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const populate = () => {

      // yulduzlar (soni: Math.min(360, ...) ni o'zgartiring)
      const n = Math.min(360, Math.max(110, Math.round((W * H) / 6000))); // telefonda ham yetarli
      stars = Array.from({ length: n }, () => ({
        x: Math.random(),
        y: Math.random(),
        z: 0.2 + Math.random() * 0.8, // chuqurlik (parallax uchun)
        r: 0.4 + Math.random() * 1.1,
        a: 0.25 + Math.random() * 0.6,
        sp: 0.6 + Math.random() * 2.2,
        ph: Math.random() * 6.283,
        warm: Math.random() < 0.18,
      }));

      // suzib yuruvchi yaltiroq zarralar
      const k = Math.min(46, Math.max(16, Math.round((W * H) / 40000)));
      motes = Array.from({ length: k }, () => ({
        x: Math.random() * W,
        y: Math.random() * H,
        vx: (Math.random() - 0.5) * 6,
        vy: -(3 + Math.random() * 8),
        s: 10 + Math.random() * 26,
        t: Math.floor(Math.random() * TINTS.length),
        ph: Math.random() * 6.283,
        sp: 0.4 + Math.random() * 1.2,
      }));
    };
    fit();
    populate();

    const onResize = () => {
      const widthChanged = innerWidth !== W;
      fit();
      if (widthChanged) populate(); // faqat balandlik o'zgarsa (manzil paneli) qayta yaratmaymiz
    };

    const move = (e) => {
      m.tx = e.clientX / W;
      m.ty = e.clientY / H;
    };
    addEventListener("resize", onResize);
    addEventListener("pointermove", move);
    addEventListener("pointerdown", move);

    const frame = (now) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const t = now / 1000;
      gain += (wake.current - gain) * 0.02;
      m.x += (m.tx - m.x) * 0.05;
      m.y += (m.ty - m.y) * 0.05;

      ctx.clearRect(0, 0, W, H);

      // 1) yulduzlar: miltillaydi va kursorga qarab sal siljiydi
      ctx.globalCompositeOperation = "source-over";
      const ox = (m.x - 0.5) * -26;
      const oy = (m.y - 0.5) * -26;
      for (const s of stars) {
        const tw = still ? 1 : 0.55 + 0.45 * Math.sin(t * s.sp + s.ph);
        const px = s.x * W + ox * s.z;
        const py = s.y * H + oy * s.z;
        ctx.globalAlpha = s.a * tw * gain;
        ctx.fillStyle = s.warm ? "#ffe6b8" : "#cfe0ff";
        ctx.beginPath();
        ctx.arc(px, py, s.r, 0, 6.283);
        ctx.fill();
        if (s.r > 1.2) {
          ctx.globalAlpha = s.a * tw * gain * 0.5;
          ctx.drawImage(sprites[1], px - 8, py - 8, 16, 16);
        }
      }

      // 2) yaltiroq zarralar: sekin ko'tariladi, kursorga tortiladi
      ctx.globalCompositeOperation = "lighter";
      for (const p of motes) {
        if (!still) {
          p.x += (p.vx + Math.sin(t * p.sp + p.ph) * 8) * dt;
          p.y += p.vy * dt;
          const dx = m.x * W - p.x;
          const dy = m.y * H - p.y;
          const d = Math.hypot(dx, dy);
          if (d < 280 && d > 1) {
            const f = (1 - d / 280) * 36 * dt;
            p.x += (dx / d) * f;
            p.y += (dy / d) * f;
          }
          if (p.y < -p.s) {
            p.y = H + p.s;
            p.x = Math.random() * W;
          }
          if (p.x < -p.s) p.x = W + p.s;
          else if (p.x > W + p.s) p.x = -p.s;
        }
        const pulse = 0.5 + 0.5 * Math.sin(t * p.sp * 1.7 + p.ph);
        ctx.globalAlpha = (0.25 + 0.5 * pulse) * gain;
        ctx.drawImage(sprites[p.t], p.x - p.s / 2, p.y - p.s / 2, p.s, p.s);
      }

      // 3) uchar yulduz: har 6-15 soniyada bir marta
      if (!still) {
        nextShoot -= dt;
        if (!shoot && nextShoot <= 0) {
          const a = 0.35 + Math.random() * 0.3;
          shoot = {
            x: Math.random() * W * 0.8,
            y: Math.random() * H * 0.35,
            vx: Math.cos(a) * 900,
            vy: Math.sin(a) * 900,
            life: 0,
          };
          nextShoot = 6 + Math.random() * 9;
        }
        if (shoot) {
          shoot.life += dt;
          shoot.x += shoot.vx * dt;
          shoot.y += shoot.vy * dt;
          const f = 1 - shoot.life / 0.9;
          if (f <= 0) {
            shoot = null;
          } else {
            const tx = shoot.x - shoot.vx * 0.12;
            const ty = shoot.y - shoot.vy * 0.12;
            const g = ctx.createLinearGradient(shoot.x, shoot.y, tx, ty);
            g.addColorStop(0, `rgba(255,255,255,${0.9 * f * gain})`);
            g.addColorStop(1, "rgba(160,190,255,0)");
            ctx.globalAlpha = 1;
            ctx.strokeStyle = g;
            ctx.lineWidth = 1.6;
            ctx.lineCap = "round";
            ctx.beginPath();
            ctx.moveTo(shoot.x, shoot.y);
            ctx.lineTo(tx, ty);
            ctx.stroke();
          }
        }
      }

      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(raf);
      removeEventListener("resize", onResize);
      removeEventListener("pointermove", move);
      removeEventListener("pointerdown", move);
    };
  }, []);

  return (
    <>
      <div className="nebula" />
      <canvas className="sky" ref={cv} />
    </>
  );
}
