/* Hình trang trí vẽ bằng nét, dùng cho các mẫu khung. Mỗi hình vẽ quanh tâm (x, y), cỡ s. */
type C = CanvasRenderingContext2D;

function dot(c: C, x: number, y: number, r: number, fill: string) {
  c.beginPath();
  c.arc(x, y, r, 0, Math.PI * 2);
  c.fillStyle = fill;
  c.fill();
}

function oval(c: C, x: number, y: number, rx: number, ry: number, fill: string, rot = 0) {
  c.beginPath();
  c.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2);
  c.fillStyle = fill;
  c.fill();
}

/** Đặt hệ toạ độ 100×100 quanh tâm để các hình bên dưới vẽ bằng số cố định. */
function at(c: C, x: number, y: number, s: number, draw: () => void, rot = 0) {
  c.save();
  c.translate(x, y);
  c.rotate(rot);
  c.scale(s / 100, s / 100);
  c.lineJoin = "round";
  c.lineCap = "round";
  draw();
  c.restore();
}

export function flower(c: C, x: number, y: number, s: number, petal: string, centre: string) {
  at(c, x, y, s, () => {
    for (let i = 0; i < 5; i++) {
      const a = -Math.PI / 2 + (i * Math.PI * 2) / 5;
      dot(c, Math.cos(a) * 25, Math.sin(a) * 25, 24, petal);
    }
    dot(c, 0, 0, 20, petal);
    dot(c, 0, 0, 11, centre);
  });
}

export function bell(c: C, x: number, y: number, s: number) {
  at(c, x, y, s, () => {
    dot(c, 0, 42, 9, "#a8791f");
    c.beginPath();
    c.moveTo(-28, 28);
    c.bezierCurveTo(-28, -12, -22, -38, 0, -38);
    c.bezierCurveTo(22, -38, 28, -12, 28, 28);
    c.lineTo(40, 36);
    c.lineTo(-40, 36);
    c.closePath();
    c.fillStyle = "#e0b23a";
    c.fill();
    c.lineWidth = 4;
    c.strokeStyle = "#a8791f";
    c.stroke();
    c.beginPath();
    c.moveTo(-18, -46); c.lineTo(0, -36); c.lineTo(18, -46); c.lineTo(13, -30); c.lineTo(0, -36); c.lineTo(-13, -30);
    c.closePath();
    c.fillStyle = "#c8262c";
    c.fill();
  });
}

export function tree(c: C, x: number, y: number, s: number, green = "#2f7d4f") {
  at(c, x, y, s, () => {
    c.fillStyle = "#6b4424";
    c.fillRect(-6, 30, 12, 18);
    c.fillStyle = green;
    for (const [top, half, bottom] of [[-48, 22, -18], [-30, 30, 6], [-10, 38, 32]]) {
      c.beginPath();
      c.moveTo(0, top); c.lineTo(half, bottom); c.lineTo(-half, bottom);
      c.closePath();
      c.fill();
    }
  });
}

export function snowman(c: C, x: number, y: number, s: number) {
  at(c, x, y, s, () => {
    c.lineWidth = 3;
    c.strokeStyle = "#c3c9d1";
    for (const [cy, r] of [[22, 27], [-16, 20]]) {
      c.beginPath(); c.arc(0, cy, r, 0, Math.PI * 2); c.fillStyle = "#fff"; c.fill(); c.stroke();
    }
    c.beginPath();
    c.moveTo(-14, -48); c.lineTo(14, -48); c.lineTo(20, -32); c.lineTo(-20, -32);
    c.closePath();
    c.fillStyle = "#c8262c";
    c.fill();
    c.beginPath(); c.roundRect(-23, 0, 46, 9, 4); c.fill();
    dot(c, -7, -19, 2.6, "#222");
    dot(c, 7, -19, 2.6, "#222");
    c.beginPath(); c.moveTo(0, -14); c.lineTo(10, -11); c.lineTo(0, -9); c.closePath();
    c.fillStyle = "#f08a2b"; c.fill();
  });
}

export function house(c: C, x: number, y: number, s: number) {
  at(c, x, y, s, () => {
    c.fillStyle = "#c98a4b";
    c.fillRect(-32, -2, 64, 46);
    c.beginPath();
    c.moveTo(0, -46); c.lineTo(46, -6); c.lineTo(38, 4); c.lineTo(-38, 4); c.lineTo(-46, -6);
    c.closePath();
    c.fillStyle = "#fff";
    c.fill();
    c.beginPath(); c.roundRect(-9, 14, 18, 30, 9); c.fillStyle = "#7a3b16"; c.fill();
    dot(c, -20, 12, 5, "#c8262c");
    dot(c, 20, 12, 5, "#2f9b5c");
  });
}

