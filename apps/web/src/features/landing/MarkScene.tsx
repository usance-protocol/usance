"use client";

import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import * as THREE from "three";

gsap.registerPlugin(ScrollTrigger);

const VERTEX = `
attribute vec3 aTarget;
attribute vec3 aStart;
attribute float aSeed;
attribute float aKind;
uniform float uTime;
uniform float uProgress;
uniform float uScatter;
uniform vec2 uPointer;
uniform vec2 uLight;
uniform float uSize;
uniform float uPixelRatio;
uniform float uPulse;
uniform float uPulseOn;
uniform float uGlow;
uniform float uGhost;
uniform float uGather;
uniform float uBidsOn;
uniform vec3 uCut;
varying float vKind;
varying float vAlpha;
varying float vTint;

void main() {
  vKind = aKind;
  bool trail = aKind > 3.5 && aKind < 4.5;
  bool bid = aKind > 5.5;
  vTint = 0.0;
  float settle = clamp((uProgress - aSeed * 0.5) / 0.5, 0.0, 1.0);
  settle = 1.0 - pow(1.0 - settle, 3.0);
  if (aKind > 1.5 && aKind < 2.5) settle = 0.0;

  vec3 drift = vec3(
    sin(uTime * 0.35 + aSeed * 61.0),
    cos(uTime * 0.29 + aSeed * 47.0),
    sin(uTime * 0.23 + aSeed * 29.0)
  );
  vec3 pos = mix(aStart + drift * 0.45, aTarget + drift * 0.004, settle);

  vec2 away = pos.xy - uPointer;
  float near = max(0.0, 0.9 - length(away));
  pos.xy += normalize(away + 0.0001) * near * near * 0.6 * settle;

  float gather = 0.0;
  if (trail) {
    pos = vec3(mix(uCut.x, uCut.y, uPulse) - aSeed * 0.5 * uPulse, uCut.z, 0.03);
  }
  if (bid) {
    gather = clamp((uGather - aSeed * 0.35) / 0.65, 0.0, 1.0);
    gather = gather * gather * (3.0 - 2.0 * gather);
    vec3 entry = vec3(uCut.x, uCut.z, 0.05);
    vec3 from = aStart + drift * 0.08;
    vec3 bend = vec3(0.0, (from.y - entry.y) * 0.35, 0.0);
    pos = mix(from, entry, gather) + bend * gather * (1.0 - gather) * 2.0;
    vTint = smoothstep(0.7, 1.0, gather);
  }

  pos += normalize(aStart + 0.001) * uScatter * (1.5 + aSeed * 3.0);
  pos.y += uScatter * aSeed * 1.5;

  float lit = smoothstep(1.4, 0.0, length(pos.xy - uLight)) * settle;

  vec4 view = modelViewMatrix * vec4(pos, 1.0);
  gl_Position = projectionMatrix * view;
  float size = trail ? 1.7 - aSeed * 1.0 : (bid ? 0.85 - gather * 0.25 : (aKind > 2.5 ? 0.8 : (aKind > 1.5 ? 0.4 : (aKind > 0.5 ? 1.15 + uGlow * 0.3 : 1.0))));
  if (aKind < 1.5) size *= 1.0 + lit * 0.3;
  vAlpha = trail ? uPulseOn * (1.0 - aSeed) * uProgress : (bid ? uBidsOn * (0.25 + 0.6 * gather) * (1.0 - smoothstep(0.9, 1.0, gather)) * uProgress : (aKind > 2.5 ? 0.28 : (aKind > 1.5 ? 0.22 : mix(0.45, 0.95, settle))));
  if (aKind > 0.5 && aKind < 1.5) vAlpha = min(1.0, vAlpha + uGlow * 0.4);
  if (aKind < 1.5) vAlpha = min(1.0, vAlpha + lit * 0.35);
  if (uGhost < 0.99) {
    if (aKind > 1.5) vAlpha = 0.0;
    vAlpha *= uGhost;
  }
  gl_PointSize = uSize * size * uPixelRatio * (12.0 / -view.z);
}
`;

