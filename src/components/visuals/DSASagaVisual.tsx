import "./ProjectVisuals.css";

export default function DSASagaVisual() {
  return (
    <figure className="shot-frame">
      <div className="shot-frame__stage">
        <img
          src="/dsasaga.png"
          alt="DSA Saga interface featuring algorithm editor and quick sort example"
          className="shot-frame__img"
          width="1280"
          height="720"
          loading="lazy"
          decoding="async"
        />
      </div>
      <figcaption className="shot-frame__caption">
        <span className="shot-frame__host">github.com/Vivekkumar0995/DSAsaga</span>
        <span className="shot-frame__kind">In development · Docker sandbox</span>
      </figcaption>
    </figure>
  );
}
