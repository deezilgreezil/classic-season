# Classic Season: HBCU Football

11-on-11 browser football with real HBCU rosters from the SWAC, MEAC, CIAA and SIAC. Each conference has its own 8-team, double-elimination tournament.

Play: https://classicseason.deezilgreezil.com/

Built from Friday Night Lights: 254 Edition. Starters come from each school's 2025 football roster page (see ROSTERS.md). Team ratings are game ratings only. Announcer: Deezil Greezil.

## Looks

The game opens in the drawn anime look. **LOOK** on the title and pause menus, **L** on a keyboard or **View** on a controller switches to the earlier 3D look and back at any time, and the choice is remembered on that device. The look changes the picture only: plays, rules, scores and online games are the same in both, and two online players can each use their own. The version before this look is kept on the `before-anime` branch.

## Halftime show

At the half, two fictional house bands take the field: the home band in the home team's colours on the left, the visitors on the right. They trade sections for about 45 seconds: entrance, home feature, visitors' answer, drumline battle, finale.

- Press **A** (or tap JOIN THE BAND) to play along: hit A, B, X and Y on the beat. Band hype adds up to 45 HEAT for the second half.
- Press **B** (or tap SKIP SHOW) to go straight to the second-half kickoff.
- In the anime look the bands, dancers, flags and drum majors are drawn in code and dance on the beat, with cameras down on the field, so nothing extra is downloaded. In the earlier look, band members and instruments are the game's own 3D models in `band3d/`, loaded during the 2nd quarter. The music is the recorded band clips in `audio/band/`, so new clips added to `audio/manifest.json` are used here too.
- Without WebGL the show falls back to a 2D version with the same rhythm game.