const FRAGMENT = `
uniform vec3 uInk;
uniform vec3 uAccent;
varying float vKind;
varying float vAlpha;
varying float vTint;

void main() {
  vec3 color = (vKind > 0.5 && vKind < 1.5) || (vKind > 3.5 && vKind < 4.5) ? uAccent : mix(uInk, uAccent, vTint);
  gl_FragColor = vec4(color, vAlpha);
}
`;

function buildField(dust: number) {
  const targets: number[] = [];
  const kinds: number[] = [];
  const size = 4.4;
  const cell = size / 48;
  [0, -0.32].forEach((depth, layer) => {
    for (let row = 0; row < 48; row += 1) {
      for (let column = 0; column < 48; column += 1) {
        const inCut = row >= 15 && row < 21 && column < 33;
        const inMaturity = row >= 15 && row < 21 && column >= 33 && column < 39;
        if (inCut) continue;
        if (
          layer === 1 &&
          !(
            row === 0 ||
            row === 47 ||
            column === 0 ||
            column === 47 ||
            row === 14 ||
            row === 21 ||
            column === 32
          )
        )
          continue;
        targets.push(-size / 2 + column * cell + cell / 2, size / 2 - row * cell - cell / 2, depth);
        kinds.push(inMaturity ? 1 : layer === 1 ? 3 : 0);
      }
    }
  });
  const trail = 14;
  const bids = 64;
  const total = kinds.length + dust + trail + bids;
  const target = new Float32Array(total * 3);
  const start = new Float32Array(total * 3);
  const seed = new Float32Array(total);
  const kind = new Float32Array(total);
  for (let index = 0; index < total; index += 1) {
    const isBid = index >= kinds.length + dust + trail;
    const isTrail = !isBid && index >= kinds.length + dust;
    const isDust = !isTrail && index >= kinds.length;
    if (!isDust) {
      target[index * 3] = targets[index * 3] ?? 0;
      target[index * 3 + 1] = targets[index * 3 + 1] ?? 0;
      target[index * 3 + 2] = targets[index * 3 + 2] ?? 0;
    }
    const radius = 3 + Math.random() * (isDust ? 9 : 6);
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.acos(2 * Math.random() - 1);
    start[index * 3] = radius * Math.sin(phi) * Math.cos(theta) * 1.6;
    start[index * 3 + 1] = radius * Math.sin(phi) * Math.sin(theta) * 0.8;
    start[index * 3 + 2] = radius * Math.cos(phi) - 2;
    if (isBid) {
      const spread = Math.random() - 0.5;
      start[index * 3] = -2.55 - Math.random() * 0.6 - Math.abs(spread) * 0.9;
      start[index * 3 + 1] = 2.2 - 18 * (4.4 / 48) + spread * 3.6;
      start[index * 3 + 2] = (Math.random() - 0.5) * 0.4;
    }
    seed[index] = isTrail ? (index - kinds.length - dust) / trail : Math.random();
    kind[index] = isBid ? 6 : isTrail ? 4 : isDust ? 2 : (kinds[index] ?? 0);
  }
  return { target, start, seed, kind, total };
}

function webglAvailable() {
  try {
    const canvas = document.createElement("canvas");
    return Boolean(canvas.getContext("webgl2") ?? canvas.getContext("webgl"));
  } catch (error) {
    console.warn("webgl check failed", error);
    return false;
  }
}

const CELL = 4.4 / 48;
const CUT_Y = 2.2 - 18 * CELL;
const SQUARE = { x: -2.2 + 36 * CELL, y: CUT_Y, half: 3 * CELL };
const noSubscribe = () => () => undefined;
const serverWebgl = () => true;

