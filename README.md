# Nig-Fluff

A furry owl-hamster talking toy in your browser. It babbles in its own made-up language and slowly learns real English words as you play with it. Vite + TypeScript + Three.js. The toy model is built in headless Blender.

![Nig-Fluff](docs/screenshot.png)

This is an **original** toy. It is not affiliated with Hasbro, Tiger Electronics or any toy maker, and uses none of their names, logos, vocabulary, sounds, code or firmware. See [RESEARCH.md](RESEARCH.md) for the public write-ups used for *mechanics only*.

## Play

```
npm install
npm run dev        # http://127.0.0.1:5203/
```

Or use the **Nig-Fluff** shortcut. Quick start without the menu: `?adopt=deluxe,leopard,Pip`.

| Do this | What happens |
|---|---|
| Click the tummy pad (or **Tummy**, key T) | Hug switch: happy, learns words like hello and love |
| Click the back switch or the back of the toy (**Pet back**, B) | Petting: big mood boost. Orbit round to find the switch |
| Drag across the fur (**Tickle**, K) | Giggles |
| Click the tongue or beak (**Feed**, F) | Eats. Starving makes it sick, a few feeds cure it |
| **Flip** (U) | Upside-down sensor: it complains |
| **Cover light** (L) or click the forehead sensor | Dark for 3 seconds and it yawns and falls asleep. Uncover to wake it |
| **Clap** (C), or Menu > microphone | Loud-sound sensor |
| **Dance** (D) | Original tunes, the toy dances to the beat. Press again to change tune |
| **Friend toy** + **IR chat** (I) | A second toy appears. They chirp over "IR" and teach each other words |
| Click an ear or eye | Wiggle or blink |

Secrets (find them yourself): feed too fast, a quick tickle run, three loud claps, a secret tummy/back/feed pattern, and a lullaby when flipped.

## Editions and colours

- **Classic**: steady learner.
- **Baby**: small, big eyes, squeaky, learns fast, hungrier and sleepier.
- **Deluxe**: bigger, head crest, deeper voice, slow learner, tireless dancer.
- 10 fur palettes: solid colours plus leopard spots, zebra stripes, tipped fur and starry spots. Change colour any time from the side panel.

## Memory

Everything is saved in the browser's IndexedDB (database `nig-fluff`): name, edition, colour, age, hunger, mood, energy, sleep and sickness, every word heard and learned, and secrets found. You can keep several toys, switch between them in Menu, and **Export / Import** all of them as one JSON file. While the page is closed, time still passes for up to 12 hours (hunger, tiredness, age), so a toy never dies from being left alone. Menu > Time speed: Real time, Lively (x10, default) or Fast (x60) so you can see changes in a short playtest.

## How the toy works

- **One motor, one cam** (`src/three/motor.ts`): a single cam position drives eyelids, beak, ears and lean, so those motions are coupled, like the real mechanism. Clips move the cam back and forth.
- **Talking** (`src/audio/voice.ts`): babble is synthesised with Web Audio (buzzy oscillator through vowel filters). Learned English words use the browser's built-in speech voice (switch off in Menu to get synth blips instead).
- **Learning** (`src/core/words.ts`): each play action hints at a few words. A word needs repeated hearing to be learned, then the share of English in speech rises with learned words and age.
- **Fur**: shell texturing in a small shader patch (`src/three/fur.ts`). Eyes have a glossy surface and a specular catchlight.
- **Scenes**: a kid's bedroom desk and an outdoor picnic table, both low-poly and generic.

## Develop

```
npm test           # vitest: hunger, mood, learning, eggs, IndexedDB save/load/export
npm run build
npm run model      # regenerate public/models/fluff.glb with Blender
```

## Credits

Original design and code. Mechanics research sources are listed in RESEARCH.md. No third-party models, sounds or images are bundled.
