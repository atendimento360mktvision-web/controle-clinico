"use client";

import { useEffect, useState } from "react";

const SLIDES = [
  {
    image: "/brand/clinica-recepcao.jpg",
    kicker: "Recepção",
    title: "A sala de espera no horário",
    text: "Quem chega entra no fluxo do dia. A agenda e o prontuário ficam na mesma tela.",
  },
  {
    image: "/brand/clinica-consulta.jpg",
    kicker: "Atendimento",
    title: "O dia da clínica em um lugar",
    text: "Profissional, sala e retorno combinados, sem planilha ao lado do sistema.",
  },
];

export function LoginShowcase() {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    setReady(true);
  }, []);
  useEffect(() => {
    if (!ready || paused) return;
    const timer = window.setInterval(() => setIndex((value) => (value + 1) % SLIDES.length), 7000);
    return () => window.clearInterval(timer);
  }, [paused, ready]);
  const slide = SLIDES[ready ? index : 0];

  return (
    <section className="login-story">
      <div className="login-brandline">
        <span className="co-mark" aria-hidden="true"><i /><i /><i /><i /></span>
        <strong>controle clínico</strong>
      </div>
      <p className="login-kicker">NOVIDADES</p>
      <p className="login-slide-kicker">{slide.kicker}</p>
      <h1>{slide.title}</h1>
      <p className="login-slide-text">{slide.text}</p>
      <div className="login-stage">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={slide.image} alt="Ambiente genérico de clínica, sem marca de terceiros" width={1280} height={720} />
      </div>
      <div className="login-progress">
        {SLIDES.map((item, itemIndex) => (
          <button key={item.title} type="button" aria-label={`Novidade ${itemIndex + 1}`} className={itemIndex === index ? "is-on" : ""} onClick={() => setIndex(itemIndex)}>
            <span />
          </button>
        ))}
        <button type="button" className="login-pause" aria-label={paused ? "Reproduzir" : "Pausar"} onClick={() => setPaused((value) => !value)}>
          <span className="ms">{paused ? "play_arrow" : "pause"}</span>
        </button>
      </div>
    </section>
  );
}
