(function () {
  const canvas =
    document.getElementById("telemetryCanvas") ||
    document.getElementById("starfield");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const reduceMotion = window.matchMedia(
    "(prefers-reduced-motion: reduce)",
  ).matches;
  let width = 0,
    height = 0;
  let dpr = 1;

  let nodes = [];
  const nodeCount = 42;
  let packets = [];
  const packetCount = 12;
  let shockwaves = [];

  let mouseX = -1000,
    mouseY = -1000;
  let isHovered = false;

  function resize() {
    const parent = canvas.parentElement;
    if (!parent) return;
    width = parent.clientWidth;
    height = parent.clientHeight;
    dpr = window.devicePixelRatio || 1;
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    ctx.scale(dpr, dpr);
  }

  function initNetwork() {
    nodes = [];
    for (let i = 0; i < nodeCount; i++) {
      nodes.push({
        x: Math.random() * (width || 680),
        y: Math.random() * (height || 180),
        vx: (Math.random() - 0.5) * 0.45,
        vy: (Math.random() - 0.5) * 0.4,
        baseRadius: Math.random() > 0.8 ? 2.5 : 1.5,
        pulse: Math.random() * Math.PI * 2,
        isCore: Math.random() > 0.85,
      });
    }

    // Active packets traveling along connection edges
    packets = [];
    for (let p = 0; p < packetCount; p++) {
      const fromIdx = Math.floor(Math.random() * nodeCount);
      let toIdx = (fromIdx + 1 + Math.floor(Math.random() * 5)) % nodeCount;
      packets.push({
        from: fromIdx,
        to: toIdx,
        progress: Math.random(),
        speed: 0.009 + Math.random() * 0.012,
        color: Math.random() > 0.35 ? "#10b981" : "#38bdf8",
      });
    }
  }

  function triggerPulse(x, y) {
    shockwaves.push({
      x: x,
      y: y,
      radius: 4,
      maxRadius: Math.max(width, height) * 0.65,
      alpha: 0.9,
      speed: 4.8,
    });

    // Kinetic push on nodes within blast radius
    for (let i = 0; i < nodes.length; i++) {
      const n = nodes[i];
      const dx = n.x - x;
      const dy = n.y - y;
      const dist = Math.sqrt(dx * dx + dy * dy);
      if (dist < 180 && dist > 1) {
        const force = ((180 - dist) / 180) * 4.2;
        n.vx += (dx / dist) * force;
        n.vy += (dy / dist) * force;
      }
    }
  }

  function render() {
    if (!width || !height) {
      resize();
      initNetwork();
    }

    ctx.clearRect(0, 0, width, height);

    // 1. Subtle background telemetry matrix dots
    ctx.fillStyle = "rgba(255, 255, 255, 0.03)";
    const gridSize = 24;
    for (let gx = 12; gx < width; gx += gridSize) {
      for (let gy = 12; gy < height; gy += gridSize) {
        ctx.fillRect(gx, gy, 1, 1);
      }
    }

    // 2. Animate and draw shockwave pulses
    for (let s = shockwaves.length - 1; s >= 0; s--) {
      const sw = shockwaves[s];
      sw.radius += sw.speed;
      sw.alpha *= 0.95;

      ctx.beginPath();
      ctx.arc(sw.x, sw.y, sw.radius, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(16, 185, 129, ${sw.alpha * 0.6})`;
      ctx.lineWidth = 1.5;
      ctx.stroke();

      if (sw.alpha < 0.02 || sw.radius > sw.maxRadius) {
        shockwaves.splice(s, 1);
      }
    }

    // 3. Update Node Physics & Velocity Dampening
    for (let i = 0; i < nodes.length; i++) {
      const n = nodes[i];
      n.x += n.vx;
      n.y += n.vy;

      n.vx *= 0.985;
      n.vy *= 0.985;
      if (Math.abs(n.vx) < 0.08) n.vx = (Math.random() - 0.5) * 0.4;
      if (Math.abs(n.vy) < 0.08) n.vy = (Math.random() - 0.5) * 0.4;

      if (n.x < 4) {
        n.x = 4;
        n.vx = Math.abs(n.vx);
      }
      if (n.x > width - 4) {
        n.x = width - 4;
        n.vx = -Math.abs(n.vx);
      }
      if (n.y < 4) {
        n.y = 4;
        n.vy = Math.abs(n.vy);
      }
      if (n.y > height - 4) {
        n.y = height - 4;
        n.vy = -Math.abs(n.vy);
      }

      // Cursor gravity spring
      if (isHovered) {
        const cdx = n.x - mouseX;
        const cdy = n.y - mouseY;
        const cdist = Math.sqrt(cdx * cdx + cdy * cdy);
        if (cdist < 130 && cdist > 2) {
          const pull = ((130 - cdist) / 130) * 0.04;
          n.vx -= (cdx / cdist) * pull * 4;
          n.vy -= (cdy / cdist) * pull * 4;
        }
      }

      n.pulse += 0.035;
    }

    // 4. Inter-Node Connections
    for (let i = 0; i < nodes.length; i++) {
      const n1 = nodes[i];
      for (let j = i + 1; j < nodes.length; j++) {
        const n2 = nodes[j];
        const dx = n1.x - n2.x;
        const dy = n1.y - n2.y;
        const dist = Math.sqrt(dx * dx + dy * dy);

        if (dist < 95) {
          const alpha = (1 - dist / 95) * 0.32;
          ctx.strokeStyle = `rgba(16, 185, 129, ${alpha})`;
          ctx.lineWidth = 0.8;
          ctx.beginPath();
          ctx.moveTo(n1.x, n1.y);
          ctx.lineTo(n2.x, n2.y);
          ctx.stroke();
        }
      }

      // Dynamic Laser Tracing to Mouse
      if (isHovered) {
        const mdx = n1.x - mouseX;
        const mdy = n1.y - mouseY;
        const mdist = Math.sqrt(mdx * mdx + mdy * mdy);
        if (mdist < 125) {
          const malpha = (1 - mdist / 125) * 0.55;
          ctx.strokeStyle = `rgba(56, 189, 248, ${malpha})`;
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(n1.x, n1.y);
          ctx.lineTo(mouseX, mouseY);
          ctx.stroke();
        }
      }
    }

    // 5. Active Traveling Data Packets
    for (let p = 0; p < packets.length; p++) {
      const pkt = packets[p];
      const nFrom = nodes[pkt.from];
      const nTo = nodes[pkt.to];

      if (nFrom && nTo) {
        const dx = nTo.x - nFrom.x;
        const dy = nTo.y - nFrom.y;
        const dist = Math.sqrt(dx * dx + dy * dy);

        if (dist < 110) {
          pkt.progress += pkt.speed;

          const px = nFrom.x + dx * pkt.progress;
          const py = nFrom.y + dy * pkt.progress;

          ctx.fillStyle = pkt.color;
          ctx.shadowColor = pkt.color;
          ctx.shadowBlur = 6;
          ctx.beginPath();
          ctx.arc(px, py, 1.8, 0, Math.PI * 2);
          ctx.fill();
          ctx.shadowBlur = 0;
        } else {
          pkt.progress = 1;
        }

        if (pkt.progress >= 1) {
          pkt.progress = 0;
          pkt.from = pkt.to;
          let nearest = (pkt.from + 1) % nodeCount;
          let minDist = 999;
          for (let k = 0; k < nodeCount; k++) {
            if (k === pkt.from) continue;
            const d = Math.hypot(
              nodes[k].x - nodes[pkt.from].x,
              nodes[k].y - nodes[pkt.from].y,
            );
            if (d < 110 && d < minDist) {
              minDist = d;
              nearest = k;
            }
          }
          pkt.to = nearest;
        }
      }
    }

    // 6. Draw Nodes
    for (let i = 0; i < nodes.length; i++) {
      const n = nodes[i];
      const glow = Math.sin(n.pulse) * 0.35 + 0.65;

      if (n.isCore) {
        ctx.beginPath();
        ctx.arc(n.x, n.y, n.baseRadius * 2.2, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(16, 185, 129, ${0.18 * glow})`;
        ctx.lineWidth = 1;
        ctx.stroke();
      }

      ctx.fillStyle = n.isCore
        ? `rgba(52, 211, 153, ${glow})`
        : `rgba(200, 220, 215, ${0.6 * glow})`;
      ctx.beginPath();
      ctx.arc(n.x, n.y, n.baseRadius, 0, Math.PI * 2);
      ctx.fill();
    }

    // 7. Cursor Targeting Reticle
    if (isHovered && mouseX > 0 && mouseY > 0) {
      ctx.strokeStyle = "rgba(56, 189, 248, 0.4)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(mouseX, mouseY, 8, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = "rgba(56, 189, 248, 0.85)";
      ctx.fillRect(mouseX - 1, mouseY - 1, 2, 2);
    }

    if (!reduceMotion) requestAnimationFrame(render);
  }

  window.addEventListener("resize", () => {
    resize();
    initNetwork();
  });

  const banner = canvas.parentElement;
  banner.addEventListener("mousemove", (e) => {
    const rect = canvas.getBoundingClientRect();
    mouseX = e.clientX - rect.left;
    mouseY = e.clientY - rect.top;
    isHovered = true;
  });

  banner.addEventListener("mouseleave", () => {
    isHovered = false;
    mouseX = -1000;
    mouseY = -1000;
  });

  banner.addEventListener("click", (e) => {
    const rect = canvas.getBoundingClientRect();
    triggerPulse(e.clientX - rect.left, e.clientY - rect.top);
    if (reduceMotion) render();
  });

  banner.addEventListener(
    "touchmove",
    (e) => {
      if (e.touches.length > 0) {
        const rect = canvas.getBoundingClientRect();
        mouseX = e.touches[0].clientX - rect.left;
        mouseY = e.touches[0].clientY - rect.top;
        isHovered = true;
      }
    },
    { passive: true },
  );

  banner.addEventListener("touchend", () => {
    isHovered = false;
    mouseX = -1000;
    mouseY = -1000;
  });

  resize();
  initNetwork();
  render();
})();

// Copy to clipboard utility with toast feedback
function copyToClipboard(text) {
  if (navigator.clipboard && window.isSecureContext) {
    navigator.clipboard
      .writeText(text)
      .then(() => {
        showToast("copied " + text);
      })
      .catch(() => {
        fallbackCopy(text);
      });
  } else {
    fallbackCopy(text);
  }
}

function fallbackCopy(text) {
  const temp = document.createElement("textarea");
  temp.value = text;
  temp.style.position = "fixed";
  temp.style.left = "-9999px";
  document.body.appendChild(temp);
  temp.select();
  try {
    if (!document.execCommand("copy")) throw new Error("Copy failed");
    showToast("copied " + text);
  } catch (err) {
    showToast("failed to copy");
  }
  document.body.removeChild(temp);
}

let toastTimer = null;
function showToast(msg) {
  const toast = document.getElementById("toast");
  const toastMsg = document.getElementById("toastMsg");
  if (!toast || !toastMsg) return;
  toastMsg.innerText = msg;
  toast.classList.remove("opacity-0", "pointer-events-none");
  toast.classList.add("opacity-100");
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toast.classList.remove("opacity-100");
    toast.classList.add("opacity-0", "pointer-events-none");
  }, 2000);
}
