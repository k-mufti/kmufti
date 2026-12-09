# Element 1 · The opening

Goal: the first 15 seconds in the room. Darkness → a fish glides into the sunbeam → the world freezes → a circle and a prompt say "throw." Nothing else: no trident, money or shop yet. Done when Kareem has tuned it in the room and loves it.

## The beats

| # | Beat | What you see | Starting length |
|---|------|--------------|-----------------|
| 0 | Title card | The same "Dive in" card as today (wording updated later) | until click |
| 1 | The dark | The buried room, almost black. The only things you can make out are one sunbeam from the roof, its caustic patch on the floor, and the specks drifting through it. No HUD. | ~3.5 s |
| 2 | The fish | One fish slides in from the dark at the edge of the beam, on a slow S-curve. As it enters the light, it catches it (a bright back, a glint along its side, a shadow on the sand) and turns toward the centre of the beam. | ~4 s |
| 3 | The freeze | As the fish reaches the middle of the beam, time eases to a stop over about half a second: specks, caustics and the fish's tail all halt mid-motion. The edges of the screen darken a little more and the sound drops to a low muffled hum. | ~0.6 s |
| 4 | The circle | A thin ring draws itself around the fish (one clean stroke), then breathes slowly. A small line of text appears under it: **THROW YOUR TRIDENT**, with **click the fish** smaller below. | waits for you |
| 5 | (placeholder) | For this step only: clicking the fish unfreezes the world and the fish darts off. The real throw is element 2. | — |

The beam I'd use is the one from the hole near the middle of the roof. It lands in front of the great door, the most central spot on screen.

## The fish (first pass)

- Built in code: a slim, rounded body with a forked tail, dorsal and side fins. Silvery-blue on top, pale belly, so it reads in a sunbeam. Think sea bream or a small mackerel.
- Swims properly: the body sways in a wave from head to tail (not a stiff cardboard cutout), and it banks a little on turns.
- Dark in the dark, lit in the beam: outside the beam it's a near-black silhouette. Inside it, it gets the sun from above and a soft caustic shimmer across its back.
- If the code-built fish isn't good enough after tuning, swapping in a real 3D fish model becomes its own small step.

## Sliders (new "Opening" folder in the tweak panel)

- **The dark:** how long it lasts, and how black the room is during it
- **The beam:** brightness and width during the opening
- **The fish:**
  - size, colour (back and belly), shine
  - speed, how wavy its path is, tail-wave speed
  - where it enters from (left or right)
- **The freeze:** how quickly time stops, and how much the edges darken
- **The ring:** size, thickness, colour, breathing speed, how fast it draws
- **The prompt:** text size and how far below the fish it sits
- Buttons: **Replay opening**, **📋 Copy values**

## What changes in the existing game

- The opening plays after "Dive in", instead of the room straight away.
- Scrubbing and the HUD (% restored, brush meter) stay hidden during the opening. When it ends, the game goes back to today's scrubbing so nothing breaks. Scrubbing gets replaced later by the tools.
- Nothing is baked; all of this runs live in the game.

## Questions before I build

1. **The start of "the dark":** today, after "Dive in", the glowing blueprint lines draw the room and a wave reveals it. Keep that blueprint reveal before the dark, or cut straight to the black room?
2. **Sound:** do you want the freeze to have a sound hit (a deep muffled "thoom"), or stay silent?
3. **Fish look:** silvery Mediterranean (sea bream/mackerel), or something more Atlantean (a hint of teal-gold sheen)?
