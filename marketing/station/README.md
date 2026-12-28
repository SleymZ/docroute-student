# "Station" ads: films and pictures for the timetable (2026-12-23)

The site is a timetable, so the ads are a station: a split-flap board with
last days, a yellow sheet with one passport's stops, an announcer. Same
colours and fonts as the site. Captions and the posting plan are in the
owner's document "Реклама DocRoute, 30 декабря – 20 января".

| Film (`lines.json`) | Example | What it says |
| --- | --- | --- |
| `station-en`, `station-ru` | India / Kazakhstan → Slovakia, study | apply 21 Feb – 31 Mar, criminal record from 5 March, embassy by 3 June |
| `late-en`, `late-ru` | Vietnam / Kazakhstan → Czechia, family | up to 270 days: for 1 September 2027 the last day was 5 December 2026; file by 4 February for 1 November |
| `nigeria-en` | Nigeria → Czechia, study | not in the Apostille Convention, so legalisation; embassy by 3 July |
| `work-ru` | Uzbekistan → Slovakia, work | vacancy by 7 June, criminal record from 4 April, embassy by 3 July |

| Picture | Text |
| --- | --- |
| `close` | first application deadlines, with "early round" / "March round" where the faculty has later ones |
| `trap` | a criminal record from January is 139 days old in June, the limit in Slovakia is 90 |
| `wait` | longest official decision times in Slovakia and Czechia |
| `plan` | one whole timetable |

Every date is what the site shows for that passport, country and day
(`/?from=in&to=sk&for=study`). **Before posting later than January 2027 open
the same timetable and compare**: rules and deadlines change. Each film and
picture names its source and the day it was checked.

Links count clicks per film: `/go/<channel>-<language>-<nn>` with 31
station, 32 late, 33 Nigeria / work, 41 close, 42 trap, 43 wait, 44 plan.

## Render again

```bash
# fonts (not committed)
cd /tmp && for p in inter sofia-sans-condensed; do npm pack @fontsource-variable/$p; tar xzf fontsource-variable-$p-*.tgz; cp package/files/$p-{latin,latin-ext,cyrillic}-wght-normal.woff2 <repo>/marketing/station/fonts/; done
npm i --no-save playwright-core

node marketing/station/pictures.mjs                      # 24 PNG → out/
python3 marketing/station/voice.py <models> late-en      # only when a line changed
node marketing/station/render.mjs late-en 3,s1,end       # stills, look first
node marketing/station/render.mjs late-en                # about a minute
python3 marketing/station/sound.py late-en
cd marketing/station/out && ffmpeg -i late-en.silent.mp4 -i late-en.wav -map 0:v -map 1:a -c:v copy \
  -af loudnorm=I=-14:TP=-1.5:LRA=11 -ar 48000 -c:a aac -b:a 192k -movflags +faststart docroute-ad-late-en.mp4
```

A new passport is a new entry in `lines.json` (what is said) and in
`variants` in `films.mjs` (what is shown). `sound.py` needs the voice files
in `out/`, so run `voice.py` first in a fresh checkout. All sounds are
computed in `sound.py`; nothing is licensed.

Voices: Kokoro `bf_emma` (English), Piper `ru_RU-dmitri-medium` (Russian).
