export const APP_VERSION = '3.5.0';

export interface ChangelogHighlight {
  title: string;
  body: string;
}

export interface ChangelogEntry {
  version: string;
  date: string;
  title: string;
  /** Headline features. A major release (x.0.0) with highlights opens with the big title box. */
  highlights?: ChangelogHighlight[];
  changes: string[];
}

export const changelog: ChangelogEntry[] = [
  {
    version: '3.5.0',
    date: '2026-12-30',
    title: 'Pokemon Radical Red, Sacred Gold and Storm Silver',
    changes: [
      'Added Pokemon Radical Red (v4.1) by soupercell: its wild Pokemon, Raid Dens, gifts and trades, every trainer in Normal and Hardcore mode, and the level caps of both modes',
      'Radical Red runs use the hack\'s own base stats, types, abilities, evolutions, moves and Mega Evolutions, on Pokemon pages and in the Damage Calculator',
      'New Radical Red Nuzlocke guide with guaranteed encounters and the teams of both modes',
      'Radical Red bosses that scale show their levels for your team\'s highest level, or for one level under the cap, on the Trainers page and in the Damage Calculator',
      'Added Pokemon Sacred Gold and Storm Silver (v1.05) by Drayano: wild Pokemon, special encounters, the important trainers, and the hack\'s own moves in the Damage Calculator, plus a Nuzlocke guide with guaranteed encounters',
      'The Damage Calculator has a Difficulty menu for games with difficulty modes, so each fight is listed once',
    ],
  },
  {
    version: '3.4.0',
    date: '2026-12-30',
    title: 'Pokemon Odyssey',
    changes: [
      'Added Pokemon Odyssey (v4.1.1) by PacoScarso: 70 places with their wild, gift and F.O.E. encounters, the 50 boss fights with their Hard Mode teams, the level caps, and maps of the Sea of Galazeah and the Yggdrasil Labyrinth. Regular trainers aren\'t included, because their teams haven\'t been published',
      'The Damage Calculator uses Odyssey\'s own rules: the Aether type and its type chart, the new and reworked moves, the new abilities, and the types and base stats of Etrian Variants',
    ],
  },
  {
    version: '3.3.2',
    date: '2026-12-30',
    title: 'Guaranteed Encounters',
    changes: [
      'All guides now include paths to guaranteed encounters',
    ],
  },
  {
    version: '3.3.1',
    date: '2026-12-30',
    title: 'Bug Fixes',
    changes: [
      'Numerous bug fixes regarding saving pokemon\'s attributes',
    ],
  },
  {
    version: '3.3.0',
    date: '2026-12-25',
    title: 'Share Your Run',
    changes: [
      'Finished runs can now be shared as a picture. Press Share run on the Dashboard',
    ],
  },
  {
    version: '3.2.1',
    date: '2026-12-17',
    title: 'Nuzlify is Open Source',
    changes: [
      'Nuzlify\'s code is now public on GitHub: https://github.com/chris-tela/nuzlify',
      'Report bugs, suggest features, or contribute code there. The Discord is still the best place to ask questions',
    ],
  },
  {
    version: '3.2.0',
    date: '2026-12-05',
    title: 'Pokemon Run & Bun',
    changes: [
      'Added Pokemon Run & Bun (v1.07): every route in walkthrough order, all 436 trainer battles with their teams, items and abilities, the 8 gyms in Run & Bun\'s badge order, and the official level caps',
      'Nuzlocke guides rewritten to improve accuracy',
    ],
  },
  {
    version: '3.1.0',
    date: '2026-12-01',
    title: 'Route Maps',
    changes: [
      'The Routes page has a new Map tab. See your run on the region map, coloured by what you\'ve caught, seen and missed, with a pin on your next stop',
    ],
  },
  {
    version: '3.0.1',
    date: '2026-11-26',
    title: 'Faster Pages and Calculator Fixes',
    changes: [
      'Performance upgrades',
      'The Damage Calculator now uses the real IVs and EVs of imported Pokemon instead of assuming perfect IVs',
      'Gen 1-2 DVs are now calculated correctly in the Damage Calculator. They were counted at half their value, and a Special DV of 0 was treated as the maximum',
      'Pokemon from a later generation than the game, from randomizers or trades, can now be calculated. Types the game doesn\'t have yet are dropped, so Fairy types count as Normal before Gen 6',
      'Pokemon holding an item the Damage Calculator doesn\'t know no longer show 0% damage and a calculation error',
      'Held items on imported Gen 5-7 saves, including Mega Stones and Z-Crystals, now come through by name. Re-import a save to fix Pokemon imported before this update',
      'Held items with punctuation in their names, like King\'s Rock and Exp. Share, now import correctly',
      'Gen 2 saves now read TMs and HMs as the right TM. TM05 and later were read as a different TM before',
    ],
  },
  {
    version: '3.0.0',
    date: '2026-11-21',
    title: 'Save Import, Rebuilt',
    highlights: [
      {
        title: 'Your route, filled in',
        body: 'Import a save and see every place you\'ve been, in story order: what you caught there and the gyms you cleared. The trainers you beat show how far you\'ve got.',
      },
      {
        title: 'Seen routes',
        body: 'Routes you passed without a catch start marked Seen, including ones where you beat the trainers. Untick any whose encounter you haven\'t used yet.',
      },
      {
        title: 'Update from a newer save',
        body: 'Upload a later save to an existing run. New catches are added, Pokemon you already have keep their routes, and death boxes mark Pokemon as fainted.',
      },
      {
        title: 'Every generation',
        body: 'Works from Red and Blue up to X, Y, Omega Ruby and Alpha Sapphire. Gen 1 and 2 saves don\'t record where a Pokemon was caught, so you pick from the routes it could have come from.',
      },
    ],
    changes: [
      'Saves are read more accurately: correct levels for boxed Pokemon, nicknames and trainer names spelled like in the games, custom box names, and Pokemon in the Day-Care and Battle Box',
      'A damaged save falls back to its backup copy instead of failing',
      'Choose which boxes are death boxes and every Pokemon in them is marked fainted, or mark single Pokemon fainted from the list',
      'Import problems now show inside the import window, next to the confirm button',
      'The Trainers progress filter now starts at the last gym your run has beaten',
      'Routes now show every Pokemon caught there, including gifts, and catches that have evolved light up their base form',
    ],
  },
  {
    version: '2.16.3',
    date: '2026-11-09',
    title: 'New Guides',
    changes: [
      'Added new guides',
    ],
  },
  {
    version: '2.16.2',
    date: '2026-10-23',
    title: 'DV Fix',
    changes: [
      'Fixed the Team page going blank in Gen 1-2 games after entering exact DVs and leaving HP empty. HP is now worked out from your other four DVs automatically',
    ],
  },
  {
    version: '2.16.1',
    date: '2026-10-06',
    title: 'Edit Trainer Pokemon',
    changes: [
      'Trainer Pokemon in the Damage Calculator can now be edited. Tap the pencil to fix a level, nature, ability, item, moves, IVs or EVs if the trainer data is wrong, and reset to the original any time',
      'Starting a new game on a phone now fits the screen, with games shown two to a row',
    ],
  },
  {
    version: '2.16.0',
    date: '2026-09-26',
    title: 'Trainer & Route Filters',
    changes: [
      'Trainers can now be filtered by Pokemon. Type a name to see every trainer who uses it, in the order you\'ll fight them, with a count of how many there are',
      'New Progress filter on the Trainers tab: pick the last gym you beat and the list only shows the trainers still ahead of you',
      'Sun, Moon, Ultra Sun and Ultra Moon track progress by trials and grand trials instead of gyms, so you can pick up right after Ilima\'s Trial or the Melemele Grand Trial',
      'Totem battles in Sun, Moon, Ultra Sun and Ultra Moon now show up at their trials instead of at the very end of the trainer list',
      'Trainer filters rearranged into two tidy rows, and the inputs now line up on phones',
      'Routes can now be filtered by Pokemon to see every route where it shows up',
      'Encountered routes are now collapsed by default. Click the heading to show them',
      'Items that were missing descriptions now have them, including Eviolite and Assault Vest',
      'Every Mega Stone now says which Pokemon it Mega Evolves, e.g. Dragoninite for Mega Dragonite',
    ],
  },
  {
    version: '2.15.0',
    date: '2026-09-17',
    title: 'New ROM Hacks',
    changes: [
      'Added Pokemon Emerald Kaizo (v1.0)',
      'Added Pokemon Renegade Platinum (v1.3.0) — Complete and Classic',
      'Added Pokemon Blaze Black 2 Redux and Volt White 2 Redux (v1.4.1) — Easy, Normal, and Challenge; Complete and Classic',
      'Added per-run notes on the dashboard',
    ],
  },
  {
    version: '2.14.0',
    date: '2026-09-15',
    title: 'Save Import Fixes & Trainer Refresh',
    changes: [
      'Save import now reads every PC box in Gen 1 and Gen 2 instead of stopping after the first bank, so boxed Pokemon are no longer missing from later boxes',
      'Gold, Silver, and Crystal imports no longer drop later party slots',
      'Gym badges now import from the correct save offsets in Ruby, Sapphire, Emerald, FireRed, LeafGreen, HeartGold, SoulSilver, Black 2, and White 2',
      'Black and White badge names match the tracker (Insect and Freeze)',
      'Johto and HeartGold/SoulSilver import preview now shows badges out of 16 instead of always /8',
      'Official-game trainer data rebuilt from the walkthrough audits: story order, locations, sprites, and which fights count as important',
      'Brilliant Diamond and Shining Pearl gyms now link to their leaders on the Gyms tab',
      'Pokemon Unbound and Heart & Soul trainers were left as they were',
    ],
  },
  {
    version: '2.13.0',
    date: '2026-09-10',
    title: 'Pokemon Heart & Soul Support',
    changes: [
      'Added Pokemon Heart & Soul (v2.0), a fanmade GBA reimagining of Gold and Silver: 165 encounter tables across Johto, Kanto and the post-game islands with exact day and night rates, 87 gift, static, legendary and trade encounters, 585 trainers with full movesets, items and abilities, and all 16 gyms',
      'Encounter and trainer data is read from the game itself and checked against the official Heart & Soul documentation, so percentages and levels match the ROM',
    ],
  },
  {
    version: '2.12.0',
    date: '2026-09-09',
    title: 'Performance Updates',
    changes: [
      'Performance updates',
    ],
  },
  {
    version: '2.11.0',
    date: '2026-09-05',
    title: 'Encounter Data Overhaul & Gen 5 Save Fixes',
    changes: [
      '447 missing encounters added across 29 games. Locations that showed "No encounters found" now list their Pokemon',
      'Kanto\'s water routes 19, 20 and 21 now show their encounters in HeartGold and SoulSilver',
      'Every route\'s encounter list refreshed: in-game trades now show up (Jynx in Cerulean City, Farfetch\'d in Vermilion, Lickitung on Route 18, Onix in Violet City), along with honey tree, headbutt tree and static encounters that were previously missing',
      'Fixed X and Y showing each other\'s box legendary. Xerneas is now correctly in X and Yveltal in Y',
      'Headbutt encounter labels no longer overlap the edge of the card',
      'Gen 5 save imports now bring in your gym badges. Black, White, Black 2 and White 2 saves previously imported with no badges at all',
      'Guest accounts can no longer exceed the four-file limit by using Import Save instead of New Game',
    ],
  },
  {
    version: '2.10.0',
    date: '2026-09-02',
    title: 'Team Page Overhaul',
    changes: [
      'Team page redesigned with a compact row layout, synergy matchup grid, and streamlined actions',
    ],
  },
  {
    version: '2.9.0',
    date: '2026-09-02',
    title: 'Gen Mechanics & Mobile Layout',
    changes: [
      'Mega Evolution now updates the Pokemon card with the mega form sprite, types, and base stats when toggled',
      'Opponent-side toggles: Mega Evolve, Z-Move, and Dynamax now work for the opposing Pokemon too',
      'Added Z-Move compatibility',
      'Move colors now reflect type effectiveness: green for super effective, red for not very effective or immune',
      'Mobile layout redesigned so your Pokemon, options, and moves appear together, followed by VS with universal options, then the opponent\'s section',
    ],
  },
  {
    version: '2.8.0',
    date: '2026-09-01',
    title: 'Damage Calculator Upgrades',
    changes: [
      'Held items now affect damage calculations, including life orb, choice band, gems, and all other items',
      'Item search with descriptions: search and select held items with hover tooltips showing what each item does',
      'Mega Evolution support: Pokemon holding a mega stone show a toggle to mega evolve, updating base stats, types, and ability for accurate calcs',
      'Z-Move support (Gen 7+): toggle Z-Move to convert all your moves to their Z-powered versions with correct base power',
      'Dynamax support (Gen 8 Sword/Shield): toggle Dynamax for your Pokemon or the opponent to double HP and convert moves to Max Moves',
      'Terastallization support (Gen 9): select a Tera type to change STAB calculations for accurate Scarlet/Violet calcs',
      'Fixed 68 Pokemon form names that broke damage calculations (regional forms, Incarnate/Therian, Necrozma fusions, Ogerpon masks, and more)',
      'Full team matchup grid no longer silently fails when a single Pokemon has an unrecognized form',
      'Fixed long Pokemon names overflowing their box on the party dashboard on mobile',
    ],
  },
  {
    version: '2.7.0',
    date: '2026-08-30',
    title: 'Brilliant Diamond & Shining Pearl',
    changes: [
      'Added Brilliant Diamond & Shining Pearl with trainers, gyms, routes, encounters, and a full Nuzlocke guide',
      'View Guide button on game file cards now links to guides and shows a back arrow to return to your runs',
    ],
  },
  {
    version: '2.6.0',
    date: '2026-08-28',
    title: 'Nuzlocke Guides & Navigation',
    changes: [
      'Full Nuzlocke walkthrough guides for all 17 supported games, covering every gym leader, key encounters, and strategy tips',
      'Guides link directly to game creation so you can start a run in one click',
      'View Guide buttons on the dashboard and game files screen link to the guide for your current game',
      'Landing page redesigned with a 2x2 feature grid and a View Guides shortcut',
      'Picking a game from a guide and logging in now returns you to that game instead of dropping you at the home screen',
      'Light mode visual refresh with warmer backgrounds and stronger borders',
    ],
  },
  {
    version: '2.5.0',
    date: '2026-07-28',
    title: 'Stat Tools & Gym Type Colors',
    changes: [
      'New Stats tab in the Pokemon edit view showing the full stat spread worked out from base stats, IVs, EVs, level, and nature',
      'Stats show a range while an IV is still narrowed down to a spread, and collapse to a single number once it\'s exact',
      'Enter exact IVs directly instead of working backwards from observed stats',
      'IVs pulled from a save file can now be edited instead of being read-only',
      'Gen 1-2 supported throughout: DVs, Stat Exp, and HP DV derived from your other four DVs',
      'Fixed IVs you entered yourself being labelled as automatically extracted from your save file',
      'Close the Pokemon edit window with Escape or by clicking outside it',
      'Tab now moves down the Observed column when entering stats instead of detouring through the EV boxes',
      'Gym badges and the gym detail panel are now outlined in that gym\'s type color',
    ],
  },
  {
    version: '2.4.0',
    date: '2026-07-25',
    title: 'Pokemon Unbound Support',
    changes: [
      'Added Pokemon Unbound: 418 regular trainers across 49 locations, 162 boss battles, 79 ordered locations, and 1,201 wild encounters, with Difficult/Expert/Insane difficulty tiers throughout',
      'New body font across the app, so text in search boxes and dropdowns now matches the rest of the interface instead of falling back to the browser default',
      'Route names are now properly capitalized: "Route 5" instead of "route 5"',
    ],
  },
  {
    version: '2.3.0',
    date: '2026-07-17',
    title: 'Offline Mode',
    changes: [
      'Full offline support so your run keeps working with no connection: team, routes, gyms, and trainers all load from your device',
      'Selecting a run now pre-loads everything it needs (including trainer movesets), so going offline later just works',
      'Catches, edits, evolutions, swaps, and gym badges made offline are saved locally and sync automatically when you reconnect',
      'Dupes clause: route encounters now count a Pokemon as owned if anything in its evolution line is already caught, and show an "Owned" badge',
      'Offline catches appear instantly with the right name and sprite',
      'A banner shows while you\'re offline with a count of changes waiting to sync; syncing itself is silent',
    ],
  },
  {
    version: '2.2.0',
    date: '2026-07-08',
    title: 'Off-Route Catches & Route Tracker Polish',
    changes: [
      'Log any Pokemon on a route: search for Pokemon that aren\'t wild encounters there (gifts, static, and traded catches) and record them as caught on that route',
      'Your Pokemon\'s catch location now appears in the Team edit view',
      'Route list updates instantly when you mark a route as seen or catch a Pokemon, with no more full-page refresh or losing your scroll position',
    ],
  },
  {
    version: '2.1.0',
    date: '2026-06-12',
    title: 'Gen 7 Support',
    changes: [
      'Added Gen 7 support for Sun, Moon, Ultra Sun, and Ultra Moon with trials, kahunas, and Z-Crystal rewards',
      'Damage calculator now works correctly for Gen 7 games',
      'Forms-based Pokemon matching for regional variants and alternate forms',
      'Held items database with sprites, including Z-Crystals and Mega Stones',
    ],
  },
  {
    version: '2.0.0',
    date: '2026-04-13',
    title: 'Gen 6 Support',
    changes: [
      'Added Gen 6 save file import: parse .sav files from Pokemon X, Y, Omega Ruby, and Alpha Sapphire',
      'Gen 6 Pokemon data: party, PC boxes, IVs, EVs, moves, natures, abilities, and badges',
      'Save imports now correctly persist IVs, EVs, and moves to your Pokemon (all generations)',
      'Damage calculator now supports Gen 6 games with correct Gen 6 mechanics',
      'Fixed IV/EV calculator crash when viewing Pokemon imported from save files',
    ],
  },
  {
    version: '1.5.0',
    date: '2026-03-31',
    title: 'Damage Calculator & Landing Page',
    changes: [
      'Added Damage Calculator to calculate damage outcomes and survival chances for any matchup',
      'All moves, abilities, and items factored in for a 1-to-1 match to in-game results',
      'Stat stage modifiers (-6 to +6) for attacker and defender',
      'Field effects support (weather, terrain, screens, and more)',
      'Damage calculator is publicly accessible without an account',
      'Updated landing page with damage calculator feature section',
    ],
  },
  {
    version: '1.4.0',
    date: '2026-03-23',
    title: 'EV Calculator & Gen 2 Badge Fix',
    changes: [
      'Added EV Calculator to reverse-calculate EVs from observed stats and known IVs',
      'Gen 1-2 Stat Experience support with binary search reverse calculation',
      'EVs are now saved on your Pokemon and persist across sessions',
      'Save file imports now auto-extract EVs/Stat Exp alongside IVs',
      'IV and EV tabs are bidirectionally linked so saving IVs also saves your EV inputs',
      'Manual EV entry with 510 total cap validation for Gen 3+',
      'Save import preview now shows IV/EV extraction status',
      'IV calculator now supports partial calculation, so you can enter just one stat instead of all six',
      'Fixed Gen 2 (Gold/Silver/Crystal) missing Kanto badge images for gyms 9-16',
      'Fixed "all 8 badges" completion message to show correct count for 16-gym games',
    ],
  },
  {
    version: '1.3.0',
    date: '2026-03-17',
    title: 'IV/DV Calculator & Mobile Improvements',
    changes: [
      'Added IV/DV Calculator to calculate possible IV ranges from observed stats and EVs',
      'Gen 1-2 DV support with proper HP derivation from other DVs',
      'Pin exact IV values if you know them (e.g. from the in-game Judge)',
      'Save file imports now auto-extract exact IVs when available',
      'Trainers page now shows a single "Special" stat for Gen 1-2 instead of SpA/SpD',
      'Added PWA support so you can install the app to your home screen on mobile',
      'Fixed modal overlapping navbar on mobile',
      'Improved modal scrolling on small screens',
    ],
  },
  {
    version: '1.2.0',
    date: '2026-03-01',
    title: 'Guest Mode & Bug Fixes',
    changes: [
      'Added guest mode option to login with a guest account',
      'Fixed importing save erasing gym progress',
    ],
  },
  {
    version: '1.1.0',
    date: '2026-02-15',
    title: 'DS Save Support & Gym Overhaul',
    changes: [
      'Added .dsv file support for importing saves from DS games',
      'Converted game icons from .png to .webp for better performance',
      '/gym tab now displays the full trainer card, previously only stored in /trainers',
    ],
  },
];
