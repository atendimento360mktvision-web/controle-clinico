const SLIDE = {
  image: "/brand/clinica-recepcao.jpg",
  kicker: "Recepção",
  title: "A sala de espera no horário",
  text: "Quem chega entra no fluxo do dia. A agenda e o prontuário ficam na mesma tela.",
};

export function LoginShowcase() {
  return (
    <section className="login-story">
      <div className="login-brandline">
        <span className="co-mark" aria-hidden="true"><i /><i /><i /><i /></span>
        <strong>controle clínico</strong>
      </div>
      <p className="login-kicker">NOVIDADES</p>
      <p className="login-slide-kicker">{SLIDE.kicker}</p>
      <h1>{SLIDE.title}</h1>
      <p className="login-slide-text">{SLIDE.text}</p>
      <div className="login-stage">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={SLIDE.image} alt="Ambiente genérico de clínica, sem marca de terceiros" width={1280} height={720} />
      </div>
    </section>
  );
}