export function gift(c: C, x: number, y: number, s: number, ribbon = "#e0b23a") {
  at(c, x, y, s, () => {
    c.fillStyle = "#c8262c";
    c.fillRect(-36, -12, 72, 52);
    c.fillStyle = "#b01f25";
    c.fillRect(-42, -24, 84, 16);
    c.fillStyle = ribbon;
    c.fillRect(-7, -24, 14, 64);
    c.lineWidth = 7;
    c.strokeStyle = ribbon;
    c.beginPath(); c.moveTo(0, -24); c.quadraticCurveTo(-22, -46, -18, -30); c.stroke();
    c.beginPath(); c.moveTo(0, -24); c.quadraticCurveTo(22, -46, 18, -30); c.stroke();
  });
}

export function gingerbread(c: C, x: number, y: number, s: number) {
  at(c, x, y, s, () => {
    const brown = "#c98a4b";
    c.strokeStyle = brown;
    c.lineWidth = 15;
    c.beginPath(); c.moveTo(-30, -4); c.lineTo(30, -4); c.stroke();
    c.beginPath(); c.moveTo(0, -6); c.lineTo(0, 18); c.stroke();
    c.beginPath(); c.moveTo(0, 16); c.lineTo(-18, 44); c.stroke();
    c.beginPath(); c.moveTo(0, 16); c.lineTo(18, 44); c.stroke();
    dot(c, 0, -30, 18, brown);
    c.fillStyle = "#c8262c";
    c.beginPath(); c.roundRect(-13, -14, 26, 8, 4); c.fill();
    dot(c, -6, -33, 2.4, "#5a2f12");
    dot(c, 6, -33, 2.4, "#5a2f12");
    dot(c, 0, 4, 3, "#fff");
    dot(c, 0, 15, 3, "#fff");
    c.strokeStyle = "#fff";
    c.lineWidth = 3;
    for (const sx of [-1, 1]) { c.beginPath(); c.moveTo(sx * 24, -8); c.lineTo(sx * 24, 0); c.stroke(); }
  });
}

export function ornament(c: C, x: number, y: number, s: number) {
  at(c, x, y, s, () => {
    c.beginPath(); c.roundRect(-11, -50, 22, 16, 3); c.fillStyle = "#c9a24a"; c.fill();
    dot(c, 0, 6, 40, "#e0b23a");
    for (const [dx, dy, r] of [[-16, -6, 5.500], [12, -16, 4], [18, 16, 6.500], [-10, 24, 4.500]]) dot(c, dx, dy + 6, r, "#8f1420");
  });
}

export function bow(c: C, x: number, y: number, s: number) {
  at(c, x, y, s, () => {
    c.lineWidth = 3;
    c.strokeStyle = "#8f1420";
    c.fillStyle = "#c81f2d";
    for (const sx of [-1, 1]) {
      c.beginPath();
      c.moveTo(0, -18);
      c.bezierCurveTo(sx * 30, -50, sx * 56, -24, sx * 40, -8);
      c.bezierCurveTo(sx * 28, 2, sx * 10, -6, 0, -18);
      c.fill(); c.stroke();
      c.beginPath();
      c.moveTo(0, -12); c.lineTo(sx * 26, 44); c.lineTo(sx * 12, 34); c.lineTo(sx * 6, 48);
      c.closePath();
      c.fill(); c.stroke();
    }
    c.beginPath(); c.roundRect(-9, -26, 18, 18, 4); c.fillStyle = "#8f1420"; c.fill();
  });
}

export function bear(c: C, x: number, y: number, s: number, hat: boolean) {
  at(c, x, y, s, () => {
    const pink = "#f5b5c8";
    oval(c, 0, 30, 34, 22, pink);
    dot(c, -27, -28, 13, pink);
    dot(c, 27, -28, 13, pink);
    dot(c, 0, -10, 30, pink);
    oval(c, 0, 0, 13, 10, "#fff6ea");
    dot(c, -11, -14, 3.200, "#4a2c1d");
    dot(c, 11, -14, 3.200, "#4a2c1d");
    dot(c, 0, -3, 3.600, "#4a2c1d");
    if (hat) {
      c.beginPath(); c.arc(0, -30, 26, Math.PI, 0); c.closePath(); c.fillStyle = "#c8262c"; c.fill();
      c.beginPath(); c.roundRect(-32, -34, 64, 10, 5); c.fillStyle = "#fff"; c.fill();
    }
  });
}

