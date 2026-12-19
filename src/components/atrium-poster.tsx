/**
 * Server-rendered zero-GPU / no-JS portrait poster for `/welcome`. The lazy
 * depth-relief island overlays it only after its canvas is ready; no client
 * boundary or rendering library is imported here. The portrait art is
 * decorative (the identity copy is semantic SSR text), so it is rendered as a
 * CSS background layer inside an aria-hidden composition.
 */
export function AtriumPoster() {
  return (
    <div aria-hidden="true" className="atrium-portrait-poster" data-atrium-poster="">
      <span className="atrium-portrait-orbit atrium-portrait-orbit-outer" />
      <span className="atrium-portrait-orbit atrium-portrait-orbit-inner" />
      <span className="atrium-portrait-art" />
      <span className="atrium-portrait-rim" />
    </div>
  );
}
