# The people: sources and licences

The realistic bodies, faces, clothes and hair in this folder are converted from **MakeHuman** data. Every source
file used is released under **CC0 1.0** (public domain dedication), so nothing here needs attribution. It is given
anyway, with thanks.

- **The base body, its shape targets, skeleton and skin weights.** From the MakeHuman 1.x data as shipped with the
  MPFB2 add-on (the `data` folder: `3dobjs/base.obj`, `targets/`, `rigs/`). By the MakeHuman team. CC0.
- **System assets.** Skins, eyes, eyebrows, eyelashes, teeth, tongue, hair (`short01`, `short02`, `short04`,
  `long01`, `ponytail01`, `afro01`) and clothes (`female_elegantsuit01`, `male_casualsuit03`, `shoes04`,
  `shoes05`). From the `makehuman_system_assets` pack. CC0.
- **Low-poly whole bodies for crowds.** The proxy meshes `male1591` and `female1605`, from the `proxymeshes`
  folder of the same `makehuman_system_assets` pack. CC0. The soldiers of the battlefield are made from these
  (`proxies.json`, `w_m1591.bin.gz`, `w_f1605.bin.gz`), converted by this project's own `tools/people/proxy.py`.
- **Community asset packs.** All are the CC0 editions of the packs from the MakeHuman asset downloads:
  - `suits01`: `toigo_male_suit_3`, `toigo_female_suit`, `toigo_female_suit_2`, by Toigo.
  - `shirts01`: `toigo_fisherman_sweater` by Toigo, `elvs_crude_t-shirt_male` by elvs, and
    `joepal_crude_t-shirt_female` by joepal.
  - `pants01`: `toigo_wool_pants` by Toigo, and `cortu_jeans_shorts` by cortu.
  - `skins01`, `eyebrows01`, `eyelashes01`.

No MakeHuman or MPFB program code is used. The conversion is this project's own: `tools/people/build.py` and
`tools/people/mh.py`. It reads the data formats and writes the files here:

- `human.json`: the manifest.
- `human.bin.gz`: the body, its shape space, its skin weights and its face shapes.
- `w_*.bin.gz`: each wearable's binding to the body.
- The textures (`*.webp`, `*.jpg`). Each holds light and shade only; each person's own colours are applied in the game.

The game fits these onto its own skeleton at run time (`js/actors/human.js`).

To rebuild:

```
python3 -I tools/people/build.py <MPFB data folder> <MPFB targets folder> <folder of unpacked CC0 packs> assets/people
```
