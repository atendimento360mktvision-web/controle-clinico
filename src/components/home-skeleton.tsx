export function HomeSkeleton() {
  return (
    <div className="home" aria-busy="true">
      <p className="home-welcome"><span className="ms">home</span> Bem-vindo!</p>
      <section className="home-hello">
        <div>
          <h1 className="co-title home-hi">{"\u00a0"}</h1>
          <p className="home-access"><strong>{"\u00a0"}</strong></p>
          <p className="home-sub">{"\u00a0"}</p>
          <div className="home-chips">
            <span className="chip-count">{"\u00a0"}</span>
            <span className="chip-warn">{"\u00a0"}</span>
            <span className="chip-person" />
          </div>
        </div>
        <div className="home-banners">
          <article className="home-banner is-recepcao" />
          <article className="home-banner is-consulta" />
          <article className="home-banner is-aviso" />
        </div>
      </section>
      <section className="home-board home-board-slot" />
    </div>
  );
}