export function MarkScene() {
  const host = useRef<HTMLDivElement>(null);
  const probe = useRef<HTMLSpanElement>(null);
  const label = useRef<HTMLDivElement>(null);
  const shadow = useRef<HTMLDivElement>(null);
  const webgl = useSyncExternalStore(noSubscribe, webglAvailable, serverWebgl);
  const [lost, setLost] = useState(false);

  useEffect(() => {
    const element = host.current;
    const swatch = probe.current;
    if (!element || !swatch || !webgl) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const small = window.innerWidth < 768;
    const field = buildField(small ? 300 : 700);
    const renderer = new THREE.WebGLRenderer({
      antialias: false,
      alpha: true,
      powerPreference: "high-performance",
    });
    const pixelRatio = Math.min(window.devicePixelRatio, 2);
    renderer.setPixelRatio(pixelRatio);
    element.appendChild(renderer.domElement);
    renderer.domElement.setAttribute("aria-hidden", "true");

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 100);
    camera.position.set(0, 0, 12);

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.BufferAttribute(field.target, 3));
    geometry.setAttribute("aTarget", new THREE.BufferAttribute(field.target, 3));
    geometry.setAttribute("aStart", new THREE.BufferAttribute(field.start, 3));
    geometry.setAttribute("aSeed", new THREE.BufferAttribute(field.seed, 1));
    geometry.setAttribute("aKind", new THREE.BufferAttribute(field.kind, 1));

    const ink = getComputedStyle(swatch).color;
    const uniforms = {
      uTime: { value: 0 },
      uProgress: { value: reduced ? 1 : 0 },
      uScatter: { value: 0 },
      uPointer: { value: new THREE.Vector2(99, 99) },
      uLight: { value: new THREE.Vector2(99, 99) },
      uGhost: { value: 1 },
      uSize: { value: small ? 3.6 : 4.6 },
      uPixelRatio: { value: pixelRatio },
      uInk: { value: new THREE.Color(ink) },
      uAccent: { value: new THREE.Color("#2f5bff") },
      uPulse: { value: 0 },
      uPulseOn: { value: 0 },
      uGlow: { value: 0 },
      uGather: { value: 0 },
      uBidsOn: { value: 0 },
      uCut: { value: new THREE.Vector3(-2.2, SQUARE.x - SQUARE.half - CELL, CUT_Y) },
    };
    const material = new THREE.ShaderMaterial({
      vertexShader: VERTEX,
      fragmentShader: FRAGMENT,
      uniforms,
      transparent: true,
      depthWrite: false,
    });
    const points = new THREE.Points(geometry, material);
    const group = new THREE.Group();
    group.add(points);
    scene.add(group);

    const ghostMaterials = [0.12, 0.06].map(
      (alpha) =>
        new THREE.ShaderMaterial({
          vertexShader: VERTEX,
          fragmentShader: FRAGMENT,
          uniforms: { ...uniforms, uGhost: { value: alpha } },
          transparent: true,
          depthWrite: false,
        })
    );
    const ghosts = ghostMaterials.map((ghostMaterial, index) => {
      const ghost = new THREE.Points(geometry, ghostMaterial);
      ghost.position.set(-0.22 * (index + 1), -0.04 * (index + 1), -0.9 * (index + 1));
      group.add(ghost);
      return ghost;
    });

    const place = () => {
      const width = element.clientWidth;
      const height = element.clientHeight;
      renderer.setSize(width, height, false);
      renderer.domElement.style.width = `${width}px`;
      renderer.domElement.style.height = `${height}px`;
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      const visibleHeight =
        2 * camera.position.z * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
      const fit = Math.min(visibleHeight, visibleHeight * camera.aspect) * 0.66;
      group.position.set(0, 0, 0);
      group.scale.setScalar(fit / 4.4);
    };
    place();
    const resize = new ResizeObserver(place);
    resize.observe(element);

    const recolor = () => {
      uniforms.uInk.value.set(getComputedStyle(swatch).color);
      if (reduced) renderer.render(scene, camera);
    };
    const theme = new MutationObserver(recolor);
    theme.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    const scheme = window.matchMedia("(prefers-color-scheme: dark)");
    scheme.addEventListener("change", recolor);

    const tilt = { x: 0, y: 0 };
    const target = { x: 0, y: 0 };
    const raycastPlane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
    const ndc = new THREE.Vector2();
    const ray = new THREE.Raycaster();
    const hit = new THREE.Vector3();
    const onPointer = (event: PointerEvent) => {
      if (event.pointerType === "touch") return;
      const rect = element.getBoundingClientRect();
      ndc.set(
        ((event.clientX - rect.left) / rect.width) * 2 - 1,
        -((event.clientY - rect.top) / rect.height) * 2 + 1
      );
      const tx = THREE.MathUtils.clamp(ndc.x, -1, 1);
      const ty = THREE.MathUtils.clamp(ndc.y, -1, 1);
      target.x = ty * 0.06;
      target.y = tx * 0.12;
      ray.setFromCamera(ndc, camera);
      if (ray.ray.intersectPlane(raycastPlane, hit)) {
        group.worldToLocal(hit);
        const over =
          Math.abs(hit.x - SQUARE.x) < SQUARE.half * 1.6 &&
          Math.abs(hit.y - SQUARE.y) < SQUARE.half * 1.6;
        if (over) uniforms.uPointer.value.set(99, 99);
        else uniforms.uPointer.value.set(hit.x, hit.y);
        uniforms.uLight.value.set(hit.x, hit.y);
        showLabel(over);
      }
    };
    const anchor = new THREE.Vector3();
    let labelShown = false;
    const showLabel = (on: boolean) => {
      const tag = label.current;
      if (!tag || on === labelShown) return;
      labelShown = on;
      if (on) {
        anchor.set(SQUARE.x, SQUARE.y + SQUARE.half, 0);
        group.localToWorld(anchor);
        anchor.project(camera);
        tag.style.left = `${((anchor.x + 1) / 2) * element.clientWidth}px`;
        tag.style.top = `${((1 - anchor.y) / 2) * element.clientHeight}px`;
      }
      tag.dataset.on = on ? "true" : "false";
      gsap.to(uniforms.uGlow, {
        value: on ? 1 : 0,
        duration: 0.4,
        ease: "power2.out",
        overwrite: "auto",
      });
    };
    const onLeave = () => {
      uniforms.uPointer.value.set(99, 99);
      uniforms.uLight.value.set(99, 99);
      showLabel(false);
    };
    window.addEventListener("pointermove", onPointer, { passive: true });

    const drag = { active: false, lastX: 0, spin: 0, velocity: 0 };
    const onDown = (event: PointerEvent) => {
      drag.active = true;
      drag.lastX = event.clientX;
      element.setPointerCapture(event.pointerId);
    };
    const onDrag = (event: PointerEvent) => {
      if (!drag.active) return;
      drag.velocity = (event.clientX - drag.lastX) * 0.008;
      drag.spin += drag.velocity;
      drag.lastX = event.clientX;
    };
    const onUp = () => {
      drag.active = false;
    };
    element.addEventListener("pointerdown", onDown);
    element.addEventListener("pointermove", onDrag);
    element.addEventListener("pointerup", onUp);
    element.addEventListener("pointercancel", onUp);
    element.addEventListener("pointerleave", onLeave);

    let visible = true;
    const io = new IntersectionObserver(([entry]) => {
      visible = Boolean(entry?.isIntersecting);
    });
    io.observe(element);

    const timer = new THREE.Timer();
    timer.connect(document);
    let frame = 0;
    const render = () => {
      frame = requestAnimationFrame(render);
      if (!visible || document.hidden) return;
      timer.update();
      uniforms.uTime.value = timer.getElapsed();
      tilt.x += (target.x - tilt.x) * 0.05;
      tilt.y += (target.y - tilt.y) * 0.05;
      if (!drag.active) {
        drag.velocity *= 0.93;
        drag.spin += drag.velocity;
        drag.spin *= 0.965;
      }
      const yaw = -0.22 + tilt.y + drag.spin + Math.sin(uniforms.uTime.value * 0.15) * 0.06;
      group.rotation.set(0.08 + tilt.x, yaw, 0);
      ghosts.forEach((ghost, index) => {
        ghost.position.x = -0.22 * (index + 1) - (tilt.y + drag.spin) * 1.1 * (index + 1);
        ghost.position.y = -0.04 * (index + 1) + tilt.x * 1.1 * (index + 1);
      });
      const floor = shadow.current;
      if (floor) {
        floor.style.transform = `translateX(${(-yaw - 0.22) * 60}px) scaleX(${1 - Math.min(0.35, Math.abs(yaw + 0.22) * 0.4)})`;
        floor.style.opacity = String(uniforms.uProgress.value * (1 - uniforms.uScatter.value));
      }
      renderer.render(scene, camera);
    };

    let intro: gsap.core.Tween | null = null;
    let pulse: gsap.core.Timeline | null = null;
    let trigger: ScrollTrigger | null = null;
    if (reduced) {
      group.rotation.set(0.08, -0.22, 0);
      renderer.render(scene, camera);
    } else {
      render();
      intro = gsap.to(uniforms.uProgress, {
        value: 1,
        duration: 3.2,
        ease: "power3.inOut",
        delay: 0.2,
      });
      pulse = gsap.timeline({ repeat: -1, repeatDelay: 2.2, delay: 3.6 });
      pulse.set(uniforms.uGather, { value: 0 });
      pulse.set(uniforms.uPulse, { value: 0 });
      pulse.to(uniforms.uBidsOn, { value: 1, duration: 0.8, ease: "power1.out" });
      pulse.to(uniforms.uGather, { value: 1, duration: 3.2, ease: "power2.inOut" }, 0);
      pulse.to(uniforms.uPulseOn, { value: 1, duration: 0.4, ease: "power2.out" }, 2.9);
      pulse.set(uniforms.uBidsOn, { value: 0 }, 3.3);
      pulse.to(uniforms.uPulse, { value: 1, duration: 3.4, ease: "power1.inOut" }, 3.5);
      pulse.to(uniforms.uPulseOn, { value: 0, duration: 0.4 }, 6.75);
      pulse.to(uniforms.uGlow, { value: 1, duration: 0.4, ease: "power2.out" }, 6.8);
      pulse.to(uniforms.uGlow, { value: 0, duration: 1.4, ease: "power2.inOut" }, 7.3);
      trigger = ScrollTrigger.create({
        trigger: element,
        start: "top top",
        end: "bottom top",
        scrub: true,
        onUpdate: (self) => {
          uniforms.uScatter.value = self.progress;
        },
      });
    }

    const onLost = (event: Event) => {
      event.preventDefault();
      setLost(true);
    };
    renderer.domElement.addEventListener("webglcontextlost", onLost);

    return () => {
      cancelAnimationFrame(frame);
      intro?.kill();
      ghostMaterials.forEach((ghostMaterial) => ghostMaterial.dispose());
      element.removeEventListener("pointerdown", onDown);
      element.removeEventListener("pointermove", onDrag);
      element.removeEventListener("pointerup", onUp);
      element.removeEventListener("pointercancel", onUp);
      pulse?.kill();
      trigger?.kill();
      io.disconnect();
      theme.disconnect();
      scheme.removeEventListener("change", recolor);
      timer.dispose();
      resize.disconnect();
      window.removeEventListener("pointermove", onPointer);
      element.removeEventListener("pointerleave", onLeave);
      renderer.domElement.removeEventListener("webglcontextlost", onLost);
      geometry.dispose();
      material.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, [webgl]);

  return (
    <div
      ref={host}
      className="relative aspect-square w-full cursor-grab touch-pan-y active:cursor-grabbing"
      aria-hidden="true"
    >
      <div
        ref={shadow}
        className="pointer-events-none absolute bottom-[7%] left-1/2 h-[9%] w-[58%] -translate-x-1/2 bg-[radial-gradient(closest-side,rgb(0_0_0/0.22),transparent)] opacity-0 blur-md dark:bg-[radial-gradient(closest-side,rgb(0_0_0/0.55),transparent)]"
      />
      <span ref={probe} className="hidden text-ink" />
      <div
        ref={label}
        data-on="false"
        className="pointer-events-none absolute z-10 -translate-x-1/2 -translate-y-[calc(100%+12px)] bg-ink px-3 py-2 text-[0.8125rem] whitespace-nowrap text-ground opacity-0 transition-opacity duration-300 data-[on=true]:opacity-100"
      >
        <span className="font-semibold">Day 90</span> · the loan ends here, at the rate it started
      </div>
      {!webgl || lost ? (
        <svg viewBox="0 0 48 48" className="absolute inset-[17%] text-ink">
          <path d="M0 0H48V48H0V21H33V15H0Z" fill="currentColor" />
          <rect x="33" y="15" width="6" height="6" fill="var(--color-cobalt)" />
        </svg>
      ) : null}
    </div>
  );
}
