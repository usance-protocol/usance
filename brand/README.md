# Usance brand kit

Decided in [ADR-2026-12-23-brand-and-design-system](../docs/adr/ADR-2026-12-23-brand-and-design-system.md). How the interface uses it: [`docs/design-system.md`](../docs/design-system.md).

## The mark

A square with one cut from the left edge that stops short, and a Cobalt square where it stops: **a term with a fixed end**. In trade finance, usance is the time allowed to pay a bill. The square is the agreement, the cut opening at the edge is the loan starting, and the Cobalt square is maturity, known before the term begins.

Geometry on a 48 unit grid: the square 48 by 48; the cut from x 0 to 33 at y 15 to 21; the Cobalt square 6 by 6 at x 33, y 15. Every edge is a multiple of 3, so the mark is sharp at 16, 24, 32 and 48 px.

## Files

| Folder      | Contents                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| ----------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `logo/`     | `usance-mark`, `usance-wordmark`, `usance-lockup` (horizontal) and `usance-lockup-stacked`, each in six colourways (below), as SVG                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| `logo/png/` | Lockup at 1200 px and mark at 1024 px, on Stone and on Graphite, transparent background                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| `favicon/`  | `favicon.svg` (switches to Stone in a dark browser), `favicon.ico` (16, 32, 48), `apple-touch-icon.png` 180, `icon-192.png`, `icon-512.png`, `icon-maskable-512.png`, `token-256.png` for wallets                                                                                                                                                                                                                                                                                                                                                                                |
| `social/`   | Banners, none with a Testnet tag: `og-default` (1200 by 630, light and dark), `x-header` (1500 by 500 at 2x, light and dark), `x-post` (1600 by 900, Mr A and Mr B, and a dark statement), `linkedin-company-cover` (1128 by 191 at 2x, light and dark), `linkedin-profile-cover` (1584 by 396 at 2x), `linkedin-post` and `linkedin-post-people` (1200 by 627), `square` (1080, light and dark), `story` (1080 by 1920), `youtube-banner` (2560 by 1440, text inside the central 1546 by 423), `github-social-preview` (1280 by 640), `profile-400` (avatar for every platform) |
| `motion/`   | The reveal in four formats as MP4 (H.264) and WebM (VP9), each with a poster frame; `source/reveal.html` is the scene                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| `youtube/`  | Upload kit for the two films: titles, descriptions with chapters and sources, thumbnails (1280 by 720) and English captions                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| `tokens/`   | `tokens.css` (Tailwind CSS v4 `@theme`) and `tokens.json`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| `fonts/`    | Mona Sans 2.000 and Martian Mono 1.000, variable, as TTF and as WOFF2 for the web (compression only, so the names stay, per the OFL FAQ), with their SIL Open Font Licences                                                                                                                                                                                                                                                                                                                                                                                                      |

Colourways: no suffix (Graphite with Cobalt, for Stone and light grounds), `-reversed` (Stone with Cobalt, for Graphite and dark grounds), `-mono` and `-mono-reversed` (one colour), `-black` and `-white` (for print and partners).

## Banners

Wide banners put the mark's block at the left edge with the cut opening from it, and the lockup on the right, because X, LinkedIn and YouTube place the profile picture over the lower left. X may crop 60 px from the top and bottom of its header; YouTube shows only the central 1546 by 423 on some screens. Banners never carry a Testnet tag.

## Rules

- **Below 24 px** use the one-colour mark; the Cobalt square would be 2 px. The favicon is always one colour.
- **Clear space** around the mark or lockup: the height of the cut times 2, that is a quarter of the mark's height, on every side.
- **Smallest size:** mark 16 px; lockup 72 px wide on screen, 18 mm in print.
- **Grounds:** Stone, Graphite, white or black. On a photograph only inside a solid Stone or Graphite field.
- **Never:** round the corners, add a shadow, outline or gradient, recolour the Cobalt square, move or lengthen the cut, rotate or stretch, set "usance" in another typeface, or capitalise it in the logo.
- In running text the name is written **Usance**.

## Wordmark

"usance" in Mona Sans 2.000 at width 112 and weight 560, tracking minus 10 units per 1000, with the font's kerning, converted to outlines. In the lockup the mark is 1.5 times the x-height, centred on the x-height, with a gap of 0.375 of the mark's height. Rebuild from those settings only if the font is updated on purpose; the SVGs are the source of truth.

## Colour

| Name     | Hex       | Share | Role                                            |
| -------- | --------- | ----- | ----------------------------------------------- |
| Stone    | `#ECEBE6` | 60 %  | Grounds                                         |
| Graphite | `#2A2D3A` | 30 %  | Ink, bands, the mark                            |
| Cobalt   | `#2F5BFF` | 10 %  | Action, the present moment, the maturity square |

Text and state colours, with their measured contrast, are in the design system.

## The reveal

6.5 seconds, silent, 60 fps: the square rises in; the Cobalt square enters through the cut's opening and travels to maturity while a 91 day counter runs under it; it stops dead; the mark moves into the lockup and the letters rise from the baseline; the line "Fixed rate. Fixed term. On Stellar." settles last.

| File                          | Size         | Use                                     |
| ----------------------------- | ------------ | --------------------------------------- |
| `usance-reveal-16x9-graphite` | 1920 by 1080 | Presentations, the demo video's opening |
| `usance-reveal-16x9-stone`    | 1920 by 1080 | Light slides, the site                  |
| `usance-reveal-1x1-graphite`  | 1080 by 1080 | X, LinkedIn                             |
| `usance-reveal-9x16-graphite` | 1080 by 1920 | Stories, Reels                          |

