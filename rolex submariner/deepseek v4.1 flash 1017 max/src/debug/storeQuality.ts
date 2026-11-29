import { useUiStore, type Quality } from "../core/runtime";

/** Apply a rendering-quality preset to the live canvas. */
export const applyQuality = (quality: Quality): void => {
  useUiStore.getState().setQuality(quality);
  const canvas = document.querySelector("canvas");
  if (canvas) canvas.dataset.quality = quality;
};

/** Choose a sensible starting preset from device capabilities. */
export const detectInitialQuality = (): Quality => {
  if (typeof window === "undefined") return "balanced";
  const mobile = window.matchMedia("(max-width: 820px)").matches || /iPhone|iPad|Android/i.test(navigator.userAgent);
  const cores = navigator.hardwareConcurrency ?? 4;
  if (mobile) return cores >= 6 ? "balanced" : "safe";
  return cores >= 8 ? "cinematic" : "balanced";
};
