# Vi builds digital spaces

This is the code behind [itsvi.com](https://itsvi.com), my portfolio, which is also a small platform game. You walk along a pixel road, jump for skills, and meet one character for each project I've built, and every one of them is happy to tell you about their project if you stop for a chat.

The whole site runs on one idea, which is that you walk through the work, and the pebble road follows you all the way down the page as the ground in the game, the divider between levels and the line above the footer.

## What you'll find in here

Four characters live on the road, one for each project.

| Character | Project | What they'll tell you about |
|-----------|---------|-----------------------------|
| Bolt, a robot | studio & experiments | My studio site, with a static index, a blog rendered from data and a lab for prototypes |
| Serif, an owl | How & Why | A chapter of Frank Chimero set with typography, spacing and colour alone |
| Alf, who sells bikes | Alf's Cycles | Five mobile-first pages that put the opening hours and the address first |
| Riot, who carries a flag | The Web Rebellion Project | My MA major project, which has [a repository of its own](https://github.com/vcherchi/web-rebellion-theme) |

There are five skills to collect along the way and a sixth one hiding somewhere, which is more fun to find yourself.

Once the level ends, the page carries on downwards with the characters again in plain text, a timeline of my life so far with minimal emotional damage, an inventory, a small item shop and a contact form that asks you for three things. Old versions of the site are kept as save files, so the 2025 portfolio still loads from `archive/2025/`.

To play, walk with the arrow keys or A and D, jump with Space, talk with E and close a conversation with Escape. On a phone the buttons appear on screen.

## How it's built

It's plain HTML, CSS and vanilla JavaScript, with the game drawn on a Canvas 2D element. The files in this repository are the files your browser receives, so you can open any of them and read exactly what runs.

A few things you might enjoy when you open the files:

- The canvas is a visual layer. Every character, skill and date it shows is also written out as real HTML underneath, and the dialogue, the score and the end screen are HTML too, with real text, real buttons and real focus.
- `game.js` holds the entire game in one file with numbered sections, and the sprites are drawn in there as small grids of pixels.
- `style.css` is mobile first and leans on element and attribute selectors, with classes saved for the places where the structure runs out.
- Motion is opt-in. The animations live inside `prefers-reduced-motion: no-preference`, and the game has a Pause motion button for everybody else.
- The Easy read switch in the corner turns every typeface into Atkinson Hyperlegible at a larger size. It's a checkbox that works with CSS alone, and `readable.js` is only there to remember your choice.
- The type comes from Google Fonts (Press Start 2P, VT323 and Atkinson Hyperlegible), which is the one thing the pages fetch from somebody else while they load.

## The shop

The item shop sells planners and downloads through Stripe Payment Links. After a payment, Stripe sends the buyer to `shop/download.php`, which asks Stripe whether that session was paid, emails the link once and then hands over the files, and `shop/webhook.php` makes sure the email still goes out when somebody closes the tab early.

The Stripe keys, the catalogue and the paid PDFs all live in a private folder one level above the public site, so this repository holds the shop's pages and my server keeps the rest.

## Accessibility

A skip link opens every page, and the homepage adds a Skip the game link for anyone who would rather read than walk. Everything in the game works from the keyboard, the touch buttons cover phones, and the content of the game is repeated underneath as plain HTML, so everybody gets the same story whether they play it or read it.

## Run it yourself

Clone the repository and open `index.html` in a browser, or serve the folder with any static server, for example `python3 -m http.server`. The shop's download page is the one part that needs PHP and the private folder described above.

Three things stay on my side, so a fresh clone shows a few gaps where they go: the family photos, the three licensed fonts the 2025 version used (your browser picks a fallback for those), and the files the shop hands out.

The contact form and the shop buttons are wired to my own Web3Forms and Stripe accounts, so please swap in your own before you put a copy online.

## Take what you like

The code is under the MIT licence, which in plain words means you can read it, copy it, change it and ship it, as long as the licence note comes along.

Everything else stays mine, with all rights reserved. That covers the four characters, the illustrations, the photos, the writing and my story, and the shop products together with their previews. So take the game code, and draw your own characters for it.

If something in here turns out to be useful, I'd love to hear about it.

## Found something broken?

Open an issue and tell me what you were doing when it happened.

## Who made this

I'm [Viola Cherchi](https://itsvi.com), a front-end developer. You can play the portfolio at [itsvi.com](https://itsvi.com), read the code for [The Web Rebellion Project](https://github.com/vcherchi/web-rebellion-theme) in its own repository, and find my small WordPress studio at [Vitek Digital](https://vitek.digital).