To render again: open `motion/source/reveal.html?theme=graphite&w=1920&h=1080&t=<seconds>` in a headless browser, call `render(t)` for every 1/120 s from 0 to 6.5, capture each frame, then encode with ffmpeg: `-vf "tmix=frames=2,fps=60,format=yuv420p"`, `libx264 -preset slow -crf 14 -tune animation -movflags +faststart` for MP4 and `libvpx-vp9 -b:v 0 -crf 24` for WebM. Opened without `t` it plays in a loop.

## The explainer film

`motion/usance-explained-1080p.mp4`: 3 minutes 35 seconds (fourth cut, 31 Dec 2026), 1920 by 1080 at 60 fps, published on YouTube with English captions (`youtube/usance-explained.en.srt`). The video file is not committed; `youtube/README.md` has the upload kit. Mr A borrows and Mr B lends, drawn full length in the mark's square grammar, with a crowd of other borrowers and lenders. Each idea has its own picture: floating rates as a raft on rough water, the fixed term as a bridge, bids as slips sealed into envelopes and dropped in the auction box, the contract as a vault with the mark for a door, the term as a road with a calendar, a liquidator at a falling price board, oracle towers, a timelock door with its guardian, and a wallet signing with ML-DSA, an AI agent lending within the limits of its account while a payment elsewhere is refused, and USDC brought from other chains through Circle's CCTP. It walks through sealed bids, the reveal (a time beacon unlocks the rates and a keeper opens them), the one clearing rate, settlement, the 91-day term, maturity, the lend vault, the safeguards and the published term rate, and ends by inviting the viewer to try the Desk on Testnet. Every figure in it is labelled as an example.

- Picture: `source/explained/film.html` with `__GLYPHS__` replaced by the wordmark outlines and `__DUR__` by each line's length in seconds; `render(t)` draws any moment, and frames are captured at 60 fps.
- Voice: the lines in `source/explained/script.json`, spoken by Kokoro 82M v1.0 (Apache 2.0, run through `kokoro-onnx` 0.7.0 with the `kokoro-v1.0.onnx` and `voices-v1.0.bin` release files) with an even blend of its `am_michael` and `am_onyx` voices at speed 0.9, then a high-pass at 70 Hz, a 3 dB lift at 120 Hz, a 2 dB lift at 3.2 kHz and light compression.
- Score: original, generated for the film (a four-chord pad in D minor at 84 bpm with a soft arpeggio), about 14 dB under the voice and ducked further while he speaks; the whole mix is normalised to minus 16 LUFS.

## The technical film

`motion/usance-technical-1080p.mp4`: 7 minutes 3 seconds (fourth cut, 31 Dec 2026), 1920 by 1080 at 60 fps, same voice and score as the explainer, published on YouTube with captions (`youtube/usance-technical.en.srt`); the video file is not committed. Nineteen chapters, each with its source on screen: the repo model, the contract suite (with the lend vault), the off-chain services (with the faucet), the auction lifecycle, the bound commitment, the commit-time locks, reveal, uniform-price clearing, pull-based settlement and SEP-41 claim tokens, interest and rounding, redemption, the oracle guard, the falling-price liquidation, the term rate, governance, post-quantum accounts and the Desk, shown in a screen recording of the live app on Testnet (positions, an order with its live preview and tracked steps, market activity, an auction's record and the Testnet guide), laid into the chapter's frame at 1272 by 720, then AI agents (the agent tools, the OpenZeppelin account and its rules, and the four refusals from the Testnet run) and USDC from other chains through CCTP (the burn, Circle's attestation, the forwarder, the Arc and Base proof, and why lending it is closed on Testnet). It stays at the level of architecture and cited standards and leaves out parameters, fees and internal data structures. Picture: `source/technical/film.html`; lines: `source/technical/script.json`.

## The X launch video

`motion/usance-x-16x9.mp4` (1920 by 1080) and `motion/usance-x-1x1.mp4` (1080 by 1080): 1 minute 17 seconds at 60 fps, with English captions (`source/x/usance-x.en.srt`). Voice: Phonon 31M (Apache 2.0, `gradium/phonon-31m-en` through `ptts` 0.10.2), its "Sterling" voice, one continuous take per scene sped up 8%, over the films' score; it says "cross-chain transfer protocol" where the screen shows CCTP. Every spoken line is also the on-screen text: it rises in when its first word is spoken, timed from faster-whisper word timestamps (`small.en`), and earlier lines dim. Ten beats on one light grid per format: the April 2026 Aave rate curve hitting its 14% ceiling (CoinDesk, 20 Apr 2026), a pool rate floating and then fixed, the promise, auction 19 told as a case (a 6.00% bid and a 4.00% offer, sealed, revealed by the keeper, cleared at 5.00%, each with its transaction), the live Desk recorded on Testnet, the agent account's refusals (#3245, #3221, #3002), CCTP from 13 chains with the Arc and Base transfers, the 7-day term rate read from the rate feed, and a dark end card. Lines, by scene: `source/x/script.json`; picture: `source/x/film.html?w=1920&h=1080` or `?w=1080&h=1080`, with the Desk clip laid into the window the page exports as `window.DESK`. The video files are not committed.

## Licences

The mark and wordmark artwork belong to the Usance project. Mona Sans and Martian Mono are under the SIL Open Font License 1.1 (`fonts/`); "Mona" is a Reserved Font Name, so a modified copy of the font must not be called Mona Sans.
