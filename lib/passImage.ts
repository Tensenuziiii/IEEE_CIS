import type { RegistrationWithEvent } from "@/types";
import { artFor, layOut } from "./art";
import { mix, palette } from "./palette";
import { formatDate, formatTime } from "./utils";

/** Break text into lines that fit. */
function lines(g: CanvasRenderingContext2D, text: string, max: number) {
  const out: string[] = [];
  for (const word of text.split(" ")) {
    const last = out[out.length - 1];
    if (last !== undefined && g.measureText(`${last} ${word}`).width <= max) out[out.length - 1] = `${last} ${word}`;
    else out.push(word);
  }
  return out;
}

const loadImage = (src: string) =>
  new Promise<HTMLImageElement | null>((done) => {
    const img = new Image();
    img.onload = () => done(img);
    img.onerror = () => done(null);
    img.src = src;
  });

/** Saves the pass as a tall picture that looks like the one on screen, sized for a phone. */
export async function downloadPass(r: RegistrationWithEvent, qr: HTMLCanvasElement | null) {
  const W = 1080, H = 1740, TOP = 700, STUB = 560, PAD = 84;
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const g = c.getContext("2d");
  if (!g) return;
  await document.fonts?.ready;
  const css = getComputedStyle(document.documentElement);
  const display = css.getPropertyValue("--font-space-grotesk") || "system-ui, sans-serif";
  const body = css.getPropertyValue("--font-inter") || "system-ui, sans-serif";

  g.beginPath();
  g.roundRect(0, 0, W, H, 88);
  g.clip();
  g.fillStyle = palette.white;
  g.fillRect(0, 0, W, H);

  // Artwork
  const cover = r.event.coverImage ? await loadImage(r.event.coverImage) : null;
  g.save();
  g.beginPath();
  g.rect(0, 0, W, TOP);
  g.clip();
  if (cover) {
    const k = Math.max(W / cover.width, TOP / cover.height);
    g.drawImage(cover, (W - cover.width * k) / 2, (TOP - cover.height * k) / 2, cover.width * k, cover.height * k);
  } else {
    g.scale(2.4, 2.4); // drawn at on-screen size, then enlarged, so the beads keep their scale
    layOut(artFor(r.event.art, r.event.category), W / 2.4, TOP / 2.4, r.event.coverSeed)(g, 0.8);
  }
  g.restore();
  const melt = g.createLinearGradient(0, TOP - 260, 0, TOP);
  melt.addColorStop(0, "rgb(255 255 255 / 0)");
  melt.addColorStop(1, palette.white);
  g.fillStyle = melt;
  g.fillRect(0, TOP - 260, W, 261);

  // Event
  g.fillStyle = palette.ink;
  g.font = `700 92px ${display}`;
  g.letterSpacing = "-4px";
  let y = TOP + 40;
  for (const line of lines(g, r.event.title, W - PAD * 2)) {
    g.fillText(line, PAD, y);
    y += 90;
  }
  g.letterSpacing = "0px";
  g.font = `500 40px ${body}`;
  g.fillStyle = palette.inkSoft;
  g.fillText(`${formatDate(r.event.startsAt, { weekday: "long", day: "numeric", month: "long" })}, ${formatTime(r.event.startsAt)}`, PAD, y + 10);
  g.fillText(r.event.venue, PAD, y + 68);

  // Stub
  const s = H - STUB;
  const wash = g.createLinearGradient(0, s, W, H);
  wash.addColorStop(0, mix(palette.ice, palette.white, 0.45));
  wash.addColorStop(1, mix(palette.sand, palette.white, 0.55));
  g.fillStyle = wash;
  g.fillRect(0, s, W, STUB);
  g.strokeStyle = mix(palette.cobalt, palette.white, 0.6);
  g.lineWidth = 5;
  g.setLineDash([20, 18]);
  g.beginPath();
  g.moveTo(70, s);
  g.lineTo(W - 70, s);
  g.stroke();
  g.fillStyle = palette.white;
  g.beginPath();
  g.roundRect(PAD, s + 90, 380, 380, 44);
  g.fill();
  g.imageSmoothingEnabled = false;
  if (qr) g.drawImage(qr, PAD + 32, s + 122, 316, 316);

  const x = PAD + 430, max = W - x - PAD + 20;
  g.fillStyle = palette.ink;
  g.font = `700 58px ${display}`;
  g.letterSpacing = "-1.5px";
  y = s + 146;
  let names = lines(g, r.participant.fullName, max);
  if (names.length > 2) {
    g.font = `700 44px ${display}`;
    names = lines(g, r.participant.fullName, max).slice(0, 3);
  }
  for (const line of names) {
    g.fillText(line, x, y, max);
    y += names.length > 2 ? 48 : 62;
  }
  g.letterSpacing = "0px";
  g.font = `500 34px ${body}`;
  g.fillStyle = palette.inkSoft;
  g.fillText(r.team ? `Team ${r.team.teamName} (${r.team.members.length + 1})` : r.participant.usn, x, y + 6, max);
  g.fillText(`${r.participant.branch}, year ${r.participant.year}`, x, y + 54, max);
  g.font = `700 52px ${display}`;
  g.fillStyle = palette.cobalt;
  g.fillText(r.ticketCode, x, s + 458, max);

  // Bites where the stub tears off
  g.globalCompositeOperation = "destination-out";
  g.beginPath();
  g.arc(0, s, 44, 0, Math.PI * 2);
  g.arc(W, s, 44, 0, Math.PI * 2);
  g.fill();

  // On the page colour, with a little room and a shadow, so it looks right in any gallery or chat.
  const M = 72;
  const sheet = document.createElement("canvas");
  sheet.width = W + M * 2;
  sheet.height = H + M * 2;
  const s2 = sheet.getContext("2d")!;
  s2.fillStyle = palette.canvas;
  s2.fillRect(0, 0, sheet.width, sheet.height);
  s2.shadowColor = "rgb(0 58 99 / 0.28)";
  s2.shadowBlur = 60;
  s2.shadowOffsetY = 22;
  s2.drawImage(c, M, M);

  const a = document.createElement("a");
  a.href = sheet.toDataURL("image/png");
  a.download = `${r.ticketCode}.png`;
  a.click();
}
