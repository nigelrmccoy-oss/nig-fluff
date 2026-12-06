# Nig-Fluff research notes

Goal: an **original** furry owl-hamster talking toy ("Fluff") in the browser. We took *mechanics* from public reverse-engineering write-ups and wrote everything in our own words. No code, text, vocabulary, voice clips, firmware, names, logos or exact face markings from any toy maker are used. The invented babble language is ours.

## How the classic late-90s talking toy works (mechanics only, paraphrased)

| Idea | What the sources describe | How Nig-Fluff uses it |
|---|---|---|
| One motor, many motions | A single reversible DC motor turns a main shaft with several cams. The cams move ears, eyelids, beak and body lean. Because it is one shaft, the eyes can't move apart from the mouth. A slotted gear and a light gate count motor turns, and a home switch on a cam finds the start position. | `src/three/motor.ts`: one cam position (0-1) drives every part through lobe curves. Clips move the cam back and forth, so eyes, ears and beak are coupled like the real mechanism. |
| Senses | Tummy switch (pressed by hugging), back switch (petting), tongue switch (feeding), upside-down and tilt sensors, a light sensor in the forehead, a microphone that only reacts to loud sound, and an infra-red LED plus receiver for toy-to-toy chat. | Each one is an interactive part or button: tummy pad, back button, tongue, flip, cover-the-light, clap or mic, IR friend toy. |
| Learning to talk | The toy starts with its own babble and gradually uses more "real" words as it is played with and as time passes. The firmware is a big table of speech and motor macros. | `src/core/words.ts` and `pet.ts`: words need repeated exposure, then the babble-to-English ratio rises with learned words and age. |
| Sleep | Light sensor stays dark for a while, then the toy shuts down. Light or being shaken wakes it. | Cover the light for a few seconds and the toy falls asleep. |
| Hunger, sickness | Needs feeding through the tongue; neglect or overfeeding leads to sickness that more feeding cures. | Hunger rises over time (also while the app is closed, capped), starving makes it sick, a few feeds cure it. |
| Hidden extras | Hidden songs, burps, name-saying and dances triggered by sensor sequences. | Our own set of easter eggs (see README). |

## Sources read (not copied)

- 1998 Furby assembly source, scanned (Internet Archive, CC0 listing): https://archive.org/details/furbysource
- Walkthrough of that source and hardware notes (SPC81A main chip, separate speech chip with IR role): https://bluesyncline.gitlab.io/furby/index.html
- Text copy of the listing on GitHub (not used): https://github.com/gnomon-/furby-source
- Hacker News discussion of the source: https://news.ycombinator.com/item?id=34304823
- IEEE Spectrum, "Coded for Cuteness" (museum acquisitions, one reversible motor, 6502-style chip): https://spectrum.ieee.org/tech-history/silicon-revolution/coded-for-cuteness-how-the-furby-conquered-hearts-and-minds
- Teardown "Guts & Stuff" (one motor with cams, list of every switch and sensor): http://www.phobe.com/furby/guts.html
- Instructables "Furby Brain Surgery" (tilt sensor, back switch, gear-encoder LED, motor control tips): https://www.instructables.com/Furby-Brain-Surgery/
- Reverse-engineered schematic (signal names: tummy, back, feed, cam home, tilt, upside-down, light, sound in, IR in/out): https://nnty.fun/downloads/books/cdn.preterhuman.net/texts/engineering/Furby,%20Reverse-Engineered.pdf
- iFixit guide on a modern (2012) unit, DC motor and light-sensor board: https://documents.cdn.ifixit.com/pdf/ifixit/guide_72357_en.pdf
- Video teardown (cam shaft, reed/home switch, light gate): https://www.youtube.com/watch?v=lEixhS4QOVs

## Open-licensed models and ideas (referenced only, none bundled)

Our toy is modelled from scratch in Blender (`scripts/make-toy.py`). Licences below were read on each Sketchfab page.

| Model | Licence | Note |
|---|---|---|
| "Owl" by po (rigged, 9 animations, 15k tris): https://sketchfab.com/3d-models/owl-d177e1fbcce940cba32e434cc5a62f1a | CC Attribution | Idle, bounce and fear animation ideas |
| "Low Poly cute Owl" by alfance: https://sketchfab.com/3d-models/low-poly-cute-owl-948faf200deb48c0ac6f8225dfe1d31f | CC Attribution | Proportions of a cute round owl |
| "Owl" by Horton (photogrammetry, 160k tris): https://sketchfab.com/3d-models/owl-f54db6b8e26f427b9ba93ca993dc234a | CC Attribution | Too heavy for web, reference for feather colours |
| "Furby-Like Owl Toy" by tikiyeer: https://sketchfab.com/3d-models/furby-like-owl-toy-679cfb43ad3141269bbbd7877a012369 | **Licence not confirmed** | Do not use |

If any CC-BY model is ever bundled later, add its author, title, URL and licence to `SOURCES` in the README.

## Fur and eye-shine techniques for a later quality pass

- **Shell texturing** (what v0.1 uses at runtime): stacked, alpha-clipped copies of the mesh pushed along normals. Cheap, works in Three.js and Eevee. Tool example in Blender: bFur on Superhive (paid, so reference only): https://superhivemarket.com/products/bfur
- **Blender Hair Curves + geometry nodes** (Interpolate Hair Curves, Frizz, Curl, Noise, vertex-group masks for density and length), then bake to cards or low-res shells for web: https://blenderartists.org/t/blender-new-hair-system-in-practice-creating-realistic-fur-for-a-british-shorthair-cat/1653822
- Video series "Create Any Fur in Blender" (parts 2 and 3, geometry nodes and transferring a colour texture to strands): https://www.youtube.com/watch?v=SuadpSPAiBY and https://www.youtube.com/watch?v=osynm1jviSI
- Hair groom tutorial using the asset-browser hair modifiers: https://www.youtube.com/watch?v=u-epCW8s0Pk
- Principled Hair BSDF with root-to-tip colour (Curves Info node) for depth; bake to an albedo map for the GLB.
- Eyes: layered glossy cornea sphere over an iris/pupil disc, a small emissive catchlight, and a second soft rim light. v0.1 already has a basic glossy eye and a catchlight sphere per eye.
