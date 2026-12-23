# Dye Another Day

Design a cloth by the rules of ajrak, then watch it go through the mud and the vats.

![A cloth being printed, muddied and dyed until the pattern appears](demo.gif)

**Try it:** https://ayazai.github.io/dye-another-day/

- Pick one of six blocks and carve new versions of it, or draw your own. Each mark you draw repeats eight ways, so the block always meets itself.
- Watch twelve stages turn plain cotton into the finished cloth: lime, iron, mud, indigo, red, sun, mud and indigo again.
- Skip a stage and see what goes wrong. Leave out the mud and there is no red.
- Choose the borders, the colour of the middle, and how steady the printer's hand is.
- Save the picture, or copy a link that holds your design.

It is one HTML file. Nothing is uploaded and there is no API key.

## This is not ajrak

Ajrak is made by hand by artisan families in Sindh, Pakistan, and in Kutch (where it is spelled ajrakh) and Barmer, India. The cloth takes many days, natural or synthetic dyes, a river or a well, and blocks carved to within a few millimetres. Kutch Ajrakh is also a registered geographical indication in India.

This page follows some of the rules those artisans work by. No artisan has checked it. The motifs are drawn by code and are not copied from anyone's blocks. Please don't sell what it makes as ajrak. If you like the look of it, buy a cloth from the people who make them.

If you know the craft and something here is wrong, please open an issue.

## Is it AI?

No. The blocks are geometry, and the colours come from a small set of rules about what each stage does to the cloth.

## How it works

1. **The block** is a unit square with the full symmetry of a square. It is drawn in three inks: what stays white, what turns black and what turns red. Empty ground is filled with small stars, biggest gap first.
2. **The layout** places every press of every block. Borders must hold a whole number of blocks or the layout is refused.
3. **The printing** presses each block once per ink. Every press lands slightly off, which is why the colours don't line up perfectly.
4. **The dyeing** is worked out, not painted. For each way the blocks can overlap, `src/steps.js` tracks tannin, lime, iron, alum, mud, indigo, red and sun through the stages. Iron only goes black if there was tannin. Red only holds where there was alum. That is why skipping a stage gives a sensible wrong answer.

## Where the rules come from

| Rule here | Source |
| --- | --- |
| The stages and their order, and what each paste is made of | Bilgrami |
| A grid sets the repeat | Bilgrami, Gaatha |
| Blocks are square and match on all four sides | Wandering Silk |
| Dots between two lines, all the same size | Wikipedia |
| Naro: a plain red stripe with a triple white line, one motif in the middle, and end bands in two parts split by triple lines | Biswas |
| Three borders: three frames round the middle, with a plain line between each | Biswas; Jan and Shar describe three rows of borders on all four sides |
| Red bands at the ends | Wandering Silk |
| A blue or a red ground | Biswas |
| Riyal is built on circles. Kharek uses the diagonals and medians and is only red on blue. Jaleb has a central cross and square | Sahapedia, Biswas |
| Chakki is round. Kakar is a cloud, close to the trefoil on the Mohenjo-daro priest-king's shawl | Jan and Shar, Bilgrami |

- Noorjehan Bilgrami, [Ajrak: Cloth from the Soil of Sindh](https://core.ac.uk/download/33134596.pdf), Textile Society of America Symposium, 2000. Her book is *Sindh jo Ajrak*.
- Asra Jan and Bhai Khan Shar, [Block Printing in Sindh, Ajrak and other Contemporary Products](https://www.kwpublisher.com/uploads/journals/papers/block-printing-in-sindh-ajrak-and-other-contemporaray-products.pdf), 2019
- Noorani Biswas, [Ajrakh and Dhabla of Kutch](https://slideshare.net/NooraniBiswas/ajrakh-and-dhabla-of-kutch-rajasthan), a student field study
- [Ajrakh: An Introduction](https://www.sahapedia.org/ajrakh-introduction-0), Sahapedia
- [Textiles 360: Ajrakh](https://www.wanderingsilk.org/post/2016/07/26/textiles-360-ajrakh), Wandering Silk
- [Ajrakh Printing, Ajrakhpur](https://gaatha.org/Craft-of-India/ajrak-gujarat-history-process/), Gaatha
- [Ajrak](https://en.wikipedia.org/wiki/Ajrak), Wikipedia

### What is guessed

- The exact colours, and how each stage looks part way through.
- The shape of every motif. The sources name them and say how they are built more than they show them.
- What fills each border. The sources give three names (parai, seleimi and pari hasho) without describing the designs, so the wave, the stars and the arches here are inventions.
- The red middle changes only the middle and leaves the borders alone.
- In the second mud printing, Bilgrami says the red areas are covered. Here the mud covers the white and black too, because otherwise the second dip would turn the white blue.
- The craft has up to 21 stages. Several are folded together here to make twelve.
- Workshops differ. The page mixes terms from Sindh and Kutch, and no single workshop does it exactly like this.

## Run it, change it

Open `index.html`. To rebuild it after editing `src/`:

    node build.mjs
    node test/rules.mjs              # the stages and the layouts
    python3 -m http.server 8123 &
    node test/browser.cjs /tmp       # drives the page in Chrome, needs playwright

Tested in Chrome only, at desktop and phone sizes. It needs WebGL 2.

Fonts: Rakkas and Anek Latin, both under the SIL Open Font License (see `font/`). Code: MIT.
