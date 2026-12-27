# Tasks

The starter tasks are [open issues](https://github.com/Luuk-Ros/grunn-op-scheuvels/issues). Comment on one to claim it.

## The big one: skating from the city to the Euroborg
[Issue #7](https://github.com/Luuk-Ros/grunn-op-scheuvels/issues/7). There is already demand for it. The goal: extend the
map so you can skate from the canal ring over the water to the stadium.

What we know (25 December 2026, BGT water data via PDOK): the water east of the ring connects on the map to water about
150 metres from the Euroborg. **Not checked:** whether you fit under every bridge, and how locks and different water
levels work out.

Possible steps:
1. Find the route: which waterways, bridges and locks.
2. Fetch map data along the route and enlarge the map (see [NEW-AREA.md](NEW-AREA.md); remove the cut-off in `CUT` in
   `data/scripts/area.py` on that side).
3. Watch loading time and frame rate: the map gets a lot bigger, so it probably has to load in parts.
4. Build the stadium as a landmark, without club logos or sponsor names unless there is permission.
