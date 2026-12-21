# Character artwork

Game artwork © Grinding Gear Games. OpenExile is an unofficial companion. The project license covers the OpenExile code and does not grant rights to the game artwork.

This snapshot targets Path of Building for PoE2 0.27.0. The runtime reads local WebP sheets. Equipment uses the unique title first and the PoB base ID otherwise. Gems use the PoB gem record ID because several variants can have the same name or game ID. Empty inventory slots show dimmed example bases.

The equipment and gem paths in scripts/character-art.json come from the English [PoE2DB equipment](https://poe2db.tw/us/Items), [active](https://poe2db.tw/us/Skill_Gems), [support](https://poe2db.tw/us/Support_Gems), [lineage](https://poe2db.tw/us/Lineage_Supports) and individual item and skill pages. Special base paths were cross-checked against the [PoE2 icon manifest](https://github.com/west-duo/poe-game-data/blob/master/poe2/assets/item-icons-manifest.json). Some skills use shared or inventory art. The three Squire commands share the roll icon listed by PoE2DB. Transcendent limbs share the Temple Map image in the source data. The generic Guiding Palm uses the Heart variant. The three named variants have individual entries.

After updating the manifest, run `node scripts/build-character-art.mjs <cache-directory>` with Node 24 and the development dependencies installed. This downloads missing files from the PoE2DB CDN once and packs the local sheets.

The passive tree uses the installed PoB copy of the [GGG tree export](https://github.com/grindinggear/poe2-skilltree-export). Run `node scripts/build-passive-art.mjs <PoB-directory>` to decode DDS layers and `node scripts/test-character.mjs <PoB-directory>` to exercise the editor against the engine. Supply the directory containing src and runtime.