export function holly(c: C, x: number, y: number, s: number) {
  at(c, x, y, s, () => {
    for (const sx of [-1, 1]) {
      c.beginPath();
      c.moveTo(0, 0);
      c.bezierCurveTo(sx * 8, -34, sx * 36, -30, sx * 48, -18);
      c.bezierCurveTo(sx * 40, -10, sx * 42, 0, sx * 30, 2);
      c.bezierCurveTo(sx * 22, -6, sx * 12, 2, 0, 0);
      c.fillStyle = "#2f7d4f";
      c.fill();
    }
    dot(c, -9, 6, 9, "#d92b34");
    dot(c, 9, 6, 9, "#d92b34");
    dot(c, 0, 20, 9, "#d92b34");
  });
}

export function goat(c: C, x: number, y: number, s: number) {
  at(c, x, y, s, () => {
    const line = "#4a2c1d";
    c.lineWidth = 9;
    c.strokeStyle = "#b98a52";
    for (const sx of [-1, 1]) { c.beginPath(); c.arc(sx * 30, -24, 15, sx > 0 ? Math.PI * 1.1 : Math.PI * 0.9, sx > 0 ? Math.PI * 0.5 : Math.PI * 0.5, sx < 0); c.stroke(); }
    c.lineWidth = 3;
    c.strokeStyle = line;
    for (const sx of [-1, 1]) { c.beginPath(); c.ellipse(sx * 40, 4, 15, 8, sx * 0.3, 0, Math.PI * 2); c.fillStyle = "#fff4e2"; c.fill(); c.stroke(); }
    c.beginPath(); c.ellipse(0, 8, 31, 38, 0, 0, Math.PI * 2); c.fillStyle = "#fff4e2"; c.fill(); c.stroke();
    c.beginPath(); c.ellipse(0, -30, 12, 7, 0, 0, Math.PI * 2); c.fill(); c.stroke();
    dot(c, -12, 6, 4, line);
    dot(c, 12, 6, 4, line);
    dot(c, -19, 22, 6, "#f7b3ad");
    dot(c, 19, 22, 6, "#f7b3ad");
    c.beginPath(); c.arc(0, 22, 6, Math.PI * 0.15, Math.PI * 0.85); c.stroke();
  });
}

export function cloud(c: C, x: number, y: number, s: number, color: string) {
  at(c, x, y, s, () => {
    c.lineWidth = 5;
    c.strokeStyle = color;
    c.beginPath(); c.moveTo(-50, 18); c.lineTo(38, 18); c.arc(38, 2, 16, Math.PI * 0.5, Math.PI * 1.2, true); c.stroke();
    c.beginPath(); c.arc(-28, 0, 18, Math.PI * 0.6, Math.PI * 2.300); c.arc(-28, 4, 7, 0, Math.PI * 0.900); c.stroke();
    c.beginPath(); c.arc(14, 0, 16, Math.PI, Math.PI * 2.350); c.stroke();
  });
}

/** Dây lá vắt ngang phía trên. */
export function garland(c: C, x0: number, x1: number, y: number, u: number) {
  const greens = ["#3f6b4d", "#2f5a40", "#234a34", "#3f6b4d", "#2f5a40"];
  const n = Math.max(8, Math.round((x1 - x0) / (95 * u)));
  for (let i = 0; i <= n; i++) {
    const x = x0 + ((x1 - x0) * i) / n;
    const wob = Math.sin(i * 2.3) * 22 * u;
    oval(c, x, y + wob, (70 + (i % 3) * 14) * u, (50 + ((i * 7) % 4) * 9) * u, greens[i % greens.length]);
  }
  for (let i = 1; i < n; i += 2) {
    const x = x0 + ((x1 - x0) * (i + 0.4)) / n;
    dot(c, x, y + 52 * u + Math.sin(i * 1.7) * 12 * u, 17 * u, "#e6c7b8");
  }
}

/** Hàng vòm nối nhau như viền gốm. */
export function scallops(c: C, x0: number, x1: number, y: number, r: number, color: string, lw: number) {
  c.save();
  c.beginPath();
  c.rect(x0, y - r - lw, x1 - x0, r + lw);
  c.clip();
  c.lineWidth = lw;
  c.strokeStyle = color;
  const step = r * 2 + lw * 1.2;
  const n = Math.ceil((x1 - x0) / step);
  for (let i = 0; i < n; i++) {
    c.beginPath();
    c.arc(x0 + r + lw / 2 + i * step, y, r, Math.PI, 0);
    c.stroke();
  }
  c.restore();
}
