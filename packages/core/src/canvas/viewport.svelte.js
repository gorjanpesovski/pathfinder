import { screenToWorld, worldToScreen, zoomAround, fitView } from "./coords.js";

/* Room kept free under a fitted page for the controls at the bottom of the canvas. */
const CONTROLS_HEIGHT = 56;

export class Viewport {
  x = $state(0);
  y = $state(0);
  zoom = $state(1);
  /* The zoom that is shown as 100%. */
  base = $state(1);
  width = $state(0);
  height = $state(0);

  transform = $derived(`translate(${this.x} ${this.y}) scale(${this.zoom})`);

  get center(){
    return { x: this.width / 2, y: this.height / 2 };
  }

  toWorld(point){
    return screenToWorld(this, point);
  }

  toScreen(point){
    return worldToScreen(this, point);
  }

  set(view){
    this.x = view.x;
    this.y = view.y;
    this.zoom = view.zoom;
  }

  panBy(dx, dy){
    this.x += dx;
    this.y += dy;
  }

  zoomAt(point, zoom){
    this.set(zoomAround(this, point, zoom));
  }

  zoomBy(factor){
    this.zoomAt(this.center, this.zoom * factor);
  }

  resetZoom(){
    this.zoomAt(this.center, this.base);
  }

  fit(bounds, padding = 40){
    if (this.width === 0 || this.height === 0) return;
    this.set(this.fitted(bounds, this.width, this.height, padding));
  }

  fitted(bounds, width, height, padding = 40){
    return fitView(bounds, width, height - Math.max(0, CONTROLS_HEIGHT - padding), padding);
  }

  /* After the canvas changed size: fits again if the bounds were fitted or completely visible before. */
  keepFit(bounds, before){
    if (!before.width || !before.height || !this.width || !this.height) return;
    const old = this.fitted(bounds, before.width, before.height);
    const same = Math.abs(old.x - this.x) < 1 && Math.abs(old.y - this.y) < 1 && Math.abs(old.zoom - this.zoom) < 0.001;
    const inside = (width, height) => {
      const from = this.toScreen(bounds);
      const to = this.toScreen({ x: bounds.x + bounds.width, y: bounds.y + bounds.height });
      return from.x >= 0 && from.y >= 0 && to.x <= width && to.y <= height;
    };
    if (same || (inside(before.width, before.height) && !inside(this.width, this.height))) this.fit(bounds);
  }
}
