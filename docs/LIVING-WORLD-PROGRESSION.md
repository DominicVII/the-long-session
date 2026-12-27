# Living-world progression links

This slice connects existing persistent records instead of creating a second progression system:

- A military decoration is emitted only when the service record accepts a new ribbon. The recipient remembers the citation; serving peers in the same watch section learn of it, react according to their own duty, rank, and service experience, and form or strengthen a relationship.
- Jupiter's self-assessment and speech context now include the existing job-merit standing. When the real-schools API is active, speech context also includes the citizen's current transcript and recent grades.
- An earned graduation in the persistent Military College or Naval Academy transcript can open the corresponding commission path. Existing alma and commission-ribbon records remain valid for compatibility.

The game's concerns are split across persistent simulation modules (`military.js`, `real_schools.js`, `jobmerit.js`, and `jupiter_sentience.js`) and separate scene/animation systems. This change does not alter building dimensions, collision meshes, stadium seating, pedestrian routes, or gait curves. Those visual and movement changes need a dedicated scene-scale and collision pass across the campuses, Fort Steadfast, and stadiums; changing them through progression records would not validate their geometry or accessibility.
