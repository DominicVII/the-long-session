# Visual Style & Living World Update — Crown of Aurelis (onu-next, Day 541)

Reference images establish how the Next Gen edition is supposed to look. Stylized 3D characters, continuous open-world Capitol and outdoor areas, real-time weather and lighting, procedural animation, and the HUD/phone as shown. These notes sit beside LIVING-WORLD-NEXTGEN-DAY541.md and the original living-world design. No new cardinal types. Canon holds: God is the Most High. Christ is King. The First Consul is a man under God.

## Character Appearance Standard (from model refinements)

Characters are low-to-mid poly stylized figures with distinct faces, hair, and clothing. Suits (navy, charcoal, oxblood, etc.), dresses, and formal wear. Hair and facial hair must be clean:

- Hair ends neatly in front of the ear; no stray flecks below sideburns or elsewhere.
- Bobs and cuts show only faint seams where cap meets fall; no jagged corners.
- Beards meet sideburns cleanly; square-bottomed sideburns where appropriate. No hard lines along the jaw.
- Mouth cavity is internal; no dark dots or pinholes at the lips or corners from mesh crossings. Open mouths show a proper dark interior.
- Rest-pose gaps remain consistent (~5 mm minimum). Glasses sit correctly on the face.
- Variety across the population: different skin tones, hair colors (including gray/white), ages, and builds. Lineups show mixed formal attire standing in groups.

These refinements were confirmed in close-up testing (macro shots of hair, beards, mouths). Debug hooks removed; regression checks pass. Characters keep unique looks from the save while matching this standard.

## Environments as Shown

- **Outdoor / grounds / River Road areas**: Expansive green fields or lawns under storm skies. Rain visible as streaks. Low-poly trees, rocks, and distant structures. Player stands in the open with the gold waypoint arrow (“Your desk · 1.1 km”). Day 541 Tuesday, Storm 75°. Continuous world; no loading screens between Capitol exterior and interiors.
- **Capitol interiors**: Marble columns, paneled walls (red, wood, stone), formal rooms. Statues on pedestals. Conversation scenes with NPCs (e.g., Lars Eklund, Envoy, in a columned hall; Gerrit Smit, Second Order Member for Zeeland, seated in a red-walled room). Lighting is real-time; weather affects exterior and some windows.
- **Press Room**: Rows of red chairs, reporters raising hands. Player faces the room. Selection of named reporters (Craig Fraser / The Clarion, Dagny Anderson / Bell & Post, Hendrik Nieuwenhuis / Northern Wire, Horace Hancock / The Register). Hands-up prompt: “Mr. President! Mr.”
- **House Floor**: Large chamber with blue carpet, tiered seating, central dais. Vote board displays “THE HOUSE – ROLL CALL / PUBLIC LAND REGULATION ACT” with live counts (example: 4 ayes, 3 noes, 174 not yet). Whip count visible (91/91). Minimap shows floor layout.

All spaces are navigable by walking or driving. Doors open as you approach. Physics on loose objects (crates, etc.) in storm areas.

## HUD, UI & Daily Flow (matching screenshots)

- Top-left clock/weather card: time (10:00 am / 11:31 am / 5:00 pm), Day 541 · Tuesday, Storm · 75°.
- Goals list (“TODAY”): checkboxes for Sign or veto the act on your desk, Convene the cabinet, Take questions in the Press Room, Clear your inbox (10), Carry the Public Land Regulation Act at 5 pm, Travel: storm damage along the river, A delegation from the Reach.
- Top-right stats: Approval 100% (or 99%), The country –20.9, Standing 100, Whip 91/91, Purse ¤5,700, Bread 2.60.
- Center waypoint arrow with distance.
- Minimap (round, camera-relative) in lower right.
- Conversation panels: speaker name + role, relation/stance (Neutral, Hostile · the land bill: aye), dialogue line, numbered reply options (1–5 or so), Goodbye.
- Phone and other systems as previously described; all significant public speech routes through Vox.

Time advances; events trigger at fixed hours (vote at 17:00, delegation at 18:00, etc.). Storm and flood are live.

## Integration with Living World Features

- Markets and bread price (shown 2.60) move with weather, flood, and policy. Esopus and capital storefronts owned by named characters; competition and local deltas remain.
- Stock book, treasury, and personal purse continue to tick. Land acts, levees, courts, and foreign cables (Reach, Horn, etc.) affect prices.
- Families, memory, and organic lore write from actual events (household visits in Esopus, conversations, votes, rites at the bronze). Relics and Engine stay interactive.
- Maps: nation (twenty states + original seven districts as historic core) and world (six realms) with relation coloring. Phone map + minimap support waypoints and quick travel.
- Cabinet, desk, press promises, and daily tasks remain stable and multi-step. No prompt flicker.

The world ticks while the player walks, drives, talks, or sleeps. Character models match the refined standard shown. Environments and UI match the reference screenshots.

**Canon:** God is the Most High. Christ is King. The First Consul is a man under God.  
**Build:** onu-next, day 541 continuation. Visual standard confirmed 2026-12-20.  
**Related:** LIVING-WORLD-NEXTGEN-DAY541.md, original LIVING-WORLD-NOTES.md.