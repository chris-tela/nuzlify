import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { applyRouteMeta } from './prerender-html.mjs';
import { buildMapRoutes, loadSnapshots, writeRoutePages } from './prerender-maps.mjs';
import { homeRoute, writeAgentFiles } from './prerender-agents.mjs';
import { addGuideEncounters, enrichGuideArticle, renderGuides } from './prerender-guides.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const DIST = path.join(ROOT, 'dist');

const routes = [
  {
    path: '/login',
    title: 'Log In | Nuzlify',
    description:
      'Sign in to Nuzlify to track your Nuzlocke runs, import save files, and scout trainers.',
    canonical: 'https://nuzlify.com/login',
    ogType: 'website',
    jsonLd: null,
    staticContent: `
      <h1>Log In to Nuzlify</h1>
      <p>Sign in to track your Nuzlocke runs across Pokemon FireRed, Emerald, Platinum, HeartGold, Black 2, White 2, and 20+ more games.</p>
      <a href="/login">Log In</a>`,
  },
  {
    path: '/faq',
    title: 'Nuzlocke FAQ - Common Questions About Nuzlocke Runs | Nuzlify',
    description:
      'Answers to common Nuzlocke questions. Learn what a Nuzlocke challenge is, how the dupes clause and guaranteed encounters work, which Pokemon games are supported, and how to import save files.',
    canonical: 'https://nuzlify.com/faq',
    ogType: 'website',
    jsonLd: {
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: [
        {
          '@type': 'Question',
          name: 'What is a Nuzlocke?',
          acceptedAnswer: {
            '@type': 'Answer',
            text: 'A Nuzlocke is a self-imposed challenge run for Pokemon games. The core rules are simple: any Pokemon that faints is considered dead and must be released or boxed, and you can only catch the first Pokemon you encounter on each route.',
          },
        },
        {
          '@type': 'Question',
          name: 'What is the dupes clause?',
          acceptedAnswer: {
            '@type': 'Answer',
            text: 'The dupes clause is an optional rule: if the first Pokemon you meet on a route belongs to an evolution line you already caught, it doesn’t count, and you keep looking until you meet something new.',
          },
        },
        {
          '@type': 'Question',
          name: 'What is a guaranteed encounter in a Nuzlocke?',
          acceptedAnswer: {
            '@type': 'Answer',
            text: 'A guaranteed encounter is a Pokemon you are certain to get on a route. Either it is the only Pokemon your method can find there, or the dupes clause rules out everything else because you already own it. For example, if a place only has Magikarp and Dratini and you own Magikarp, your encounter there has to be Dratini. Every Nuzlify guide lists the guaranteed encounters for its game and what to catch first.',
          },
        },
        {
          '@type': 'Question',
          name: 'Which games are supported?',
          acceptedAnswer: {
            '@type': 'Answer',
            text: 'Nuzlify supports Pokemon Red, Blue, Yellow, Gold, Silver, Crystal, Ruby, Sapphire, Emerald, FireRed, LeafGreen, Diamond, Pearl, Platinum, HeartGold, SoulSilver, Black, White, Black 2, White 2, X, Y, Omega Ruby, Alpha Sapphire, Sun, Moon, Ultra Sun, Ultra Moon, Brilliant Diamond, Shining Pearl, Pokemon Unbound, Pokemon Heart & Soul, Pokemon Emerald Kaizo, Pokemon Run & Bun, Pokemon Renegade Platinum, Pokemon Blaze Black 2 Redux, Pokemon Volt White 2 Redux, Pokemon Odyssey, Pokemon Radical Red, Pokemon Sacred Gold, and Pokemon Storm Silver.',
          },
        },
        {
          '@type': 'Question',
          name: 'How do I import my save file?',
          acceptedAnswer: {
            '@type': 'Answer',
            text: 'Once you’re signed in, head to your dashboard and drop in your .sav/.dsv file. Nuzlify reads your team, badges, and progress automatically.',
          },
        },
        {
          '@type': 'Question',
          name: 'Do I need to create an account?',
          acceptedAnswer: {
            '@type': 'Answer',
            text: 'You do not! However, if you want to save your progress outside of local cache, and access your runs from multiple devices, you will need to create an account.',
          },
        },
        {
          '@type': 'Question',
          name: 'How do I install Nuzlify on my phone?',
          acceptedAnswer: {
            '@type': 'Answer',
            text: 'Nuzlify installs straight from your browser as an app, with nothing to download from the App Store or Play Store. On Android in Chrome: open nuzlify.com, tap the three-dot menu in the top-right corner, tap ‘Add to Home screen’ (newer Chrome versions say ‘Install app’), then confirm with ‘Install’. On iPhone or iPad: open nuzlify.com in Safari, tap the Share button in the bottom toolbar, scroll down and tap ‘Add to Home Screen’, then tap ‘Add’. Once installed it gets its own icon and opens full screen with no address bar.',
          },
        },
        {
          '@type': 'Question',
          name: 'How do I report a bug or request a feature?',
          acceptedAnswer: {
            '@type': 'Answer',
            text: 'Join the Discord community and post in the appropriate channel.',
          },
        },
      ],
    },
    staticContent: `
      <h1>Nuzlocke FAQ</h1>
      <h2>What is a Nuzlocke?</h2>
      <p>A Nuzlocke is a self-imposed challenge run for Pokemon games. The core rules: any Pokemon that faints is dead, and you can only catch the first Pokemon on each route.</p>
      <h2>What is the dupes clause?</h2>
      <p>The dupes clause is an optional rule: if the first Pokemon you meet on a route belongs to an evolution line you already caught, it doesn’t count, and you keep looking until you meet something new.</p>
      <h2>What is a guaranteed encounter in a Nuzlocke?</h2>
      <p>A guaranteed encounter is a Pokemon you are certain to get on a route. Either it is the only Pokemon your method can find there, or the dupes clause rules out everything else because you already own it. For example, if a place only has Magikarp and Dratini and you own Magikarp, your encounter there has to be Dratini. Every <a href="/guides">Nuzlify guide</a> lists the guaranteed encounters for its game and what to catch first.</p>
      <h2>Which games are supported?</h2>
      <p>Nuzlify supports Pokemon Red, Blue, Yellow, Gold, Silver, Crystal, Ruby, Sapphire, Emerald, FireRed, LeafGreen, Diamond, Pearl, Platinum, HeartGold, SoulSilver, Black, White, Black 2, White 2, X, Y, Omega Ruby, Alpha Sapphire, Sun, Moon, Ultra Sun, Ultra Moon, Brilliant Diamond, Shining Pearl, Pokemon Unbound, Pokemon Heart &amp; Soul, Pokemon Emerald Kaizo, Pokemon Run &amp; Bun, Pokemon Renegade Platinum, Pokemon Blaze Black 2 Redux, Pokemon Volt White 2 Redux, Pokemon Odyssey, Pokemon Radical Red, Pokemon Sacred Gold, and Pokemon Storm Silver.</p>
      <h2>How do I import my save file?</h2>
      <p>Drop in your .sav/.dsv file on the dashboard. Nuzlify reads your team, badges, and progress automatically.</p>
      <h2>Do I need to create an account?</h2>
      <p>No, but creating an account lets you save progress and access runs from multiple devices.</p>
      <h2>How do I install Nuzlify on my phone?</h2>
      <p>Nuzlify installs from your browser, with nothing to download from the App Store or Play Store. On Android, open nuzlify.com in Chrome, tap the three-dot menu, then tap Add to Home screen (or Install app) and confirm. On iPhone or iPad, open nuzlify.com in Safari, tap the Share button, then tap Add to Home Screen. Once installed it gets its own icon and opens full screen.</p>`,
  },
  {
    path: '/info',
    title: 'About Nuzlify - Pokemon Nuzlocke Tracker',
    description:
      'Learn about Nuzlify, the online Nuzlocke tracker for Pokemon. See the roadmap, credits, and upcoming features for the best Nuzlocke tracking tool.',
    canonical: 'https://nuzlify.com/info',
    ogType: 'website',
    jsonLd: null,
    staticContent: `
      <h1>About Nuzlify</h1>
      <h2>Roadmap</h2>
      <p>Coming soon: stat trackers for runs, and genlockes and randomizer mode support.</p>
      <h2>Credits</h2>
      <p>Data sourced from PokeAPI, PokemonDB, Bulbapedia, and Smogon. Built with React 19, FastAPI, TanStack Query, and TypeScript.</p>
      <h2>Disclaimer</h2>
      <p>Nuzlify is an unofficial, fan-made tool and is not affiliated with, endorsed by, or sponsored by Nintendo, Game Freak, Creatures Inc., or The Pokémon Company. Pokémon and Pokémon character names are trademarks of Nintendo.</p>`,
  },
  {
    path: '/damage-calculator',
    title: 'Pokemon Damage Calculator for Nuzlocke | Nuzlify',
    description:
      'Pokemon damage calculator built for Nuzlocke runs. Calculate damage, survival odds, and plan your battles for any Pokemon matchup.',
    canonical: 'https://nuzlify.com/damage-calculator',
    ogType: 'website',
    jsonLd: {
      '@context': 'https://schema.org',
      '@type': 'WebApplication',
      name: 'Nuzlify Damage Calculator',
      applicationCategory: 'GameApplication',
      operatingSystem: 'Web',
      url: 'https://nuzlify.com/damage-calculator',
      description: 'Pokemon damage calculator built for Nuzlocke runs.',
      offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
      creator: { '@type': 'Organization', name: 'Nuzlify', url: 'https://nuzlify.com' },
    },
    staticContent: `
      <h1>Pokemon Damage Calculator</h1>
      <p>A damage calculator built for Nuzlocke runs. Calculate damage outcomes, survival chances, and plan your battles for any Pokemon matchup across all supported generations.</p>
      <h2>Features</h2>
      <ul>
        <li>All moves, abilities, and held items factored into damage calculations</li>
        <li>Survival chance percentages for your team against boss Pokemon</li>
        <li>Support for Gen 1 through Gen 7 damage formulas</li>
        <li>Integrated with the Nuzlocke tracker — calculate damage for your current team</li>
      </ul>
      <p><a href="/guides">Browse Nuzlocke Guides</a> to plan your run alongside the damage calculator.</p>`,
  },
  {
    path: '/guides',
    title: 'Nuzlocke Guides | Nuzlify',
    description:
      'Complete Nuzlocke guides for every mainline Pokemon game and popular ROM hacks. Guaranteed encounters, gym leader teams, Elite Four strategies, starter analysis, and route-by-route encounter data.',
    canonical: 'https://nuzlify.com/guides',
    ogType: 'website',
    jsonLd: [
      {
        '@context': 'https://schema.org',
        '@type': 'CollectionPage',
        name: 'Nuzlocke Guides',
        description: 'Complete Nuzlocke guides for every mainline Pokemon game, with guaranteed encounters, key encounters and boss teams.',
        publisher: {
          '@type': 'Organization',
          name: 'Nuzlify',
          url: 'https://nuzlify.com',
        },
      },
      {
        '@context': 'https://schema.org',
        '@type': 'ItemList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, url: 'https://nuzlify.com/guides/red-blue' },
          { '@type': 'ListItem', position: 2, url: 'https://nuzlify.com/guides/yellow' },
          { '@type': 'ListItem', position: 3, url: 'https://nuzlify.com/guides/gold-silver' },
          { '@type': 'ListItem', position: 4, url: 'https://nuzlify.com/guides/crystal' },
          { '@type': 'ListItem', position: 5, url: 'https://nuzlify.com/guides/ruby-sapphire' },
          { '@type': 'ListItem', position: 6, url: 'https://nuzlify.com/guides/emerald' },
          { '@type': 'ListItem', position: 7, url: 'https://nuzlify.com/guides/firered-leafgreen' },
          { '@type': 'ListItem', position: 8, url: 'https://nuzlify.com/guides/diamond-pearl' },
          { '@type': 'ListItem', position: 9, url: 'https://nuzlify.com/guides/platinum' },
          { '@type': 'ListItem', position: 10, url: 'https://nuzlify.com/guides/heartgold-soulsilver' },
          { '@type': 'ListItem', position: 11, url: 'https://nuzlify.com/guides/black-white' },
          { '@type': 'ListItem', position: 12, url: 'https://nuzlify.com/guides/black-2-white-2' },
          { '@type': 'ListItem', position: 13, url: 'https://nuzlify.com/guides/x-y' },
          { '@type': 'ListItem', position: 14, url: 'https://nuzlify.com/guides/omega-ruby-alpha-sapphire' },
          { '@type': 'ListItem', position: 15, url: 'https://nuzlify.com/guides/sun-moon' },
          { '@type': 'ListItem', position: 16, url: 'https://nuzlify.com/guides/ultra-sun-ultra-moon' },
          { '@type': 'ListItem', position: 17, url: 'https://nuzlify.com/guides/brilliant-diamond-shining-pearl' },
          { '@type': 'ListItem', position: 18, url: 'https://nuzlify.com/guides/unbound' },
          { '@type': 'ListItem', position: 19, url: 'https://nuzlify.com/guides/heart-and-soul' },
          { '@type': 'ListItem', position: 20, url: 'https://nuzlify.com/guides/renegade-platinum' },
          { '@type': 'ListItem', position: 21, url: 'https://nuzlify.com/guides/emerald-kaizo' },
          { '@type': 'ListItem', position: 22, url: 'https://nuzlify.com/guides/blaze-black-2-volt-white-2-redux' },
          { '@type': 'ListItem', position: 23, url: 'https://nuzlify.com/guides/run-and-bun' },
          { '@type': 'ListItem', position: 24, url: 'https://nuzlify.com/guides/radical-red' },
          { '@type': 'ListItem', position: 25, url: 'https://nuzlify.com/guides/sacred-gold-storm-silver' },
        ],
      },
    ],
    staticContent: `
      <h1>Nuzlocke Guides</h1>
      <p>Complete Nuzlocke guides for every mainline Pokemon game and popular ROM hacks. Guaranteed encounters, gym leader teams, Elite Four strategies, starter analysis, and route-by-route encounter data.</p>
      <ul>
        <li><a href="/guides/red-blue">Pokemon Red &amp; Blue</a></li>
        <li><a href="/guides/yellow">Pokemon Yellow</a></li>
        <li><a href="/guides/gold-silver">Pokemon Gold &amp; Silver</a></li>
        <li><a href="/guides/crystal">Pokemon Crystal</a></li>
        <li><a href="/guides/ruby-sapphire">Pokemon Ruby &amp; Sapphire</a></li>
        <li><a href="/guides/emerald">Pokemon Emerald</a></li>
        <li><a href="/guides/firered-leafgreen">Pokemon FireRed &amp; LeafGreen</a></li>
        <li><a href="/guides/diamond-pearl">Pokemon Diamond &amp; Pearl</a></li>
        <li><a href="/guides/platinum">Pokemon Platinum</a></li>
        <li><a href="/guides/heartgold-soulsilver">Pokemon HeartGold &amp; SoulSilver</a></li>
        <li><a href="/guides/black-white">Pokemon Black &amp; White</a></li>
        <li><a href="/guides/black-2-white-2">Pokemon Black 2 &amp; White 2</a></li>
        <li><a href="/guides/x-y">Pokemon X &amp; Y</a></li>
        <li><a href="/guides/omega-ruby-alpha-sapphire">Pokemon Omega Ruby &amp; Alpha Sapphire</a></li>
        <li><a href="/guides/sun-moon">Pokemon Sun &amp; Moon</a></li>
        <li><a href="/guides/ultra-sun-ultra-moon">Pokemon Ultra Sun &amp; Ultra Moon</a></li>
        <li><a href="/guides/brilliant-diamond-shining-pearl">Pokemon Brilliant Diamond &amp; Shining Pearl</a></li>
        <li><a href="/guides/unbound">Pokemon Unbound</a></li>
        <li><a href="/guides/heart-and-soul">Pokemon Heart &amp; Soul</a></li>
        <li><a href="/guides/renegade-platinum">Pokemon Renegade Platinum</a></li>
        <li><a href="/guides/emerald-kaizo">Pokemon Emerald Kaizo</a></li>
        <li><a href="/guides/blaze-black-2-volt-white-2-redux">Pokemon Blaze Black 2 &amp; Volt White 2 Redux</a></li>
        <li><a href="/guides/run-and-bun">Pokemon Run &amp; Bun</a></li>
        <li><a href="/guides/radical-red">Pokemon Radical Red</a></li>
        <li><a href="/guides/sacred-gold-storm-silver">Pokemon Sacred Gold &amp; Storm Silver</a></li>
      </ul>`,
  },
  {
    path: '/guides/red-blue',
    title: 'Pokemon Red & Blue Nuzlocke Guide | Nuzlify',
    description:
      'Complete Nuzlocke guide for Pokemon Red and Blue. Guaranteed encounters, gym leader teams, Elite Four strategies, starter recommendations, and key encounter tips for your Gen 1 Nuzlocke run.',
    canonical: 'https://nuzlify.com/guides/red-blue',
    ogType: 'article',
    ogImage: 'https://nuzlify.com/images/games/red.webp',
    jsonLd: [
      {
        '@context': 'https://schema.org',
        '@type': 'Article',
        headline: 'Pokemon Red & Blue Nuzlocke Guide',
        description: 'Complete Nuzlocke guide for Pokemon Red and Blue with guaranteed encounters, gym leader teams, strategies, and encounter tips.',
        datePublished: '2026-08-28',
        dateModified: '2026-12-29',
        author: { '@type': 'Organization', name: 'Nuzlify', url: 'https://nuzlify.com' },
        publisher: { '@type': 'Organization', name: 'Nuzlify', url: 'https://nuzlify.com' },
      },
      {
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: 'https://nuzlify.com/' },
          { '@type': 'ListItem', position: 2, name: 'Guides', item: 'https://nuzlify.com/guides' },
          { '@type': 'ListItem', position: 3, name: 'Pokemon Red & Blue Nuzlocke Guide', item: 'https://nuzlify.com/guides/red-blue' },
        ],
      },
    ],
    staticContent: `
      <h1>Red &amp; Blue Nuzlocke Guide</h1>
      <p>Complete Nuzlocke guide for Pokemon Red and Blue. Guaranteed encounters, gym leader teams, Elite Four strategies, starter recommendations, and key encounter tips for your Gen 1 Nuzlocke run.</p>`,
  },
  {
    path: '/guides/yellow',
    title: 'Pokemon Yellow Nuzlocke Guide | Nuzlify',
    description:
      'Complete Nuzlocke guide for Pokemon Yellow. Guaranteed encounters, gym leader teams, Elite Four strategies, Pikachu starter tips, and key encounter advice for your Gen 1 Nuzlocke run.',
    canonical: 'https://nuzlify.com/guides/yellow',
    ogType: 'article',
    ogImage: 'https://nuzlify.com/images/games/yellow.webp',
    jsonLd: [
      {
        '@context': 'https://schema.org',
        '@type': 'Article',
        headline: 'Pokemon Yellow Nuzlocke Guide',
        description: 'Complete Nuzlocke guide for Pokemon Yellow with guaranteed encounters, gym leader teams, strategies, and encounter tips.',
        datePublished: '2026-08-28',
        dateModified: '2026-12-29',
        author: { '@type': 'Organization', name: 'Nuzlify', url: 'https://nuzlify.com' },
        publisher: { '@type': 'Organization', name: 'Nuzlify', url: 'https://nuzlify.com' },
      },
      {
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: 'https://nuzlify.com/' },
          { '@type': 'ListItem', position: 2, name: 'Guides', item: 'https://nuzlify.com/guides' },
          { '@type': 'ListItem', position: 3, name: 'Pokemon Yellow Nuzlocke Guide', item: 'https://nuzlify.com/guides/yellow' },
        ],
      },
    ],
    staticContent: `
      <h1>Yellow Nuzlocke Guide</h1>
      <p>Complete Nuzlocke guide for Pokemon Yellow. Guaranteed encounters, gym leader teams, Elite Four strategies, Pikachu starter tips, and key encounter advice for your Gen 1 Nuzlocke run.</p>`,
  },
  {
    path: '/guides/gold-silver',
    title: 'Pokemon Gold & Silver Nuzlocke Guide | Nuzlify',
    description:
      'Complete Nuzlocke guide for Pokemon Gold & Silver. Guaranteed encounters, all 16 gym leaders, Elite Four strategies, Champion Lance, Pkmn Trainer Red, and key encounter advice for your Gen 2 Nuzlocke run.',
    canonical: 'https://nuzlify.com/guides/gold-silver',
    ogType: 'article',
    ogImage: 'https://nuzlify.com/images/games/gold.webp',
    jsonLd: [
      {
        '@context': 'https://schema.org',
        '@type': 'Article',
        headline: 'Pokemon Gold & Silver Nuzlocke Guide',
        description: 'Complete Nuzlocke guide for Pokemon Gold & Silver with guaranteed encounters, all 16 gym leaders, Elite Four, Champion Lance, and Pkmn Trainer Red strategies.',
        datePublished: '2026-08-28',
        dateModified: '2026-12-29',
        author: { '@type': 'Organization', name: 'Nuzlify', url: 'https://nuzlify.com' },
        publisher: { '@type': 'Organization', name: 'Nuzlify', url: 'https://nuzlify.com' },
      },
      {
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: 'https://nuzlify.com/' },
          { '@type': 'ListItem', position: 2, name: 'Guides', item: 'https://nuzlify.com/guides' },
          { '@type': 'ListItem', position: 3, name: 'Pokemon Gold & Silver Nuzlocke Guide', item: 'https://nuzlify.com/guides/gold-silver' },
        ],
      },
    ],
    staticContent: `
      <h1>Gold &amp; Silver Nuzlocke Guide</h1>
      <p>Complete Nuzlocke guide for Pokemon Gold and Silver. Guaranteed encounters, all 16 gym leaders, Elite Four strategies, Champion Lance, Pkmn Trainer Red, and key encounter advice for your Gen 2 Nuzlocke run.</p>`,
  },
  {
    path: '/guides/crystal',
    title: 'Pokemon Crystal Nuzlocke Guide | Nuzlify',
    description:
      'Complete Nuzlocke guide for Pokemon Crystal. Guaranteed encounters, gym leader teams, Elite Four strategies, Eusine battle, Suicune encounter, and key encounter advice for your Gen 2 Nuzlocke run.',
    canonical: 'https://nuzlify.com/guides/crystal',
    ogType: 'article',
    ogImage: 'https://nuzlify.com/images/games/crystal.webp',
    jsonLd: [
      {
        '@context': 'https://schema.org',
        '@type': 'Article',
        headline: 'Pokemon Crystal Nuzlocke Guide',
        description: 'Complete Nuzlocke guide for Pokemon Crystal with guaranteed encounters, gym leader teams, strategies, Eusine battle, and encounter tips.',
        datePublished: '2026-08-28',
        dateModified: '2026-12-29',
        author: { '@type': 'Organization', name: 'Nuzlify', url: 'https://nuzlify.com' },
        publisher: { '@type': 'Organization', name: 'Nuzlify', url: 'https://nuzlify.com' },
      },
      {
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: 'https://nuzlify.com/' },
          { '@type': 'ListItem', position: 2, name: 'Guides', item: 'https://nuzlify.com/guides' },
          { '@type': 'ListItem', position: 3, name: 'Pokemon Crystal Nuzlocke Guide', item: 'https://nuzlify.com/guides/crystal' },
        ],
      },
    ],
    staticContent: `
      <h1>Crystal Nuzlocke Guide</h1>
      <p>Complete Nuzlocke guide for Pokemon Crystal. Guaranteed encounters, gym leader teams, Elite Four strategies, Eusine battle, Suicune encounter, and key encounter advice for your Gen 2 Nuzlocke run.</p>`,
  },
  {
    path: '/guides/ruby-sapphire',
    title: 'Pokemon Ruby & Sapphire Nuzlocke Guide | Nuzlify',
    description:
      'Complete Nuzlocke guide for Pokemon Ruby & Sapphire. Guaranteed encounters, gym leader teams, Elite Four strategies, starter analysis, and key encounter advice for your Gen 3 Hoenn Nuzlocke run.',
    canonical: 'https://nuzlify.com/guides/ruby-sapphire',
    ogType: 'article',
    ogImage: 'https://nuzlify.com/images/games/ruby.webp',
    jsonLd: [
      {
        '@context': 'https://schema.org',
        '@type': 'Article',
        headline: 'Pokemon Ruby & Sapphire Nuzlocke Guide',
        description: 'Complete Nuzlocke guide for Pokemon Ruby & Sapphire with guaranteed encounters, gym leader teams, strategies, and encounter tips.',
        datePublished: '2026-08-28',
        dateModified: '2026-12-29',
        author: { '@type': 'Organization', name: 'Nuzlify', url: 'https://nuzlify.com' },
        publisher: { '@type': 'Organization', name: 'Nuzlify', url: 'https://nuzlify.com' },
      },
      {
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: 'https://nuzlify.com/' },
          { '@type': 'ListItem', position: 2, name: 'Guides', item: 'https://nuzlify.com/guides' },
          { '@type': 'ListItem', position: 3, name: 'Pokemon Ruby & Sapphire Nuzlocke Guide', item: 'https://nuzlify.com/guides/ruby-sapphire' },
        ],
      },
    ],
    staticContent: `
      <h1>Ruby &amp; Sapphire Nuzlocke Guide</h1>
      <p>Complete Nuzlocke guide for Pokemon Ruby and Sapphire. Guaranteed encounters, gym leader teams, Elite Four strategies, starter analysis, and key encounter advice for your Gen 3 Hoenn Nuzlocke run.</p>`,
  },
  {
    path: '/guides/emerald',
    title: 'Pokemon Emerald Nuzlocke Guide | Nuzlify',
    description:
      'Complete Nuzlocke guide for Pokemon Emerald. Guaranteed encounters, gym leader teams, Elite Four strategies, starter analysis, and key encounter advice for your Gen 3 Nuzlocke run.',
    canonical: 'https://nuzlify.com/guides/emerald',
    ogType: 'article',
    ogImage: 'https://nuzlify.com/images/games/emerald.webp',
    jsonLd: [
      {
        '@context': 'https://schema.org',
        '@type': 'Article',
        headline: 'Pokemon Emerald Nuzlocke Guide',
        description: 'Complete Nuzlocke guide for Pokemon Emerald with guaranteed encounters, gym leader teams, strategies, and encounter tips.',
        datePublished: '2026-08-28',
        dateModified: '2026-12-29',
        author: { '@type': 'Organization', name: 'Nuzlify', url: 'https://nuzlify.com' },
        publisher: { '@type': 'Organization', name: 'Nuzlify', url: 'https://nuzlify.com' },
      },
      {
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: 'https://nuzlify.com/' },
          { '@type': 'ListItem', position: 2, name: 'Guides', item: 'https://nuzlify.com/guides' },
          { '@type': 'ListItem', position: 3, name: 'Pokemon Emerald Nuzlocke Guide', item: 'https://nuzlify.com/guides/emerald' },
        ],
      },
    ],
    staticContent: `
      <h1>Emerald Nuzlocke Guide</h1>
      <p>Complete Nuzlocke guide for Pokemon Emerald. Guaranteed encounters, gym leader teams, Elite Four strategies, starter analysis, and key encounter advice for your Gen 3 Nuzlocke run.</p>`,
  },
  {
    path: '/guides/firered-leafgreen',
    title: 'Pokemon FireRed & LeafGreen Nuzlocke Guide | Nuzlify',
    description:
      'Complete Nuzlocke guide for Pokemon FireRed & LeafGreen. Guaranteed encounters, gym leader teams, Elite Four strategies, Gen 3 mechanics, abilities, and key encounter advice for your FRLG Nuzlocke run.',
    canonical: 'https://nuzlify.com/guides/firered-leafgreen',
    ogType: 'article',
    ogImage: 'https://nuzlify.com/images/games/firered.webp',
    jsonLd: [
      {
        '@context': 'https://schema.org',
        '@type': 'Article',
        headline: 'Pokemon FireRed & LeafGreen Nuzlocke Guide',
        description: 'Complete Nuzlocke guide for Pokemon FireRed & LeafGreen with guaranteed encounters, gym leader teams, strategies, and encounter tips.',
        datePublished: '2026-08-28',
        dateModified: '2026-12-29',
        author: { '@type': 'Organization', name: 'Nuzlify', url: 'https://nuzlify.com' },
        publisher: { '@type': 'Organization', name: 'Nuzlify', url: 'https://nuzlify.com' },
      },
      {
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: 'https://nuzlify.com/' },
          { '@type': 'ListItem', position: 2, name: 'Guides', item: 'https://nuzlify.com/guides' },
          { '@type': 'ListItem', position: 3, name: 'Pokemon FireRed & LeafGreen Nuzlocke Guide', item: 'https://nuzlify.com/guides/firered-leafgreen' },
        ],
      },
    ],
    staticContent: `
      <h1>FireRed &amp; LeafGreen Nuzlocke Guide</h1>
      <p>Complete Nuzlocke guide for Pokemon FireRed and LeafGreen. Guaranteed encounters, gym leader teams, Elite Four strategies, Gen 3 mechanics, abilities, and key encounter advice for your FRLG Nuzlocke run.</p>`,
  },
  {
    path: '/guides/diamond-pearl',
    title: 'Pokemon Diamond & Pearl Nuzlocke Guide | Nuzlify',
    description:
      'Complete Nuzlocke guide for Pokemon Diamond & Pearl. Guaranteed encounters, gym leader teams, Elite Four strategies, starter analysis, and key encounter advice for your Gen 4 Sinnoh Nuzlocke run.',
    canonical: 'https://nuzlify.com/guides/diamond-pearl',
    ogType: 'article',
    ogImage: 'https://nuzlify.com/images/games/diamond.webp',
    jsonLd: [
      {
        '@context': 'https://schema.org',
        '@type': 'Article',
        headline: 'Pokemon Diamond & Pearl Nuzlocke Guide',
        description: 'Complete Nuzlocke guide for Pokemon Diamond & Pearl with guaranteed encounters, gym leader teams, strategies, and encounter tips.',
        datePublished: '2026-08-28',
        dateModified: '2026-12-29',
        author: { '@type': 'Organization', name: 'Nuzlify', url: 'https://nuzlify.com' },
        publisher: { '@type': 'Organization', name: 'Nuzlify', url: 'https://nuzlify.com' },
      },
      {
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: 'https://nuzlify.com/' },
          { '@type': 'ListItem', position: 2, name: 'Guides', item: 'https://nuzlify.com/guides' },
          { '@type': 'ListItem', position: 3, name: 'Pokemon Diamond & Pearl Nuzlocke Guide', item: 'https://nuzlify.com/guides/diamond-pearl' },
        ],
      },
    ],
    staticContent: `
      <h1>Diamond &amp; Pearl Nuzlocke Guide</h1>
      <p>Complete Nuzlocke guide for Pokemon Diamond and Pearl. Guaranteed encounters, gym leader teams, Elite Four strategies, starter analysis, and key encounter advice for your Gen 4 Sinnoh Nuzlocke run.</p>`,
  },
  {
    path: '/guides/platinum',
    title: 'Pokemon Platinum Nuzlocke Guide | Nuzlify',
    description:
      'Complete Nuzlocke guide for Pokemon Platinum. Guaranteed encounters, gym leader teams, Elite Four strategies, starter analysis, and key encounter advice for your Gen 4 Sinnoh Nuzlocke run.',
    canonical: 'https://nuzlify.com/guides/platinum',
    ogType: 'article',
    ogImage: 'https://nuzlify.com/images/games/platinum.webp',
    jsonLd: [
      {
        '@context': 'https://schema.org',
        '@type': 'Article',
        headline: 'Pokemon Platinum Nuzlocke Guide',
        description: 'Complete Nuzlocke guide for Pokemon Platinum with guaranteed encounters, gym leader teams, strategies, and encounter tips.',
        datePublished: '2026-08-28',
        dateModified: '2026-12-29',
        author: { '@type': 'Organization', name: 'Nuzlify', url: 'https://nuzlify.com' },
        publisher: { '@type': 'Organization', name: 'Nuzlify', url: 'https://nuzlify.com' },
      },
      {
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: 'https://nuzlify.com/' },
          { '@type': 'ListItem', position: 2, name: 'Guides', item: 'https://nuzlify.com/guides' },
          { '@type': 'ListItem', position: 3, name: 'Pokemon Platinum Nuzlocke Guide', item: 'https://nuzlify.com/guides/platinum' },
        ],
      },
    ],
    staticContent: `
      <h1>Platinum Nuzlocke Guide</h1>
      <p>Complete Nuzlocke guide for Pokemon Platinum. Guaranteed encounters, gym leader teams, Elite Four strategies, starter analysis, and key encounter advice for your Gen 4 Sinnoh Nuzlocke run.</p>`,
  },
  {
    path: '/guides/heartgold-soulsilver',
    title: 'Pokemon HeartGold & SoulSilver Nuzlocke Guide | Nuzlify',
    description:
      'Complete Nuzlocke guide for Pokemon HeartGold & SoulSilver. Guaranteed encounters, gym leader teams, Elite Four strategies, key encounters, Kanto postgame, and Pkmn Trainer Red tips for your Gen 4 Johto Nuzlocke run.',
    canonical: 'https://nuzlify.com/guides/heartgold-soulsilver',
    ogType: 'article',
    ogImage: 'https://nuzlify.com/images/games/heartgold.webp',
    jsonLd: [
      {
        '@context': 'https://schema.org',
        '@type': 'Article',
        headline: 'Pokemon HeartGold & SoulSilver Nuzlocke Guide',
        description: 'Complete Nuzlocke guide for Pokemon HeartGold & SoulSilver with guaranteed encounters, gym leader teams, strategies, and encounter tips.',
        datePublished: '2026-08-28',
        dateModified: '2026-12-29',
        author: { '@type': 'Organization', name: 'Nuzlify', url: 'https://nuzlify.com' },
        publisher: { '@type': 'Organization', name: 'Nuzlify', url: 'https://nuzlify.com' },
      },
      {
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: 'https://nuzlify.com/' },
          { '@type': 'ListItem', position: 2, name: 'Guides', item: 'https://nuzlify.com/guides' },
          { '@type': 'ListItem', position: 3, name: 'Pokemon HeartGold & SoulSilver Nuzlocke Guide', item: 'https://nuzlify.com/guides/heartgold-soulsilver' },
        ],
      },
    ],
    staticContent: `
      <h1>HeartGold &amp; SoulSilver Nuzlocke Guide</h1>
      <p>Complete Nuzlocke guide for Pokemon HeartGold and SoulSilver. Guaranteed encounters, gym leader teams, Elite Four strategies, key encounters, Kanto postgame, and Pkmn Trainer Red tips for your Gen 4 Johto Nuzlocke run.</p>`,
  },
  {
    path: '/guides/black-white',
    title: 'Pokemon Black & White Nuzlocke Guide | Nuzlify',
    description:
      'Complete Nuzlocke guide for Pokemon Black & White. Guaranteed encounters, gym leader teams, N & Ghetsis strategies, starter analysis, and key encounter advice for your Gen 5 Unova Nuzlocke run.',
    canonical: 'https://nuzlify.com/guides/black-white',
    ogType: 'article',
    ogImage: 'https://nuzlify.com/images/games/black.webp',
    jsonLd: [
      {
        '@context': 'https://schema.org',
        '@type': 'Article',
        headline: 'Pokemon Black & White Nuzlocke Guide',
        description: 'Complete Nuzlocke guide for Pokemon Black & White with guaranteed encounters, gym leader teams, strategies, and encounter tips.',
        datePublished: '2026-08-28',
        dateModified: '2026-12-29',
        author: { '@type': 'Organization', name: 'Nuzlify', url: 'https://nuzlify.com' },
        publisher: { '@type': 'Organization', name: 'Nuzlify', url: 'https://nuzlify.com' },
      },
      {
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: 'https://nuzlify.com/' },
          { '@type': 'ListItem', position: 2, name: 'Guides', item: 'https://nuzlify.com/guides' },
          { '@type': 'ListItem', position: 3, name: 'Pokemon Black & White Nuzlocke Guide', item: 'https://nuzlify.com/guides/black-white' },
        ],
      },
    ],
    staticContent: `
      <h1>Black &amp; White Nuzlocke Guide</h1>
      <p>Complete Nuzlocke guide for Pokemon Black and White. Guaranteed encounters, gym leader teams, N and Ghetsis strategies, starter analysis, and key encounter advice for your Gen 5 Unova Nuzlocke run.</p>`,
  },
  {
    path: '/guides/black-2-white-2',
    title: 'Pokemon Black 2 & White 2 Nuzlocke Guide | Nuzlify',
    description:
      'Complete Nuzlocke guide for Pokemon Black 2 and White 2. Guaranteed encounters, gym leader teams, Elite Four strategies, starter recommendations, and key encounter tips for your BW2 Nuzlocke run.',
    canonical: 'https://nuzlify.com/guides/black-2-white-2',
    ogType: 'article',
    ogImage: 'https://nuzlify.com/images/games/black2.webp',
    jsonLd: [
      {
        '@context': 'https://schema.org',
        '@type': 'Article',
        headline: 'Pokemon Black 2 & White 2 Nuzlocke Guide',
        description: 'Complete Nuzlocke guide for Pokemon Black 2 and White 2 with guaranteed encounters, gym leader teams, strategies, and encounter tips.',
        datePublished: '2026-08-26',
        dateModified: '2026-12-29',
        author: { '@type': 'Organization', name: 'Nuzlify', url: 'https://nuzlify.com' },
        publisher: { '@type': 'Organization', name: 'Nuzlify', url: 'https://nuzlify.com' },
      },
      {
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: 'https://nuzlify.com/' },
          { '@type': 'ListItem', position: 2, name: 'Guides', item: 'https://nuzlify.com/guides' },
          { '@type': 'ListItem', position: 3, name: 'Pokemon Black 2 & White 2 Nuzlocke Guide', item: 'https://nuzlify.com/guides/black-2-white-2' },
        ],
      },
    ],
    staticContent: `
      <h1>Black 2 &amp; White 2 Nuzlocke Guide</h1>
      <p>Complete Nuzlocke guide for Pokemon Black 2 and White 2. Guaranteed encounters, gym leader teams, Elite Four strategies, starter recommendations, and key encounter tips for your BW2 Nuzlocke run.</p>`,
  },
  {
    path: '/guides/x-y',
    title: 'Pokemon X & Y Nuzlocke Guide | Nuzlify',
    description:
      'Complete Nuzlocke guide for Pokemon X & Y. Guaranteed encounters, gym leader teams, Elite Four strategies, Mega Evolution tips, Fairy type matchups, and key encounter advice for your Gen 6 Kalos Nuzlocke run.',
    canonical: 'https://nuzlify.com/guides/x-y',
    ogType: 'article',
    ogImage: 'https://nuzlify.com/images/games/x.webp',
    jsonLd: [
      {
        '@context': 'https://schema.org',
        '@type': 'Article',
        headline: 'Pokemon X & Y Nuzlocke Guide',
        description: 'Complete Nuzlocke guide for Pokemon X & Y with guaranteed encounters, gym leader teams, Mega Evolution strategies, and encounter tips.',
        datePublished: '2026-08-28',
        dateModified: '2026-12-29',
        author: { '@type': 'Organization', name: 'Nuzlify', url: 'https://nuzlify.com' },
        publisher: { '@type': 'Organization', name: 'Nuzlify', url: 'https://nuzlify.com' },
      },
      {
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: 'https://nuzlify.com/' },
          { '@type': 'ListItem', position: 2, name: 'Guides', item: 'https://nuzlify.com/guides' },
          { '@type': 'ListItem', position: 3, name: 'Pokemon X & Y Nuzlocke Guide', item: 'https://nuzlify.com/guides/x-y' },
        ],
      },
    ],
    staticContent: `
      <h1>X &amp; Y Nuzlocke Guide</h1>
      <p>Complete Nuzlocke guide for Pokemon X and Y. Guaranteed encounters, gym leader teams, Elite Four strategies, Mega Evolution tips, Fairy type matchups, and key encounter advice for your Gen 6 Kalos Nuzlocke run.</p>`,
  },
  {
    path: '/guides/omega-ruby-alpha-sapphire',
    title: 'Pokemon Omega Ruby & Alpha Sapphire Nuzlocke Guide | Nuzlify',
    description:
      'Complete Nuzlocke guide for Pokemon Omega Ruby & Alpha Sapphire. Guaranteed encounters, Mega Evolution strategies, gym leader teams, Elite Four tips, DexNav encounters, and key encounter advice for your Gen 6 Hoenn remake Nuzlocke run.',
    canonical: 'https://nuzlify.com/guides/omega-ruby-alpha-sapphire',
    ogType: 'article',
    ogImage: 'https://nuzlify.com/images/games/omega-ruby.webp',
    jsonLd: [
      {
        '@context': 'https://schema.org',
        '@type': 'Article',
        headline: 'Pokemon Omega Ruby & Alpha Sapphire Nuzlocke Guide',
        description: 'Complete Nuzlocke guide for Pokemon Omega Ruby & Alpha Sapphire with guaranteed encounters, gym leader teams, Mega Evolution strategies, and encounter tips.',
        datePublished: '2026-08-28',
        dateModified: '2026-12-29',
        author: { '@type': 'Organization', name: 'Nuzlify', url: 'https://nuzlify.com' },
        publisher: { '@type': 'Organization', name: 'Nuzlify', url: 'https://nuzlify.com' },
      },
      {
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: 'https://nuzlify.com/' },
          { '@type': 'ListItem', position: 2, name: 'Guides', item: 'https://nuzlify.com/guides' },
          { '@type': 'ListItem', position: 3, name: 'Pokemon Omega Ruby & Alpha Sapphire Nuzlocke Guide', item: 'https://nuzlify.com/guides/omega-ruby-alpha-sapphire' },
        ],
      },
    ],
    staticContent: `
      <h1>Omega Ruby &amp; Alpha Sapphire Nuzlocke Guide</h1>
      <p>Complete Nuzlocke guide for Pokemon Omega Ruby and Alpha Sapphire. Guaranteed encounters, Mega Evolution strategies, gym leader teams, Elite Four tips, DexNav encounters, and key encounter advice for your Gen 6 Hoenn remake Nuzlocke run.</p>`,
  },
  {
    path: '/guides/sun-moon',
    title: 'Pokemon Sun & Moon Nuzlocke Guide | Nuzlify',
    description:
      'Complete Nuzlocke guide for Pokemon Sun & Moon. Guaranteed encounters, Island Trial strategies, Totem Pokemon counters, Kahuna teams, Elite Four tips, Z-Move advice, and key encounters for your Gen 7 Alola Nuzlocke run.',
    canonical: 'https://nuzlify.com/guides/sun-moon',
    ogType: 'article',
    ogImage: 'https://nuzlify.com/images/games/sun.webp',
    jsonLd: [
      {
        '@context': 'https://schema.org',
        '@type': 'Article',
        headline: 'Pokemon Sun & Moon Nuzlocke Guide',
        description: 'Complete Nuzlocke guide for Pokemon Sun & Moon with guaranteed encounters, Totem Pokemon strategies, Island Kahuna teams, and encounter tips.',
        datePublished: '2026-08-28',
        dateModified: '2026-12-29',
        author: { '@type': 'Organization', name: 'Nuzlify', url: 'https://nuzlify.com' },
        publisher: { '@type': 'Organization', name: 'Nuzlify', url: 'https://nuzlify.com' },
      },
      {
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: 'https://nuzlify.com/' },
          { '@type': 'ListItem', position: 2, name: 'Guides', item: 'https://nuzlify.com/guides' },
          { '@type': 'ListItem', position: 3, name: 'Pokemon Sun & Moon Nuzlocke Guide', item: 'https://nuzlify.com/guides/sun-moon' },
        ],
      },
    ],
    staticContent: `
      <h1>Sun &amp; Moon Nuzlocke Guide</h1>
      <p>Complete Nuzlocke guide for Pokemon Sun and Moon. Guaranteed encounters, Island Trial strategies, Totem Pokemon counters, Kahuna teams, Elite Four tips, Z-Move advice, and key encounters for your Gen 7 Alola Nuzlocke run.</p>`,
  },
  {
    path: '/guides/ultra-sun-ultra-moon',
    title: 'Pokemon Ultra Sun & Ultra Moon Nuzlocke Guide | Nuzlify',
    description:
      'Complete Nuzlocke guide for Pokemon Ultra Sun & Ultra Moon. Guaranteed encounters, trial strategies, Totem Pokemon tips, Ultra Necrozma counter, Elite Four teams, and key encounter advice for your Gen 7 Alola Nuzlocke run.',
    canonical: 'https://nuzlify.com/guides/ultra-sun-ultra-moon',
    ogType: 'article',
    ogImage: 'https://nuzlify.com/images/games/ultra-sun.webp',
    jsonLd: [
      {
        '@context': 'https://schema.org',
        '@type': 'Article',
        headline: 'Pokemon Ultra Sun & Ultra Moon Nuzlocke Guide',
        description: 'Complete Nuzlocke guide for Pokemon Ultra Sun & Ultra Moon with guaranteed encounters, trial strategies, Ultra Necrozma tips, and encounter advice.',
        datePublished: '2026-08-28',
        dateModified: '2026-12-29',
        author: { '@type': 'Organization', name: 'Nuzlify', url: 'https://nuzlify.com' },
        publisher: { '@type': 'Organization', name: 'Nuzlify', url: 'https://nuzlify.com' },
      },
      {
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: 'https://nuzlify.com/' },
          { '@type': 'ListItem', position: 2, name: 'Guides', item: 'https://nuzlify.com/guides' },
          { '@type': 'ListItem', position: 3, name: 'Pokemon Ultra Sun & Ultra Moon Nuzlocke Guide', item: 'https://nuzlify.com/guides/ultra-sun-ultra-moon' },
        ],
      },
    ],
    staticContent: `
      <h1>Ultra Sun &amp; Ultra Moon Nuzlocke Guide</h1>
      <p>Complete Nuzlocke guide for Pokemon Ultra Sun and Ultra Moon. Guaranteed encounters, trial strategies, Totem Pokemon tips, Ultra Necrozma counter, Elite Four teams, and key encounter advice for your Gen 7 Alola Nuzlocke run.</p>`,
  },
  {
    path: '/guides/brilliant-diamond-shining-pearl',
    title: 'Pokemon Brilliant Diamond & Shining Pearl Nuzlocke Guide | Nuzlify',
    description:
      'Complete Nuzlocke guide for Pokemon Brilliant Diamond & Shining Pearl. Guaranteed encounters, gym leader teams, Elite Four strategies, Grand Underground tips, starter analysis, and key encounter advice for your BDSP Nuzlocke run.',
    canonical: 'https://nuzlify.com/guides/brilliant-diamond-shining-pearl',
    ogType: 'article',
    ogImage: 'https://nuzlify.com/images/games/brilliant-diamond.webp',
    jsonLd: [
      {
        '@context': 'https://schema.org',
        '@type': 'Article',
        headline: 'Pokemon Brilliant Diamond & Shining Pearl Nuzlocke Guide',
        description: 'Complete Nuzlocke guide for Pokemon Brilliant Diamond & Shining Pearl with guaranteed encounters, gym leader teams, strategies, and encounter tips.',
        datePublished: '2026-08-30',
        dateModified: '2026-12-29',
        author: { '@type': 'Organization', name: 'Nuzlify', url: 'https://nuzlify.com' },
        publisher: { '@type': 'Organization', name: 'Nuzlify', url: 'https://nuzlify.com' },
      },
      {
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: 'https://nuzlify.com/' },
          { '@type': 'ListItem', position: 2, name: 'Guides', item: 'https://nuzlify.com/guides' },
          { '@type': 'ListItem', position: 3, name: 'Pokemon Brilliant Diamond & Shining Pearl Nuzlocke Guide', item: 'https://nuzlify.com/guides/brilliant-diamond-shining-pearl' },
        ],
      },
    ],
    staticContent: `
      <h1>Brilliant Diamond &amp; Shining Pearl Nuzlocke Guide</h1>
      <p>Complete Nuzlocke guide for Pokemon Brilliant Diamond and Shining Pearl. Guaranteed encounters, gym leader teams, Elite Four strategies, Grand Underground tips, starter analysis, and key encounter advice for your BDSP Sinnoh Nuzlocke run.</p>`,
  },
  {
    path: '/guides/unbound',
    title: 'Pokemon Unbound Nuzlocke Guide | Nuzlify',
    description:
      'Complete Nuzlocke guide for Pokemon Unbound. Guaranteed encounters, gym leader teams for Difficult, Expert, and Insane difficulties, Elite Four strategies, starter analysis, and tips for surviving the Borrius region.',
    canonical: 'https://nuzlify.com/guides/unbound',
    ogType: 'article',
    ogImage: 'https://nuzlify.com/images/games/unbound.webp',
    jsonLd: [
      {
        '@context': 'https://schema.org',
        '@type': 'Article',
        headline: 'Pokemon Unbound Nuzlocke Guide',
        description: 'Complete Nuzlocke guide for Pokemon Unbound with guaranteed encounters, gym leader teams, difficulty breakdowns, and strategies.',
        datePublished: '2026-08-28',
        dateModified: '2026-12-29',
        author: { '@type': 'Organization', name: 'Nuzlify', url: 'https://nuzlify.com' },
        publisher: { '@type': 'Organization', name: 'Nuzlify', url: 'https://nuzlify.com' },
      },
      {
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: 'https://nuzlify.com/' },
          { '@type': 'ListItem', position: 2, name: 'Guides', item: 'https://nuzlify.com/guides' },
          { '@type': 'ListItem', position: 3, name: 'Pokemon Unbound Nuzlocke Guide', item: 'https://nuzlify.com/guides/unbound' },
        ],
      },
    ],
    staticContent: `
      <h1>Unbound Nuzlocke Guide</h1>
      <p>Complete Nuzlocke guide for Pokemon Unbound. Guaranteed encounters, gym leader teams for Difficult, Expert, and Insane difficulties, Elite Four strategies, starter analysis, and tips for surviving the Borrius region.</p>`,
  },
  {
    path: '/guides/radical-red',
    title: 'Pokemon Radical Red Nuzlocke Guide & Tracker | Nuzlify',
    description:
      'Guaranteed encounters for a Pokemon Radical Red Nuzlocke: which Pokemon you can be certain of with the dupes clause, and what to catch first.',
    canonical: 'https://nuzlify.com/guides/radical-red',
    ogType: 'article',
    ogImage: 'https://nuzlify.com/images/games/radical-red.webp',
    jsonLd: [
      {
        '@context': 'https://schema.org',
        '@type': 'Article',
        headline: 'Pokemon Radical Red Nuzlocke Guide',
        description: 'Guaranteed encounters for a Pokemon Radical Red Nuzlocke: which Pokemon you can be certain of with the dupes clause, and what to catch first.',
        datePublished: '2026-12-30',
        dateModified: '2026-12-30',
        author: { '@type': 'Organization', name: 'Nuzlify', url: 'https://nuzlify.com' },
        publisher: { '@type': 'Organization', name: 'Nuzlify', url: 'https://nuzlify.com' },
      },
      {
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: 'https://nuzlify.com/' },
          { '@type': 'ListItem', position: 2, name: 'Guides', item: 'https://nuzlify.com/guides' },
          { '@type': 'ListItem', position: 3, name: 'Pokemon Radical Red Nuzlocke Guide', item: 'https://nuzlify.com/guides/radical-red' },
        ],
      },
    ],
    staticContent: `
      <h1>Radical Red Nuzlocke Guide</h1>
      <p>Guaranteed encounters for a Pokemon Radical Red Nuzlocke: which Pokemon you can be certain of with the dupes clause, and what to catch first.</p>`,
  },
  {
    path: '/guides/heart-and-soul',
    title: 'Pokemon Heart & Soul Nuzlocke Guide | Nuzlify',
    description:
      'Complete Nuzlocke guide for Pokemon Heart & Soul, the HeartGold and SoulSilver remake on GBA. Guaranteed encounters, all 16 gym leader teams, Elite Four, Red, level caps, starter analysis, and Nuzlocke settings.',
    canonical: 'https://nuzlify.com/guides/heart-and-soul',
    ogType: 'article',
    ogImage: 'https://nuzlify.com/images/games/heart-and-soul.webp',
    jsonLd: [
      {
        '@context': 'https://schema.org',
        '@type': 'Article',
        headline: 'Pokemon Heart & Soul Nuzlocke Guide',
        description: 'Complete Nuzlocke guide for Pokemon Heart & Soul with guaranteed encounters, gym leader teams, level caps, and strategies.',
        datePublished: '2026-09-26',
        dateModified: '2026-12-29',
        author: { '@type': 'Organization', name: 'Nuzlify', url: 'https://nuzlify.com' },
        publisher: { '@type': 'Organization', name: 'Nuzlify', url: 'https://nuzlify.com' },
      },
      {
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: 'https://nuzlify.com/' },
          { '@type': 'ListItem', position: 2, name: 'Guides', item: 'https://nuzlify.com/guides' },
          { '@type': 'ListItem', position: 3, name: 'Pokemon Heart & Soul Nuzlocke Guide', item: 'https://nuzlify.com/guides/heart-and-soul' },
        ],
      },
    ],
    staticContent: `
      <h1>Heart &amp; Soul Nuzlocke Guide</h1>
      <p>Complete Nuzlocke guide for Pokemon Heart &amp; Soul, the HeartGold and SoulSilver remake on GBA. Guaranteed encounters, all 16 gym leader teams, Elite Four, Red, level caps, starter analysis, and Nuzlocke settings.</p>`,
  },
  {
    path: '/guides/renegade-platinum',
    title: 'Pokemon Renegade Platinum Nuzlocke Guide | Nuzlify',
    description:
      'Complete Nuzlocke guide for Pokemon Renegade Platinum. Guaranteed encounters, full gym leader, Elite Four, and Cynthia teams with held items, level caps, starter analysis, and Complete vs Classic type changes.',
    canonical: 'https://nuzlify.com/guides/renegade-platinum',
    ogType: 'article',
    ogImage: 'https://nuzlify.com/images/games/renegade-platinum.webp',
    jsonLd: [
      {
        '@context': 'https://schema.org',
        '@type': 'Article',
        headline: 'Pokemon Renegade Platinum Nuzlocke Guide',
        description: 'Complete Nuzlocke guide for Pokemon Renegade Platinum with guaranteed encounters, gym leader teams, level caps, and strategies.',
        datePublished: '2026-09-26',
        dateModified: '2026-12-29',
        author: { '@type': 'Organization', name: 'Nuzlify', url: 'https://nuzlify.com' },
        publisher: { '@type': 'Organization', name: 'Nuzlify', url: 'https://nuzlify.com' },
      },
      {
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: 'https://nuzlify.com/' },
          { '@type': 'ListItem', position: 2, name: 'Guides', item: 'https://nuzlify.com/guides' },
          { '@type': 'ListItem', position: 3, name: 'Pokemon Renegade Platinum Nuzlocke Guide', item: 'https://nuzlify.com/guides/renegade-platinum' },
        ],
      },
    ],
    staticContent: `
      <h1>Renegade Platinum Nuzlocke Guide</h1>
      <p>Complete Nuzlocke guide for Pokemon Renegade Platinum. Guaranteed encounters, full gym leader, Elite Four, and Cynthia teams with held items, level caps, starter analysis, and Complete vs Classic type changes.</p>`,
  },
  {
    path: '/guides/emerald-kaizo',
    title: 'Pokemon Emerald Kaizo Nuzlocke Guide | Nuzlify',
    description:
      'Complete Nuzlocke guide for Pokemon Emerald Kaizo. Guaranteed encounters, every gym leader, Elite Four, and Red team, level caps, AI behavior, starter analysis, and tips for surviving a Level 100 Elite Four.',
    canonical: 'https://nuzlify.com/guides/emerald-kaizo',
    ogType: 'article',
    ogImage: 'https://nuzlify.com/images/games/emerald-kaizo.webp',
    jsonLd: [
      {
        '@context': 'https://schema.org',
        '@type': 'Article',
        headline: 'Pokemon Emerald Kaizo Nuzlocke Guide',
        description: 'Complete Nuzlocke guide for Pokemon Emerald Kaizo with guaranteed encounters, boss teams, level caps, and strategies.',
        datePublished: '2026-09-26',
        dateModified: '2026-12-29',
        author: { '@type': 'Organization', name: 'Nuzlify', url: 'https://nuzlify.com' },
        publisher: { '@type': 'Organization', name: 'Nuzlify', url: 'https://nuzlify.com' },
      },
      {
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: 'https://nuzlify.com/' },
          { '@type': 'ListItem', position: 2, name: 'Guides', item: 'https://nuzlify.com/guides' },
          { '@type': 'ListItem', position: 3, name: 'Pokemon Emerald Kaizo Nuzlocke Guide', item: 'https://nuzlify.com/guides/emerald-kaizo' },
        ],
      },
    ],
    staticContent: `
      <h1>Emerald Kaizo Nuzlocke Guide</h1>
      <p>Complete Nuzlocke guide for Pokemon Emerald Kaizo. Guaranteed encounters, every gym leader, Elite Four, and Red team, level caps, AI behavior, starter analysis, and tips for surviving a Level 100 Elite Four.</p>`,
  },
  {
    path: '/guides/run-and-bun',
    title: 'Pokemon Run & Bun Nuzlocke Guide & Tracker | Nuzlify',
    description:
      'Complete Nuzlocke guide and tracker for Pokemon Run & Bun. Guaranteed encounters, every gym leader, Elite Four and Champion Wallace team, the official level caps, Team Magma and Aqua bosses, key encounters, and starter analysis, plus a free Nuzlocke tracker with route encounters, trainer teams and a damage calculator.',
    canonical: 'https://nuzlify.com/guides/run-and-bun',
    ogType: 'article',
    ogImage: 'https://nuzlify.com/images/games/run-and-bun.webp',
    jsonLd: [
      {
        '@context': 'https://schema.org',
        '@type': 'Article',
        headline: 'Pokemon Run & Bun Nuzlocke Guide',
        description: 'Complete Nuzlocke guide for Pokemon Run & Bun with guaranteed encounters, boss teams, official level caps, and strategies.',
        datePublished: '2026-12-05',
        dateModified: '2026-12-29',
        author: { '@type': 'Organization', name: 'Nuzlify', url: 'https://nuzlify.com' },
        publisher: { '@type': 'Organization', name: 'Nuzlify', url: 'https://nuzlify.com' },
      },
      {
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: 'https://nuzlify.com/' },
          { '@type': 'ListItem', position: 2, name: 'Guides', item: 'https://nuzlify.com/guides' },
          { '@type': 'ListItem', position: 3, name: 'Pokemon Run & Bun Nuzlocke Guide', item: 'https://nuzlify.com/guides/run-and-bun' },
        ],
      },
    ],
    staticContent: `
      <h1>Run &amp; Bun Nuzlocke Guide</h1>
      <p>Complete Nuzlocke guide and tracker for Pokemon Run &amp; Bun. Guaranteed encounters, every gym leader, Elite Four and Champion Wallace team, the official level caps, Team Magma and Aqua bosses, key encounters, and starter analysis. <a href="/login">Track your Run &amp; Bun Nuzlocke on Nuzlify</a>.</p>`,
  },
  {
    path: '/guides/blaze-black-2-volt-white-2-redux',
    title: 'Pokemon Blaze Black 2 & Volt White 2 Redux Nuzlocke Guide | Nuzlify',
    description:
      'Complete Nuzlocke guide for Pokemon Blaze Black 2 and Volt White 2 Redux. Guaranteed encounters, gym leader teams for Easy, Normal, and Challenge modes, level caps, Elite Four strategies, and starter analysis.',
    canonical: 'https://nuzlify.com/guides/blaze-black-2-volt-white-2-redux',
    ogType: 'article',
    ogImage: 'https://nuzlify.com/images/games/blaze-black-2-redux.webp',
    jsonLd: [
      {
        '@context': 'https://schema.org',
        '@type': 'Article',
        headline: 'Pokemon Blaze Black 2 & Volt White 2 Redux Nuzlocke Guide',
        description: 'Complete Nuzlocke guide for Blaze Black 2 and Volt White 2 Redux with guaranteed encounters, gym leader teams per difficulty, level caps, and strategies.',
        datePublished: '2026-09-26',
        dateModified: '2026-12-29',
        author: { '@type': 'Organization', name: 'Nuzlify', url: 'https://nuzlify.com' },
        publisher: { '@type': 'Organization', name: 'Nuzlify', url: 'https://nuzlify.com' },
      },
      {
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: 'https://nuzlify.com/' },
          { '@type': 'ListItem', position: 2, name: 'Guides', item: 'https://nuzlify.com/guides' },
          { '@type': 'ListItem', position: 3, name: 'Pokemon Blaze Black 2 & Volt White 2 Redux Nuzlocke Guide', item: 'https://nuzlify.com/guides/blaze-black-2-volt-white-2-redux' },
        ],
      },
    ],
    staticContent: `
      <h1>Blaze Black 2 &amp; Volt White 2 Redux Nuzlocke Guide</h1>
      <p>Complete Nuzlocke guide for Pokemon Blaze Black 2 and Volt White 2 Redux. Guaranteed encounters, gym leader teams for Easy, Normal, and Challenge modes, level caps, Elite Four strategies, and starter analysis.</p>`,
  },
  {
    path: '/guides/sacred-gold-storm-silver',
    title: 'Pokemon Sacred Gold & Storm Silver Nuzlocke Guide & Tracker | Nuzlify',
    description:
      'Guaranteed encounters for a Pokemon Sacred Gold or Storm Silver Nuzlocke: which Pokemon you can be certain of with the dupes clause, and what to catch first.',
    canonical: 'https://nuzlify.com/guides/sacred-gold-storm-silver',
    ogType: 'article',
    ogImage: 'https://nuzlify.com/images/games/sacred-gold.webp',
    jsonLd: [
      {
        '@context': 'https://schema.org',
        '@type': 'Article',
        headline: 'Pokemon Sacred Gold & Storm Silver Nuzlocke Guide',
        description: 'Guaranteed encounters for a Pokemon Sacred Gold or Storm Silver Nuzlocke: which Pokemon you can be certain of with the dupes clause, and what to catch first.',
        datePublished: '2026-12-30',
        dateModified: '2026-12-30',
        author: { '@type': 'Organization', name: 'Nuzlify', url: 'https://nuzlify.com' },
        publisher: { '@type': 'Organization', name: 'Nuzlify', url: 'https://nuzlify.com' },
      },
      {
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: 'https://nuzlify.com/' },
          { '@type': 'ListItem', position: 2, name: 'Guides', item: 'https://nuzlify.com/guides' },
          { '@type': 'ListItem', position: 3, name: 'Pokemon Sacred Gold & Storm Silver Nuzlocke Guide', item: 'https://nuzlify.com/guides/sacred-gold-storm-silver' },
        ],
      },
    ],
    staticContent: `
      <h1>Sacred Gold &amp; Storm Silver Nuzlocke Guide</h1>
      <p>Guaranteed encounters for a Pokemon Sacred Gold or Storm Silver Nuzlocke: which Pokemon you can be certain of with the dupes clause, and what to catch first.</p>`,
  },
];

