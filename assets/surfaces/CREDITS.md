# The surfaces: sources and licences

The stone, marble, plaster, wood, brick, paving, turf, slate, copper, leather, cloth and bark in this folder are
converted from surface sets released under **CC0 1.0** (public domain dedication) by **Poly Haven**
(https://polyhaven.com, all assets CC0) and **ambientCG** (https://ambientcg.com, all assets CC0). Nothing here needs
attribution. It is given anyway, with thanks to the artists who captured and published them.

Each set is used at its true size in metres, as published. The three `laid_` sets are the exceptions. They are cut
from a scan into the tile layout each floor was designed with (its tile size, its joints and, for the checkerboard,
which squares are dark), so they are drawn at the design's size.

- `granite_tile`: Granite Tile, 2.3 m across. By Charlotte Baglioni. Used for: granite.
- `sandstone_blocks_08`: Sandstone Blocks 08, 3 m across. By Rob Tuytel. Used for: ashlar, ashlarIn, offGrey.
- `painted_plaster_wall`: Painted Plaster Wall, 2 m across. By Amal Kumar. Used for: plaster, plasterSage, plasterRed, plasterBlue, ceiling, creamWall, domeIn.
- `white_stucco_02`: White Stucco 02, 1.8 m across. By Dimitrios Savva. Used for: offCream, offRed.
- `wooden_panels`: Wooden Panels, 2.1 m across. By Dimitrios Savva. Used for: panel, woodPanel.
- `herringbone_parquet`: Herringbone Parquet, 3.4 m across. By Jenelle van Heerden, Sergej Majboroda. Used for: woodFloor.
- `diagonal_parquet`: Diagonal Parquet, 2.36 m across. By Jenelle van Heerden, Sergej Majboroda. Used for: parquetV.
- `wood_table_001`: Wood Table 001, 1.5 m across. By Dimitrios Savva, Rico Cilliers. Used for: wood.
- `dark_wood`: Dark Wood, 2 m across. By Dario Barresi, Dimitrios Savva, Rico Cilliers. Used for: woodDark.
- `american_walnut_veneer`: American Walnut Veneer, 1 m across. By Jenelle van Heerden. Used for: walnut.
- `flamed_black_veneer`: Flamed Black Veneer, 1 m across. By Jenelle van Heerden. Used for: ebony.
- `red_brick`: Red Brick, 1.4 m across. By Rob Tuytel. Used for: brick, offBrick.
- `granite_tile_03`: Granite Tile 03, 1.8 m across. By Charlotte Baglioni. Used for: pavers.
- `asphalt_01`: Asphalt 01, 2.08 m across. By Charlotte Baglioni, Dario Barresi. Used for: asphalt.
- `gravel_floor`: Gravel Floor, 2.25 m across. By Jenelle van Heerden, Matterfield. Used for: gravel.
- `leafy_grass`: Leafy Grass, 2 m across. By Charlotte Baglioni. Used for: grass.
- `aerial_grass_rock`: Aerial Grass Rock, 15 m across. By Rob Tuytel. Used for: field.
- `brown_mud_02`: Brown Mud 02, 1.3 m across. By Rob Tuytel. Used for: soil.
- `dry_decay_leaves`: Dry Decay Leaves, 2 m across. By Amal Kumar. Used for: hedge, leaf.
- `roof_slates_03`: Roof Slates 03, 3 m across. By Rob Tuytel. Used for: roofSlate.
- `green_metal_rust`: Green Metal Rust, 1 m across. By Rob Tuytel. Used for: roofCopper, copper.
- `brown_leather`: Brown Leather, 0.4 m across. By Rob Tuytel. Used for: leather, leatherGreen, leatherBrown.
- `quatrefoil_jacquard_fabric`: Quatrefoil Jacquard Fabric, 0.28 m across. By Rico Cilliers, colormass. Used for: fabricRed, fabricBlue.
- `velour_velvet`: Velour Velvet, 0.28 m across. By Rico Cilliers, colormass. Used for: velvetRed, velvetBlue.
- `hessian_230`: Hessian 230, 0.27 m across. By Rico Cilliers, colormass. Used for: burlap.
- `scuba_suede`: Scuba Suede, 0.29 m across. By Rico Cilliers, colormass. Used for: baize.
- `bark_willow`: Bark Willow, 1 m across. By Dario Barresi, Dimitrios Savva. Used for: bark, treeBark.
- `poly_wool_herringbone`: Poly Wool Herringbone, 0.27 m across. By Rico Cilliers, colormass. Used for: carpetBlue, carpetRed, carpetGreen.
- `rough_linen`: Rough Linen, 0.27 m across. By Rico Cilliers, colormass. Used for: damaskRed, damaskGreen, damaskBlue, damaskBrown.
- `laid_marble`: Laid marble (white, grey-veined), laid from Marble005 (ambientCG). By ambientCG. Used for: marble, marbleWall, marbleRouge.
- `laid_checker`: Laid checkerboard (cream and green-black marble), laid from Marble001 and Marble009 (ambientCG). By ambientCG. Used for: checker.
- `laid_concrete`: Laid pavement slabs (worn concrete), laid from concrete_floor_worn_001 (Poly Haven). By Dimitrios Savva, Rico Cilliers. Used for: concrete.

The conversion is this project's own (`tools/surfaces/build.py`). It reads each set's published colour, normal
(OpenGL convention) and ambient occlusion, roughness and metalness maps and writes the files here:

- `<set>_d_1k.webp`, `<set>_d_512.webp`: colour (sRGB). Sets the game dyes to its own colours (the plasters, velvet,
  jacquard, suede, leather, leaves, copper, carpet and damask weaves) keep light and shade only.
- `<set>_n_1k.webp`, `<set>_n_512.webp`, `<set>_n_256.webp`: relief (normal map).
- `<set>_a_512.webp`, `<set>_a_256.webp`: ambient occlusion (red), roughness (green) and metalness (blue).
- `surfaces.json`: each set's size, mean colour and roughness, and its authors.

The game lays these on its own materials at run time (`js/world/surfaces.js`). Each material keeps its designed
colour and sheen on average, and takes the grain, joints, pores and wear of the real surface. Medium takes the
512 px colour and 256 px relief and shading, High the 1k colour, and Ultra the 1k relief as well. Low keeps the
painted textures.

To rebuild:

1. Download the 1k JPG colour (`_diff`), OpenGL normal (`_nor_gl`) and ARM (`_arm`) maps of each Poly Haven set named
   in `SETS` and in the `laid_` sources. Save them as `<polyhaven dir>/<set>/d.jpg`, `n.jpg` and `a.jpg`.
2. Download the 2K-JPG archive of each ambientCG asset in `LAID`. Save its `_Color`, `_NormalGL` and `_Roughness`
   files as `<ambientcg dir>/<asset>/d.jpg`, `n.jpg` and `r.jpg`.
3. Run `python3 -I tools/surfaces/build.py <polyhaven assets.json> <polyhaven dir> <ambientcg dir> assets/surfaces`.
   The `assets.json` file is https://api.polyhaven.com/assets?t=textures.
