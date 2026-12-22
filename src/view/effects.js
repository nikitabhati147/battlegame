// Sparks, slash trails, impact stars, shockwaves and energy blasts.
import * as THREE from 'three';

const MAX_SPARKS = 240;

export function createEffects(scene) {
  const mesh = new THREE.InstancedMesh(new THREE.OctahedronGeometry(0.5, 0), new THREE.MeshBasicMaterial({ toneMapped: false }), MAX_SPARKS);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.frustumCulled = false;
  scene.add(mesh);
  const sparks = Array.from({ length: MAX_SPARKS }, () => ({ life: 0, at: new THREE.Vector3(), speed: new THREE.Vector3(), size: 0 }));
  const helper = new THREE.Object3D();
  const tint = new THREE.Color();
  for (let i = 0; i < MAX_SPARKS; i++) mesh.setColorAt(i, tint);
  let next = 0;
  const ahead = new THREE.Vector3();

  // The star that flashes where a hit lands: white, with an inked outline, like a drawn "smash" frame.
  const starMap = (() => {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 256;
    const ink = canvas.getContext('2d');
    const spikes = [1, 0.62, 0.86, 0.55, 1, 0.7, 0.92, 0.5, 0.8, 0.66, 0.97];
    const star = (size, color) => {
      ink.fillStyle = color;
      ink.beginPath();
      spikes.forEach((long, i) => {
        const a = (i / spikes.length) * Math.PI * 2, b = ((i + 0.5) / spikes.length) * Math.PI * 2;
        ink.lineTo(128 + Math.cos(a) * long * size, 128 + Math.sin(a) * long * size);
        ink.lineTo(128 + Math.cos(b) * size * 0.3, 128 + Math.sin(b) * size * 0.3);
      });
      ink.fill();
    };
    star(126, '#0a0410');
    star(112, '#ffffff');
    return new THREE.CanvasTexture(canvas);
  })();

  // A ribbon that follows a fist or foot, one for each fighter.
  const LONG = 11;
  const trails = [0, 1].map(() => {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(LONG * 6), 3));
    geometry.setAttribute('color', new THREE.BufferAttribute(new Float32Array(LONG * 6), 3));
    const faces = [];
    for (let i = 0; i < LONG - 1; i++) faces.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    geometry.setIndex(faces);
    const ribbon = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, toneMapped: false }));
    ribbon.frustumCulled = false;
    ribbon.visible = false;
    scene.add(ribbon);
    return { ribbon, points: [] };
  });
  const shapes = [];

  const addShape = (geometry, color, life, animate) => {
    const shape = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ color, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, toneMapped: false }));
    scene.add(shape);
    shapes.push({ shape, life, full: life, animate });
    return shape;
  };

  const effects = {
    burst(at, color, count, power = 1) {
      for (let i = 0; i < count; i++) {
        const spark = sparks[next];
        spark.life = 0.35 + Math.random() * 0.3;
        spark.size = 0.05 + Math.random() * 0.09 * power;
        spark.at.copy(at);
        spark.speed.set(Math.random() - 0.5, Math.random() * 0.8 - 0.15, Math.random() - 0.5).normalize().multiplyScalar((2 + Math.random() * 5) * power);
        mesh.setColorAt(next, tint.set(i % 3 ? color : 0xffffff));
        next = (next + 1) % MAX_SPARKS;
      }
      mesh.instanceColor.needsUpdate = true;
    },
    star(at, size = 1) {
      const star = new THREE.Sprite(new THREE.SpriteMaterial({ map: starMap, transparent: true, depthTest: false, depthWrite: false, toneMapped: false, rotation: Math.random() * 6 }));
      star.position.copy(at);
      star.renderOrder = 5;
      scene.add(star);
      shapes.push({ shape: star, life: 0.15, full: 0.15, hard: true, animate: (part) => star.scale.setScalar(size * (1.25 - (part.life / part.full) * 0.45)) });
    },
    /** Call every frame. ends is [tip, joint above it] during an attack, otherwise null. */
    trail(who, ends, color) {
      const { ribbon, points } = trails[who];
      if (ends) points.unshift(ends[0], ends[0].clone().lerp(ends[1], 0.55));
      else points.length = Math.max(0, points.length - 4);
      points.length = Math.min(points.length, LONG * 2);
      ribbon.visible = points.length > 3;
      if (!ribbon.visible) return;
      const { position, color: tints } = ribbon.geometry.attributes;
      for (let i = 0; i < LONG; i++) {
        const from = Math.min(i * 2, points.length - 2);
        tint.set(color).multiplyScalar(Math.max(0, 1 - (i * 2) / points.length) * 0.9);
        for (let edge = 0; edge < 2; edge++) {
          position.setXYZ(i * 2 + edge, points[from + edge].x, points[from + edge].y, points[from + edge].z);
          tints.setXYZ(i * 2 + edge, tint.r * (edge ? 0.2 : 1), tint.g * (edge ? 0.2 : 1), tint.b * (edge ? 0.2 : 1));
        }
      }
      position.needsUpdate = tints.needsUpdate = true;
    },
    ring(at, color, size = 1) {
      const ring = addShape(new THREE.RingGeometry(0.75, 1, 32), color, 0.4, (part) => {
        part.shape.scale.setScalar(size * (0.3 + (1 - part.life / part.full) * 2.2));
      });
      ring.position.copy(at);
      ring.rotation.x = -Math.PI / 2;
    },
    /** The special move: a chakra of light pushed forwards. */
    blast(at, facing, color) {
      for (let i = 0; i < 3; i++) {
        const disc = addShape(new THREE.RingGeometry(0.28 + i * 0.16, 0.38 + i * 0.16, 40), color, 0.42 + i * 0.05, (part) => {
          const gone = 1 - part.life / part.full;
          disc.position.x = at.x + facing * (0.7 + gone * 2.7);
          disc.rotation.x += 0.22;
          disc.scale.setScalar(1 + gone * 0.9);
        });
        disc.rotation.order = 'YXZ';
        disc.rotation.y = Math.PI / 2;
        disc.position.copy(at);
      }
    },
    update(seconds) {
      sparks.forEach((spark, i) => {
        if (spark.life > 0) {
          spark.life -= seconds;
          spark.speed.y -= 9 * seconds;
          spark.at.addScaledVector(spark.speed, seconds);
          if (spark.at.y < 0.03) { spark.at.y = 0.03; spark.speed.y *= -0.4; }
        }
        helper.position.copy(spark.at);
        const wide = spark.life > 0 ? spark.size * 0.45 * Math.min(1, spark.life * 4) : 0;
        helper.scale.set(wide, wide, wide * (1.5 + spark.speed.length() * 0.9)); // Stretched along its path, like a drawn streak.
        helper.lookAt(ahead.copy(spark.at).add(spark.speed));
        helper.updateMatrix();
        mesh.setMatrixAt(i, helper.matrix);
      });
      mesh.instanceMatrix.needsUpdate = true;
      for (let i = shapes.length - 1; i >= 0; i--) {
        const part = shapes[i];
        part.life -= seconds;
        if (part.life <= 0) {
          if (!part.hard) part.shape.geometry.dispose();
          part.shape.material.dispose();
          part.shape.removeFromParent();
          shapes.splice(i, 1);
        } else {
          if (!part.hard) part.shape.material.opacity = part.life / part.full;
          part.animate(part);
        }
      }
    },
  };
  return effects;
}
