# Satyapriya Krishna · Research portfolio

[**satyapriyakrishna.com**](https://satyapriyakrishna.com/) · [Publications](data/publications.json) · [CV](Satya_CV.pdf)

A static portfolio hosted on GitHub Pages. An explorer walks across a changing loss landscape as quotations rotate above the research highlights. The site includes a full publication list, biography, news and links to the original papers.

## Preview locally

Run this from the repository root with Python 3, then open [the local site](http://127.0.0.1:8765/). The repository includes [Three.js and its license](js/vendor/THREE-LICENSE.txt).

```sh
python3 -m http.server 8765 --bind 127.0.0.1
```

## Update the site

| To change | Edit |
| --- | --- |
| Introduction, biography, news or contact information | [index.html](index.html) outside the generated blocks |
| Selected work and publication details | [publications.json](data/publications.json) |
| Quotes, sources and highlighted phrases | [quotes.json](data/quotes.json) |
| Layout, colors and type | [portfolio.css](css/portfolio.css) |
| The explorer and terrain | [Scene](js/explorer-world.js) · [Landscape functions](js/loss-landscapes.js) |

After changing the data or assets, run `python3 scripts/build.py`. The [build script](scripts/build.py) refreshes the publication and quotation sections in the tracked `index.html`, updates asset versions and recreates `dist/`. Keep manual changes in the source files. GitHub Pages serves the root site directly.

## Motion and navigation

Fifty attributed quotations rotate every seven seconds, with highlighted phrases and linked sources. Selected work rotates in groups of four, starting with TurnBench. The full publication list stays available below. Hover, keyboard focus, reduced-motion preferences, and hidden tabs suspend the relevant motion. Clicking the scene or activating it with the keyboard pauses or resumes the explorer and quotes.

Each page load selects one of twelve original mathematical landscapes from a shuffled deck stored in the visitor’s browser. All twelve appear before a repeat, and consecutive rounds avoid repeating the same surface. A small shared entry ridge preserves the explorer’s immediate entrance. Later waypoints favor nearby visible valleys, and foot contacts, stride distances, and arm motion follow the selected terrain. When browser storage is unavailable, selection still works with a fresh random choice.

## Content sources

The publication selection was checked against [Google Scholar](https://scholar.google.com/citations?user=Q5bfPlkAAAAJ&hl=en), then verified against the linked publisher, proceedings, or preprint pages on September 6, 2026. The publication list is maintained by hand. Preprints are labeled explicitly. Venue years refer to the published version when available.

The February 2026 Sesame joining date and current voice-model work were supplied by Satya. Biography, historical news, service, and profile links come from the previous website. The updated news also includes the public [TurnBench project](https://turnbench.sesame.com/) and D-REX paper.

The private design preview uses the same source and static output, with its configuration in `.openai/hosting.json`.

## Cyber Threat Tracker

The [tracker](https://satyapriyakrishna.com/cyber-threat-tracker/) is featured in the homepage header and at the top of Working projects. It uses the portfolio stylesheet and font families. The graph and the month selector are computed from the dated evidence. Run the local server from the site root so these shared files resolve.

- Edit [tracker.json](cyber-threat-tracker/tracker.json) for threat vectors and outcomes. Preserve existing IDs for shared links. Give each factual observation a source. Check the narrow claim in the cited section before changing either the activity label or the safeguard label. Keep proposals distinct from measured effects.
- Keep each history in publication order. Record the source key, date and basis, and link the specific version when needed. The earliest dated observation also establishes the identification date in this collection. Leave other unsupported stages blank. The safeguard date is independent. Only add a safeguard result if the cited source directly measures or documents it.
- Check the [priority rules](cyber-threat-tracker/milestones.js), the glossary definitions and the key takeaway in each entry before updating the edition. The historical view excludes reports later than the month selected.
- Edit [sources.json](cyber-threat-tracker/sources.json) for source metadata, locations and publication links. The lists in each entry distinguish cited evidence from further reading. Keep the evidence date, method text, data counts and tests in sync.
- [build_frameworks.py](scripts/build_frameworks.py) uses Python 3 and PyYAML. Its SNAPSHOTS table lists public URLs, local file names and SHA-256 digests. Place those four files outside the site, then run the command below. Review changed identifiers, mappings, counts and [license notices](cyber-threat-tracker/assets/NOTICES.txt) before publishing a new edition.
- The tracker runs entirely in the browser. An update requires a new commit. The public data files contain references and original summaries. The full publications remain with their publishers.

~~~sh
python3 scripts/build_frameworks.py --snapshots /path/to/snapshots --out cyber-threat-tracker/frameworks.json
node --test tests/*.test.mjs
python3 scripts/build.py
~~~
