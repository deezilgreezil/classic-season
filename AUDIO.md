# Classic Season stadium audio

The 6 band recordings were cut into 25 event clips. A band engine in `index.html` plays them during games. The music is original and was made for this game. The house bands are fictional, not official school fight songs.

## Files
- `audio/originals/`: the 6 recordings, untouched. Kept locally only, not uploaded.
- `audio/band/`: 25 clips, about 10.7 MB. They were cut on MP3 frame boundaries, so there's no re-encode and no quality loss.
- `audio/manifest.json`: the list the game reads at runtime. Each entry has the ID, source file, path, category, duration, start offset, BPM, loop points, priority, volume, archetypes and assigned schools.

## Adding new recordings
1. Cut the clip and put the MP3 in `audio/band/`.
2. Add an entry to `audio/manifest.json` with the same fields as the others. Use a known category: menu, pregame, kickoff, firstdown, defense_third_down, sack, interception, fumble, fieldgoal, extrapoint, touchdown, timeout, halftime, fourth_quarter, victory or drumline.
3. To give a band style first pick of the new clip, add its ID to that archetype's `categories` list.

No gameplay code changes are needed.

## Events that trigger band clips
| Game moment | Category | Band |
|---|---|---|
| Title / menus | menu (looping theme, separate channel) | - |
| Game intro | pregame | home |
| Kickoff | kickoff | kicking team |
| First down (about 60%, at most once every 7s) | firstdown | offense |
| 3rd down before the snap | defense_third_down (loop until the snap) | defense |
| Sack / forced fumble | sack / fumble | defense |
| Interception | interception | intercepting team |
| Touchdown | touchdown | scoring team |
| Field goal / extra point good | fieldgoal / extrapoint | kicking team |
| Start of the 4th quarter | fourth_quarter | leading team |
| Between plays | drumline (home and away take turns) | alternating |
| End of the 1st and 3rd quarters | timeout | alternating |
| Halftime | halftime | home |
| Final whistle | victory | winner |

## How the engine behaves
- **Snap:** every band clip fades out at the snap.
- **Priority:** stingers rank from first down (3) up to victory (8). A lower-priority stinger can't cut off a higher one. Any stinger interrupts a background loop.
- **One band at a time:** only one band clip plays at once, so tracks never overlap by accident.
- **Stereo:** the home band plays from the left and the away band from the right.
- **Energy:** rises in the 4th quarter, in close games (8 points or less), in tournaments, in conference games and in rivalry classics.
- **Stadium presets:** Standard, Homecoming, Neutral-site Classic and Small stadium. Auto picks the Classic crowd for rivalry games.
- **Ducking:** the announcer pushes the band, menu music and crowd down while they speak.
- **Loading:** clips load only when needed, and the current matchup's key clips preload at kickoff. At most 14 decoded clips stay in memory. Audio stops when the tab is hidden.

## Band styles (fictional)
Each school gets one of 4 styles. Each style sets an intensity, brass and drum emphasis (applied as EQ), first-choice clips per event, and fight song 1 and 2:
- **Brass Thunder:** a wall of horns
- **Drumline Kings:** percussion first
- **Showtime Strut:** a dance-break show band
- **Old School Stand:** classic stand tunes

Every school also has a band intensity based on its team rating.

## Volume settings
In the game, open AUDIO on the main menu. It has sliders and mutes for master, menu music, marching bands, crowd, announcer, game sounds and referee whistle, plus a stadium preset. The settings are saved in the browser.

## Dev panel
Add `?audiodev=1` to the game URL. You can preview every clip, test loop points, fire any event for the home or away band, pick the two schools, run the overlap test (touchdown then sack), test ducking, fade at the snap, adjust volumes and switch stadiums. Normal players never see it.

## Missing (worth more Suno tracks)
- **Alma mater:** a slow, reverent piece. Nothing slow in the current set.
- **Drumline only:** a drums-only cadence with no horns. The current recordings are full band throughout.
- **Short stingers:** a second sack hit and a second interception hit, plus more first-down hits.
- **Fight songs:** more distinct ones, so each band style gets its own instead of sharing a few.
