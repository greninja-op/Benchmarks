import { CanvasTexture, SRGBColorSpace } from "three";
import { createCanvas } from "../textures";
import { SPEC } from "../spec";

/**
 * Procedural dial artwork. Everything is drawn at 2048² (printing) and
 * 2048² (date wheel) so the typography and numerals survive macro framing.
 * Fonts are the site's self-hosted Bodoni Moda / Inter; if they are still
 * loading the texture is redrawn after `document.fonts.ready`.
 */

const PRINT_SIZE = 2048;
const DATE_SIZE = 2048;
const DIAL_DIAMETER = SPEC.dial.radius * 2;

type Ctx2D = CanvasRenderingContext2D & { letterSpacing?: string };

const setTracking = (ctx: CanvasRenderingContext2D, value: string): void => {
  (ctx as Ctx2D).letterSpacing = value;
};

export interface DialTextures {
  printing: CanvasTexture;
  dateRing: CanvasTexture;
  redraw: () => void;
}

export const createDialTextures = (): DialTextures => {
  const printCanvas = createCanvas(PRINT_SIZE, PRINT_SIZE);
  const pctx = printCanvas.getContext("2d")!;
  const dateCanvas = createCanvas(DATE_SIZE, DATE_SIZE);
  const dctx = dateCanvas.getContext("2d")!;

  const drawDial = (): void => {
    const S = PRINT_SIZE / DIAL_DIAMETER; // px per metre
    const cx = PRINT_SIZE / 2;
    const cy = PRINT_SIZE / 2;
    const M = (x: number, y: number): [number, number] => [cx + x * S, cy - y * S];
    pctx.clearRect(0, 0, PRINT_SIZE, PRINT_SIZE);
    pctx.textAlign = "center";
    pctx.textBaseline = "middle";
    setTracking(pctx, "0px");

    // minute track — white printed ticks on the outer dial
    for (let m = 0; m < 60; m++) {
      const angle = (m / 60) * Math.PI * 2;
      const major = m % 5 === 0;
      const r0 = 0.01425;
      const r1 = major ? 0.01505 : 0.01472;
      const x0 = cx + Math.sin(angle) * r0 * S;
      const y0 = cy - Math.cos(angle) * r0 * S;
      const x1 = cx + Math.sin(angle) * r1 * S;
      const y1 = cy - Math.cos(angle) * r1 * S;
      pctx.strokeStyle = major ? "rgba(244, 248, 252, 0.92)" : "rgba(238, 244, 250, 0.72)";
      pctx.lineWidth = major ? 2.4 : 1.25;
      pctx.beginPath();
      pctx.moveTo(x0, y0);
      pctx.lineTo(x1, y1);
      pctx.stroke();
    }

    // ROLEX wordmark
    pctx.fillStyle = "rgba(243, 248, 252, 0.97)";
    pctx.font = `500 ${Math.round(0.00128 * S)}px "Bodoni Moda", "Times New Roman", serif`;
    setTracking(pctx, `${0.055 * 0.00128 * S}px`);
    pctx.fillText("ROLEX", cx, cy - 0.00565 * S);

    // OYSTER PERPETUAL DATE
    pctx.font = `500 ${Math.round(0.00048 * S)}px "Inter", sans-serif`;
    setTracking(pctx, `${0.16 * 0.00048 * S}px`);
    pctx.fillText("OYSTER PERPETUAL DATE", cx, cy - 0.0047 * S);

    // SUBMARINER
    pctx.font = `500 ${Math.round(0.00088 * S)}px "Inter", sans-serif`;
    setTracking(pctx, `${0.24 * 0.00088 * S}px`);
    pctx.fillText("SUBMARINER", cx, cy + 0.00345 * S);

    // 1000ft = 300m
    pctx.font = `400 ${Math.round(0.0006 * S)}px "Inter", sans-serif`;
    setTracking(pctx, `${0.06 * 0.0006 * S}px`);
    pctx.fillText("1000ft = 300m", cx, cy + 0.00462 * S);

    // SUPERLATIVE CHRONOMETER
    pctx.font = `500 ${Math.round(0.00042 * S)}px "Inter", sans-serif`;
    setTracking(pctx, `${0.14 * 0.00042 * S}px`);
    pctx.fillText("SUPERLATIVE CHRONOMETER", cx, cy + 0.00575 * S);

    // OFFICIALLY CERTIFIED
    pctx.font = `500 ${Math.round(0.00042 * S)}px "Inter", sans-serif`;
    setTracking(pctx, `${0.14 * 0.00042 * S}px`);
    pctx.fillText("OFFICIALLY CERTIFIED", cx, cy + 0.0065 * S);

    // SWISS MADE
    pctx.font = `400 ${Math.round(0.00036 * S)}px "Inter", sans-serif`;
    setTracking(pctx, `${0.18 * 0.00036 * S}px`);
    pctx.fillStyle = "rgba(243, 248, 252, 0.9)";
    pctx.fillText("SWISS MADE", cx, cy + 0.01355 * S);

    // subtle outer shadow ring where the rehaut meets the dial
    const ringGrad = pctx.createRadialGradient(cx, cy, 0.0141 * S, cx, cy, 0.01555 * S);
    ringGrad.addColorStop(0, "rgba(4, 16, 30, 0)");
    ringGrad.addColorStop(0.55, "rgba(4, 16, 30, 0.16)");
    ringGrad.addColorStop(1, "rgba(4, 16, 30, 0.42)");
    pctx.fillStyle = ringGrad;
    pctx.beginPath();
    pctx.arc(cx, cy, 0.01555 * S, 0, Math.PI * 2);
    pctx.fill();

    setTracking(pctx, "0px");
  };

  const drawDates = (): void => {
    const scale = DATE_SIZE / (SPEC.dial.radius * 2 * 0.925); // disc diameter
    const cx = DATE_SIZE / 2;
    const cy = DATE_SIZE / 2;
    dctx.clearRect(0, 0, DATE_SIZE, DATE_SIZE);
    // white date wheel
    dctx.fillStyle = "#f4f2ea";
    dctx.beginPath();
    dctx.arc(cx, cy, 0.01435 * scale, 0, Math.PI * 2);
    dctx.fill();
    dctx.strokeStyle = "rgba(20, 22, 24, 0.18)";
    dctx.lineWidth = 2;
    dctx.stroke();

    const step = (Math.PI * 2) / 31;
    const radius = 0.01035 * scale;
    dctx.fillStyle = "#17191b";
    dctx.textAlign = "center";
    dctx.textBaseline = "middle";
    setTracking(dctx, "0px");
    for (let d = 1; d <= 31; d++) {
      const localAngle = (d - 1) * step;
      const x = cx + Math.cos(localAngle) * radius;
      const y = cy - Math.sin(localAngle) * radius;
      dctx.save();
      dctx.translate(x, y);
      dctx.rotate(-localAngle);
      dctx.font = `600 ${Math.round(0.0020 * scale)}px "Inter", sans-serif`;
      dctx.fillText(String(d), 0, 0);
      dctx.restore();
    }
    setTracking(dctx, "0px");
  };

  drawDial();
  drawDates();

  const printing = new CanvasTexture(printCanvas);
  printing.colorSpace = SRGBColorSpace;
  printing.anisotropy = 8;
  printing.needsUpdate = true;

  const dateRing = new CanvasTexture(dateCanvas);
  dateRing.colorSpace = SRGBColorSpace;
  dateRing.anisotropy = 8;
  dateRing.needsUpdate = true;

  return {
    printing,
    dateRing,
    redraw: () => {
      drawDial();
      drawDates();
      printing.needsUpdate = true;
      dateRing.needsUpdate = true;
    },
  };
};
