// Reads the webcam with MediaPipe, Google's body tracking library. The video is processed inside the browser
// and never sent anywhere. Only the library and its model are downloaded.
import { createGestureReader } from './gestures.js';

const LIBRARY = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.5.0';
const MODEL = 'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task';
const BONES = [[11, 12], [11, 13], [13, 15], [12, 14], [14, 16], [11, 23], [12, 24], [23, 24], [23, 25], [25, 27], [24, 26], [26, 28]];

export function createBodyControl(canvas) {
  const video = Object.assign(document.createElement('video'), { playsInline: true, muted: true });
  const ink = canvas.getContext('2d');
  const reader = createGestureReader();
  let landmarker = null;
  let stream = null;
  let lastFrame = -1;
  let state = { ready: false, message: '', progress: 0, input: {}, label: '' };

  const draw = (points) => {
    const { width, height } = canvas;
    ink.save();
    ink.translate(width, 0);
    ink.scale(-1, 1); // Show it like a mirror.
    ink.drawImage(video, 0, 0, width, height);
    if (points) {
      ink.strokeStyle = state.ready ? '#ffc93c' : '#ffffff';
      ink.lineWidth = 4;
      ink.lineCap = 'round';
      for (const [a, b] of BONES) {
        if ((points[a].visibility ?? 1) < 0.5 || (points[b].visibility ?? 1) < 0.5) continue;
        ink.beginPath();
        ink.moveTo(points[a].x * width, points[a].y * height);
        ink.lineTo(points[b].x * width, points[b].y * height);
        ink.stroke();
      }
    }
    ink.restore();
  };

  return {
    get on() { return !!stream; },
    get state() { return state; },
    async start() {
      if (stream) return;
      if (!navigator.mediaDevices?.getUserMedia) throw new Error('This browser can\'t use a camera here. Open the game over https or on localhost.');
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { width: 640, height: 480, frameRate: { ideal: 60 }, facingMode: 'user' }, audio: false });
      } catch (error) {
        throw new Error(error.name === 'NotAllowedError' ? 'Camera access was blocked. Allow it from the address bar and try again.'
          : error.name === 'NotFoundError' ? 'No camera was found on this device.' : 'The camera couldn\'t start. Close other apps that use it and try again.');
      }
      try {
        video.srcObject = stream;
        await video.play();
        if (!landmarker) {
          const { PoseLandmarker, FilesetResolver } = await import(`${LIBRARY}/vision_bundle.mjs`);
          const files = await FilesetResolver.forVisionTasks(`${LIBRARY}/wasm`);
          landmarker = await PoseLandmarker.createFromOptions(files, {
            baseOptions: { modelAssetPath: MODEL, delegate: 'GPU' }, runningMode: 'VIDEO', numPoses: 1,
          });
        }
      } catch (error) {
        console.error(error);
        this.stop();
        throw new Error('Body tracking couldn\'t load. Check your internet connection and try again.');
      }
      reader.recalibrate();
    },
    stop() {
      stream?.getTracks().forEach((track) => track.stop());
      stream = null;
      video.srcObject = null;
      state = { ready: false, message: '', progress: 0, input: {}, label: '' };
    },
    recalibrate() { reader.recalibrate(); },
    /** Call once per frame. Only does work when the camera has a new picture. */
    update(now) {
      if (!stream || !landmarker || video.currentTime === lastFrame) return state;
      lastFrame = video.currentTime;
      const result = landmarker.detectForVideo(video, now);
      const points = result.landmarks?.[0];
      state = reader.update(points, result.worldLandmarks?.[0], now);
      draw(points);
      return state;
    },
  };
}
