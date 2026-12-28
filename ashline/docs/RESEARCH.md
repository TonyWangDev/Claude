# Research notes

What was looked up about Modern Warfare III (2023), and how it informed ASHLINE. These notes come from **web search summaries**: this environment's network policy blocked opening the pages themselves, so treat the figures as leads to verify. Values not listed here are my own tuning.

| Topic | Finding | Used as |
|---|---|---|
| Health | 150 core health | `MAX_HP = 150` |
| Time to kill | Roughly 230–300 ms for SMGs, 284–440 ms for assault rifles | Damage and fire-rate ranges |
| Aim time | Examples of 230–265 ms | Per-weapon `ads` |
| Sprint to fire | Examples of 189–252 ms | Per-weapon `stf` |
| Bullet velocity | Examples of 720–760 m/s | Per-weapon `vel`, simulated travel |
| Movement | About 4.4–5.9 m/s; 1.9–2.9 m/s while aiming | Mover speeds |
| Slide cancel | Returned, but does not refresh tac-sprint | Same rule |
| Tac-sprint | Recharges while sprinting | Same rule |
| Reload | Can be cancelled part-way | Magazine only counts once seated |
| Tac-stance | Canted aim: more spread, more mobility | Tac-stance on `B` |
| Minimap | Unsuppressed fire shows as red dots | Same rule |
| Streaks | Recon around 4 kills up to gunships around 12–13; sources disagree | 4, 5, 6, 8, 12 |

## How that kind of game is made
- The IW engine was substantially rebuilt for the 2019 entry, with work from Infinity Ward's Poland studio.
- Activision's published talk on *Infinite Warfare* describes Forward+ lighting, volumetrics and reflections.
- Jorge Jimenez's SIGGRAPH 2014 talk describes the 13-tap downsample and tent upsample bloom, the method reimplemented in `src/gfx/post.js`.

## Sources
- https://www.callofduty.com/patchnotes (launch, Season 2 and Season 3 notes)
- https://www.dexerto.com (slide cancel, beta patch, streak and TTK articles)
- https://www.charlieintel.com (launch notes)
- https://www.gamespot.com (mode list)
- https://en.wikipedia.org/wiki/Call_of_Duty:_Modern_Warfare_III_(2023_video_game)
- https://en.wikipedia.org/wiki/IW_(game_engine)
- https://www.iryoku.com/next-generation-post-processing-in-call-of-duty-advanced-warfare
- https://advances.realtimerendering.com/s2014/
- https://research.activision.com