async function prerender() {
  const template = fs.readFileSync(path.join(DIST, 'index.html'), 'utf-8');
  let count = 0;

  // Guides rendered in full (src/ssr/guides.tsx) replace their short summaries.
  const guideHtml = await renderGuides(ROOT, path.join(ROOT, 'dist-ssr'));
  for (const route of routes) {
    if (guideHtml.has(route.path)) {
      const { html, facts } = guideHtml.get(route.path);
      route.staticContent = html;
      enrichGuideArticle(route);
      if (facts) addGuideEncounters(route, facts);
    }
  }

  for (const route of routes) {
    const html = applyRouteMeta(template, route);
    const outDir = path.join(DIST, route.path);
    fs.mkdirSync(outDir, { recursive: true });
    fs.writeFileSync(path.join(outDir, 'index.html'), html);
    count++;
  }

  // the public /maps pages, from the snapshot copied into dist by vite (public/map-data)
  const maps = loadSnapshots(path.join(DIST, 'map-data'));
  const mapRoutes = maps ? buildMapRoutes(maps.index, maps.snapshots) : [];
  const mapCount = writeRoutePages(DIST, template, mapRoutes);
  if (!maps) console.warn('No dist/map-data/index.json: skipped the /maps pages.');

  const notFound = applyRouteMeta(template, {
    title: 'Page Not Found | Nuzlify',
    description: 'The page you are looking for does not exist.',
    canonical: null,
    ogType: 'website',
    jsonLd: null,
    noindex: true,
    staticContent: `
      <h1>404</h1>
      <p>This page doesn't exist.</p>
      <a href="/">Back to Home</a>`,
  });
  fs.writeFileSync(path.join(DIST, '404.html'), notFound);

  // Markdown copies, the agent search index and llms.txt (served via middleware.ts)
  const agentCount = writeAgentFiles(DIST, [homeRoute(template), ...routes, ...mapRoutes]);

  console.log(
    `Prerendered ${count} public routes (${guideHtml.size} guides in full), ${mapCount} map pages, plus 404.html; ${agentCount} Markdown copies for agents.`,
  );
}

await prerender();
