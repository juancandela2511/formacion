// Delivered by Originkit · stack: nextjs · styling: tailwind
/* eslint-disable */
// @ts-nocheck
"use client";
import { useEffect, useRef } from "react"
import WaveGrid from "@/components/originkit/ui/hero-61/wave-grid"

// Drops a ripple at a point on the field so it looks alive before anyone
// touches it. Goes through the canvas's own pointerdown listener, so the
// component stays untouched.
function poke(canvas: HTMLCanvasElement, fx: number, fy: number) {
  const r = canvas.getBoundingClientRect()
  canvas.dispatchEvent(
    new PointerEvent("pointerdown", {
      clientX: r.left + r.width * fx,
      clientY: r.top + r.height * fy,
    })
  )
}

export default function App() {
  const gridRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return
    const canvas = gridRef.current?.querySelector("canvas")
    if (!canvas) return
    poke(canvas, 0.62, 0.55)
    const id = setInterval(
      () => poke(canvas, 0.5 + Math.random() * 0.45, 0.25 + Math.random() * 0.65),
      2600
    )
    return () => clearInterval(id)
  }, [])

  return (
    <section className="hero">
      <div className="hero-grid" ref={gridRef}>
        <WaveGrid
          base="#FFFFFF"
          crest="#6A00F4"
          grid={20}
          gap={3}
          amplitude={10}
          waveSpeed={5}
          trail={6}
          tilt={9}
          yaw={-32}
          sizePercent={200}
        />
      </div>

      <header className="nav">
        <a className="brand" href="/">
          {/* Three stacked layers, the top one solid: "the next layer". */}
          <svg viewBox="0 0 40 40" width="38" height="38" aria-hidden="true">
            <path d="M20 18 34 25 20 32 6 25Z" fill="#D9C2FF" />
            <path d="M20 12 34 19 20 26 6 19Z" fill="#A465FF" />
            <path d="M20 6 34 13 20 20 6 13Z" fill="#6A00F4" />
          </svg>
          Blocky
        </a>
        <nav>
          <a href="#">Infrastructure</a>
          <a href="#">Ecosystem</a>
          <a href="#">Docs</a>
        </nav>
      </header>

      <div className="copy">
        <h1>
          The Next Layer
          <br />
          of Innovation.
        </h1>
        <p>
          Advancing decentralized technology through infrastructure built for interoperability,
          flexibility, and long-term growth.
        </p>
        <div className="ctas">
          <a className="btn btn-primary" href="#">Explore Blocky</a>
          <a className="btn btn-secondary" href="#">View Documentation</a>
        </div>
      </div>
    </section>
  )
}
