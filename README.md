# Dharmayudh

**A 3D fighting game through the Mahabharata, with an enemy that taught itself to fight, and controls that can be your own body.**

**[Play it in your browser](https://nikitabhati147.github.io/battlegame/)**

Play it with a keyboard, a touchscreen, or by punching and kicking in front of your webcam. Drag to watch the fight from any side.

## What is in it

- **Story mode:** six battles from the forest of Hidimba to the lake at dawn, told by Sanjaya. Win a blessing after each one. If you lose, you start the next try a little stronger.
- **A self-taught AI:** a small neural network that learned by fighting. Nobody wrote its moves.
- **Body control:** the webcam tracks 33 points on your body and turns them into moves.
- **Anime look:** eleven fighters with sculpted muscles, inked outlines, flowing hair and cloth, speed lines, and a close-up of the eyes before every special move.
- **All made in code:** the fighters, six arenas, the sounds and the eerie music. There are no image, model or audio files.
- **Two players, quick fights,** and a mode for watching the AI before and after training.

## Run it

You need [Node.js](https://nodejs.org) 22 or newer. There is nothing to install.

```
npm start        # then open http://localhost:5173
npm test
```

| | Player 1 | Player 2 | Body |
|---|---|---|---|
| Move | A, D | ←, → | Tilt your head, or lean |
| Jump | W | ↑ | Jump |
| Block | S | ↓ | Fists by your face |
| Punch | F | I | Punch |
| Kick | G | O | Lift a knee |
| Special | H | P | Both hands above your head |

C changes the view, M mutes, Esc pauses.

## How it works

```mermaid
flowchart LR
  K[Keyboard or touch] --> E
  B[Webcam: 33 body points] --> G[Gesture reader] --> E
  N[AI: neural network] --> E
  E[Fight engine, 60 steps a second] --> V[3D view]
  E --> N
  E -. same file .-> T[Training on all CPU cores]
  T -. learned weights .-> N
```

**One engine, two uses.** [`src/engine/fight.js`](src/engine/fight.js) holds the rules and nothing else: no graphics, no timers, no randomness. The browser draws it, and training runs it thousands of times faster than real time. What the AI learns in training therefore works in the real game.

**How the AI learns.** [`training/train.js`](training/train.js) uses an evolution strategy:

1. Make 192 copies of the brain, each changed slightly at random.
2. Let every copy fight the same opponents: simple bots, and older versions of itself.
3. Move the brain towards the changes that scored well, and repeat.

**It plays fair.** The AI sees the fight 0.2 seconds late, like a person, and picks a move ten times a second. Easier levels use the same brain with slower reactions, pauses, softer hits and more mistakes. One habit is added by hand: training found special moves not worth the risk, so the game makes the AI use one now and then.

**How body control works.** [MediaPipe](https://ai.google.dev/edge/mediapipe/solutions/vision/pose_landmarker) finds the body points. [`src/input/gestures.js`](src/input/gestures.js) turns them into moves with plain geometry. A punch, for example, is an arm that suddenly stretches out, even if it never gets fully straight. It first measures how you stand, so it works at different heights and distances. If you punch from too far away, your fighter runs in first. The video never leaves the browser.

**How the fighters are drawn.** [`src/view/sculpt.js`](src/view/sculpt.js) builds each body from simple shapes, one for each muscle (about 40 for a chest). Every shape can say how far away its surface is, so shapes that touch can be blended like clay. The result becomes one smooth mesh (a method called surface nets), and the creases between muscles are shaded darker, as if inked. Hair and saris are points joined by threads that fall, swing and bump into the body ([`cloth.js`](src/view/cloth.js)).

**How the music works.** [`music.js`](src/view/music.js) builds every instrument from waves and noise and composes as you play. It uses raga Todi, a scale that never feels settled, and a 7-beat cycle that leaves the first beat empty. It gets tenser as someone's health drops.

## What went wrong, and what it taught me

The first trained AI won over 80% of its test rounds, but only by blocking and kicking, and it let the clock run out if you stood still. It was scoring well without fighting well, which is known as reward hacking. The fix was to change the rules and the score, not the brain: holding a block tires you, repeating one attack makes it weaker, and the score now punishes waiting and rewards variety.

## Results

<!-- results -->
How often the AI wins as it trains, over 100 rounds against each opponent with random fighters:

| Generation | Random buttons | Rusher | Blocker | Kicker (never trained against) |
|---|---|---|---|---|
| 0 | 0% | 34% | 0% | 0% |
| 15 | 64% | 85% | 56% | 97% |
| 30 | 94% | 95% | 92% | 96% |
| 45 (used in the game) | 97% | 100% | 99% | 100% |
| 55 | 96% | 100% | 99% | 100% |

## Known limits

- Body control is slower than a keyboard, so you get 50 extra health and an easier enemy while using it. It needs good light and about 2 metres of space.
- Fights happen along one line. The camera is free, but the fighters can't sidestep.
- The AI was only measured against simple bots, not against people.

## About the story

The people and places come from the Mahabharata. The fights are rearranged for the game: you choose one hero for every battle, although in the epic these belong to different people. For example, Bhima fights Hidimba and Duryodhana, and Arjuna frees Varga and faces Karna. The fight with your own reflection is invented, set in the real story's hall of illusions. So is Amba's night chapter: in the epic she is reborn as Shikhandi and gets her justice, and here a part of her old vow stays behind. The dialogue is original.

## Credits

- Libraries: [Three.js](https://threejs.org) for 3D and [MediaPipe](https://github.com/google-ai-edge/mediapipe) for body tracking.
- Fonts: Yatra One and Mukta, from Google Fonts.
- The first version, a 2D game that followed a video tutorial, is kept in [`legacy/`](legacy/). Its sprites are from the "Streets of Fight" pack.
