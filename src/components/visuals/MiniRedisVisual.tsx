import "./ProjectVisuals.css";

export default function MiniRedisVisual() {
  return (
    <figure className="shot-frame">
      <div className="shot-frame__stage shot-frame__stage--dark">
        <img
          src="/miniredis.png"
          alt="MiniRedis terminal interface showing authentication and key-value commands"
          className="shot-frame__img"
          width="1280"
          height="720"
          loading="lazy"
          decoding="async"
        />
      </div>
      <figcaption className="shot-frame__caption">
        <span className="shot-frame__host">miniredis-web.onrender.com</span>
        <span className="shot-frame__kind">C++17 · epoll TCP server</span>
      </figcaption>
    </figure>
  );
}
