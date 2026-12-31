import { useState } from 'react';
import { usePageMeta } from '../../hooks/usePageMeta';
import { buildGuideBreadcrumb } from './guideBreadcrumb';
import { useImportantTrainers } from '../../hooks/useTrainers';
import { nthTrainer, trainersNamed } from './guideTrainers';
import { StarterTypes, StarterVerdict } from './StarterBadges';
import { PublicNav } from '../../components/PublicNav';
import { AppFooter } from '../../components/AppFooter';
import { TrainerCard } from '../../components/TrainerCard';
import type { Trainer } from '../../types/trainer';
import { GuideRouteCard } from './GuideRouteCard';
import { TABLE_OF_CONTENTS, LEVEL_CAPS, capIn } from './radicalRedData';
import { GuaranteedEncounters } from './GuaranteedEncounters';
import { guaranteed } from './guaranteed/radical-red';
import { SpriteImg, SectionHeading, Tip, BackToTop, BackToGuides, Paragraph, StartNuzlockeButton, RelatedLinks } from './GuideComponents';

const DIFFICULTIES = ['Normal', 'Hardcore'] as const;
type Difficulty = typeof DIFFICULTIES[number];

export function RadicalRedGuidePage() {
  const [difficulty, setDifficulty] = useState<Difficulty>('Normal');

  usePageMeta({
    title: 'Pokemon Radical Red Nuzlocke Guide | Nuzlify',
    description:
      'Nuzlocke guide for Pokemon Radical Red 4.1. Guaranteed encounters, every gym leader team in Normal and Hardcore mode, level caps, Team Rocket, the Elite Four, starters and key encounters.',
    canonical: 'https://nuzlify.com/guides/radical-red',
    ogImage: 'https://nuzlify.com/images/games/radical-red.webp',
    jsonLd: [
      {
        '@context': 'https://schema.org',
        '@type': 'Article',
        headline: 'Pokemon Radical Red Nuzlocke Guide',
        description: 'Nuzlocke guide for Pokemon Radical Red with guaranteed encounters, Normal and Hardcore teams, level caps and strategies.',
        datePublished: '2026-12-30',
        dateModified: '2026-12-30',
        author: {
          '@type': 'Organization',
          name: 'Nuzlify',
          url: 'https://nuzlify.com',
        },
        publisher: {
          '@type': 'Organization',
          name: 'Nuzlify',
          url: 'https://nuzlify.com',
        },
      },
      buildGuideBreadcrumb('Pokemon Radical Red Nuzlocke Guide', 'radical-red'),
    ],
  });

  const { data: trainers, isLoading } = useImportantTrainers('radical-red', difficulty);

  /** The first fight against a leader; rematches share the name. */
  const fight = (name: string): Trainer[] => [nthTrainer(trainers, name)].filter((t) => t !== null);
  const capOf = (trainerName: string): string | undefined => {
    const cap = LEVEL_CAPS.find((c) => c.trainer_name === trainerName);
    return cap && String(capIn(cap, difficulty));
  };

  return (
    <div style={{ backgroundColor: 'var(--color-bg-light)', minHeight: '100vh' }}>
      <PublicNav />
      <BackToGuides />

      {/* Hero */}
      <section style={{
        textAlign: 'center',
        padding: '48px 24px 32px',
        maxWidth: '800px',
        margin: '0 auto',
      }}>
        <div style={{ display: 'flex', justifyContent: 'center', gap: '16px', marginBottom: '20px' }}>
          <img
            src="/images/games/radical-red.webp"
            alt="Pokemon Radical Red cover art"
            style={{
              width: '180px',
              height: 'auto',
              borderRadius: 'var(--radius-lg)',
              boxShadow: 'var(--shadow-lg)',
            }}
          />
        </div>
        <h1 style={{
          fontFamily: 'var(--font-pokemon)',
          fontSize: '1rem',
          color: 'var(--color-text-primary)',
          marginBottom: '12px',
          lineHeight: 1.6,
        }}>
          Pokemon Radical Red<br />Nuzlocke Guide
        </h1>
      </section>

      {/* Main content */}
      <main style={{
        maxWidth: '800px',
        margin: '0 auto',
        padding: '0 24px 64px',
      }}>
        <article>
        <label className="card" style={{ padding: '12px 16px', marginBottom: '16px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px', fontSize: '0.85rem', fontWeight: 700, color: 'var(--color-text-primary)' }}>
          Difficulty
          <select
            className="input"
            value={difficulty}
            onChange={(e) => setDifficulty(e.target.value as Difficulty)}
            style={{ width: 'auto', minWidth: '140px' }}
          >
            {DIFFICULTIES.map((d) => (
              <option key={d} value={d}>{d}</option>
            ))}
          </select>
        </label>

        {/* Table of Contents */}
        <nav
          className="card"
          style={{ marginBottom: '32px', padding: '16px 20px' }}
        >
          <div style={{
            fontFamily: 'var(--font-pokemon)',
            fontSize: '0.65rem',
            color: 'var(--color-text-secondary)',
            marginBottom: '10px',
            textTransform: 'uppercase',
          }}>
            Contents
          </div>
          <ol style={{
            margin: 0,
            paddingLeft: '20px',
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))',
            gap: '4px 16px',
          }}>
            {TABLE_OF_CONTENTS.map((s) => (
              <li key={s.id}>
                <a
                  href={`#${s.id}`}
                  style={{
                    color: 'var(--color-pokemon-primary)',
                    textDecoration: 'none',
                    fontSize: '0.85rem',
                    lineHeight: 1.8,
                  }}
                >
                  {s.title}
                </a>
              </li>
            ))}
          </ol>
        </nav>

        {isLoading && (
          <div style={{ textAlign: 'center', padding: '40px 0', color: 'var(--color-text-secondary)' }}>
            Loading trainer data...
          </div>
        )}

        <StartNuzlockeButton gameVersion="radical-red" />
        <SectionHeading id="overview" title="Overview" />
        <Paragraph>
          Pokemon Radical Red is a FireRed hack by soupercell. You still cross Kanto and take on eight gyms, but the teams are competitive, wild Pokemon come from every generation, and many species have new stats, types, abilities and evolution levels. This guide is for version 4.1.
        </Paragraph>
        <Paragraph>
          Because so much changes, don't rely on what you know from other games. When you track a Radical Red run on Nuzlify, the Pokemon pages and the damage calculator use the hack's own stats, abilities and moves.
        </Paragraph>
        <Paragraph>
          The gym order is different too. Sabrina comes before Koga, and Clair runs the Viridian City Gym in place of Giovanni.
        </Paragraph>
        <SectionHeading id="difficulty" title="Normal and Hardcore" />
        <Paragraph>
          Both modes have the same map, wild Pokemon and order of fights. Most trainers have a different team in Hardcore. Use the Difficulty menu at the top of this page to switch every team and level cap below.
        </Paragraph>
        <Tip><strong>Normal:</strong> Most early bosses have no field effect, and their teams are smaller. The first four level caps are one or two levels lower than in Hardcore.</Tip>
        <Tip><strong>Hardcore:</strong> Most bosses have a permanent effect, such as Brock's sandstorm or Sabrina's Trick Room, and nothing you do ends it. It's listed on each trainer card. Omniboosting moves don't boost your stats, and items like Weakness Policy, Throat Spray and Air Balloon can't be obtained.</Tip>
        <SectionHeading id="level-caps" title="Level Caps" />
        <Paragraph>
          Each cap is the level you can reach before that fight. They are the {difficulty} caps.
        </Paragraph>
        <Tip><strong>Many bosses scale with you.</strong> Gym Leaders have fixed levels when you fight them for the badge, but their rematches and many other important trainers go by the highest level on your team. For those trainers, this guide shows the levels for a team at the cap. If your highest level is lower, theirs will be too. In a run, the Trainers page and damage calculator work out the levels for your own team.</Tip>
        <div className="card" style={{ padding: '12px 16px', margin: '16px 0', overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.85rem', color: 'var(--color-text-primary)' }}>
            <thead>
              <tr>
                <th style={{ textAlign: 'left', padding: '4px 8px' }}>Boss</th>
                <th style={{ textAlign: 'right', padding: '4px 8px' }}>Cap</th>
              </tr>
            </thead>
            <tbody>
              {LEVEL_CAPS.map((cap) => (
                <tr key={cap.boss}>
                  <td style={{ padding: '4px 8px' }}>{cap.boss}</td>
                  <td style={{ textAlign: 'right', padding: '4px 8px', fontWeight: 700 }}>{capIn(cap, difficulty)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <SectionHeading id="starters" title="Starter Selection" />
        <Paragraph>
          Professor Oak offers all 27 Grass, Fire and Water starters from Bulbasaur to Quaxly, at Level 5. Your rival takes the Kanto starter that beats yours: Charmander against a Grass starter, Squirtle against a Fire starter and Bulbasaur against a Water starter. These three show what each type offers.
        </Paragraph>
        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))',
          gap: '12px',
          margin: '16px 0',
        }}>
          <div className="card" style={{ padding: '14px', textAlign: 'center' }}>
            <SpriteImg name="Mudkip" pokeId={258} size={64} />
            <div style={{ fontWeight: 700, fontSize: '0.9rem', color: 'var(--color-text-primary)', margin: '6px 0 4px' }}>Mudkip</div>
            <StarterTypes types={['Water', 'Ground']} />
            <StarterVerdict verdict="Recommended" />
            <p style={{ fontSize: '0.82rem', color: 'var(--color-text-secondary)', lineHeight: 1.5, margin: 0 }}>
              Marshtomp evolves at Level 16, too late for Brock's Normal cap of 15, but Water moves already hit his Rock types. As a Water and Ground type it is immune to Lt. Surge's Electric moves. Grass moves do 4x damage to it, so keep it away from Erika.
            </p>
          </div>
          <div className="card" style={{ padding: '14px', textAlign: 'center' }}>
            <SpriteImg name="Turtwig" pokeId={387} size={64} />
            <div style={{ fontWeight: 700, fontSize: '0.9rem', color: 'var(--color-text-primary)', margin: '6px 0 4px' }}>Turtwig</div>
            <StarterTypes types={['Grass', 'Ground']} />
            <StarterVerdict verdict="Strong" />
            <p style={{ fontSize: '0.82rem', color: 'var(--color-text-secondary)', lineHeight: 1.5, margin: 0 }}>
              Grass moves work on Brock's Rock types and most of Misty's team. Torterra gains the Ground type at Level 36, which is the Hardcore cap for Lt. Surge. In Normal the cap is 34, so you face him with Grotle.
            </p>
          </div>
          <div className="card" style={{ padding: '14px', textAlign: 'center' }}>
            <SpriteImg name="Chimchar" pokeId={390} size={64} />
            <div style={{ fontWeight: 700, fontSize: '0.9rem', color: 'var(--color-text-primary)', margin: '6px 0 4px' }}>Chimchar</div>
            <StarterTypes types={['Fire', 'Fighting']} />
            <StarterVerdict verdict="Solid" />
            <p style={{ fontSize: '0.82rem', color: 'var(--color-text-secondary)', lineHeight: 1.5, margin: 0 }}>
              Monferno evolves at Level 16, so in Normal you fight Brock with a pure Fire type that is weak to Rock. It improves for Erika, whose Grass types and Hardcore Kartana are weak to Fire.
            </p>
          </div>
        </div>

        <GuaranteedEncounters data={guaranteed} slug="radical-red">
          <Paragraph>
            You get the Old Rod in Viridian City, the Good Rod in Vermilion City, the Super Rod in Fuchsia City and Surf in the Safari Zone. You can finish the Arrokuda setup before you face Erika, well before Surf. You can also buy a Magikarp at the Route 4 Pokemon Center. Do the setup catches in the order shown, because another order can miss.
          </Paragraph>
        </GuaranteedEncounters>

        <SectionHeading id="gym-1" title="Gym 1: Brock" levelCap={capOf('Leader Brock')} />
        <Paragraph>
          In Normal, Brock has Alolan Geodude, Varoom, Onix and Archen, and Onix and Archen heal with Berry Juice. In Hardcore he has six Pokemon in a permanent sandstorm, which also raises the Special Defense of his Rock types.
        </Paragraph>
        <Tip><strong>Key encounters:</strong> Azurill from the Old Rod in Viridian City becomes a Water and Fairy type once it evolves into Marill. Mankey on Route 22 and Meditite on Route 2 bring Fighting moves, and Diglett in Diglett's Cave brings Ground moves.</Tip>
        <Tip><strong>Key strategy:</strong> Varoom holds an Air Balloon, so hit it once before using Ground moves on it. In Hardcore, Lileep's Storm Drain absorbs Water moves and Hippopotas and Cacnea aren't Rock types, so don't bring only Water.</Tip>
        <GuideRouteCard routeName="viridian city" gameName="radical-red" generation={9} />
        <GuideRouteCard routeName="route 22" gameName="radical-red" generation={9} />
        <GuideRouteCard routeName="digletts cave b1f" gameName="radical-red" generation={9} />
        {fight('Leader Brock').map((t) => (
          <TrainerCard key={t.id} trainer={t} defaultExpanded hideActions movesLayout="2x2" />
        ))}

        <SectionHeading id="gym-2" title="Gym 2: Misty" levelCap={capOf('Leader Misty')} />
        <Paragraph>
          Misty's Normal team is Frogadier, Floatzel, Starmie and Clodsire. In Hardcore it rains for the whole fight, and Ludicolo and Mantine have Swift Swim, so they move at double Speed.
        </Paragraph>
        <Tip><strong>Key encounters:</strong> Oddish at night or Bellsprout by day on Route 4 for Grass moves, Yamper on Route 24 and Tadbulb on Route 25 for Electric moves, and Abra on Route 24 for Psychic moves.</Tip>
        <Tip><strong>Key strategy:</strong> Clodsire is Poison and Ground, and its Water Absorb heals it from Water moves. Electric moves do nothing to it and Grass moves are only neutral. Hit it with Ground or Psychic moves. In Hardcore, Psychic moves also do 4x damage to Toxicroak.</Tip>
        <GuideRouteCard routeName="route 4" gameName="radical-red" generation={9} />
        <GuideRouteCard routeName="route 24" gameName="radical-red" generation={9} />
        <GuideRouteCard routeName="route 25" gameName="radical-red" generation={9} />
        {fight('Leader Misty').map((t) => (
          <TrainerCard key={t.id} trainer={t} defaultExpanded hideActions movesLayout="2x2" />
        ))}

        <SectionHeading id="gym-3" title="Gym 3: Lt. Surge" levelCap={capOf('Leader Lt. Surge')} />
        <Paragraph>
          Surge has Pincurchin, Vikavolt, Bellibolt, Pawmot and Mega Manectric in Normal. In Hardcore, Electric Terrain is permanent, and he brings Rotom-Frost with an Icium Z, Alolan Raichu with Surge Surfer and Mega Ampharos.
        </Paragraph>
        <Tip><strong>Key encounters:</strong> Diglett in Diglett's Cave, Drilbur in Mt. Moon B2F and Wooper on Route 21 by day are all immune to Electric moves. Diglett evolves at Level 22 and Drilbur at Level 31, both under the cap.</Tip>
        <Tip><strong>Key strategy:</strong> Ground types don't answer everything. Vikavolt and Rotom-Frost have Levitate, and Rotom-Frost's Ice moves hit Ground types super effectively. Bring a Fire or Rock type for those two.</Tip>
        <GuideRouteCard routeName="mt moon b2f" gameName="radical-red" generation={9} />
        <GuideRouteCard routeName="route 11" gameName="radical-red" generation={9} />
        {fight('Leader Lt. Surge').map((t) => (
          <TrainerCard key={t.id} trainer={t} defaultExpanded hideActions movesLayout="2x2" />
        ))}

        <SectionHeading id="gym-4" title="Gym 4: Erika" levelCap={capOf('Leader Erika')} />
        <Paragraph>
          Erika's Normal team is all Grass types, led by Rillaboom's Grassy Surge and finished by Mega Venusaur. Her Hardcore team only shares the terrain: Ogerpon-Cornerstone, Hawlucha, Mega Sceptile, Toxtricity, Galarian Slowbro and Kartana, in permanent Grassy Terrain.
        </Paragraph>
        <Tip><strong>Key encounters:</strong> Fletchling on Route 3 turns into the Fire and Flying type Fletchinder at Level 17 and Talonflame at Level 35. Growlithe on Route 5 by day and Charcadet on Route 24 are other Fire types.</Tip>
        <Tip><strong>Key strategy:</strong> Fire moves do 4x damage to Kartana. Grassy Terrain halves Earthquake and heals grounded Pokemon every turn, so don't count on slow chip damage. In Hardcore, Hawlucha's Unburden doubles its Speed as soon as its Grassy Seed is used.</Tip>
        <GuideRouteCard routeName="route 3" gameName="radical-red" generation={9} />
        <GuideRouteCard routeName="route 5" gameName="radical-red" generation={9} />
        {fight('Leader Erika').map((t) => (
          <TrainerCard key={t.id} trainer={t} defaultExpanded hideActions movesLayout="2x2" />
        ))}

        <SectionHeading id="gym-5" title="Gym 5: Sabrina" levelCap={capOf('Leader Sabrina')} />
        <Paragraph>
          Sabrina's gym is a Double Battle in both modes. In Normal, Indeedee sets Psychic Terrain. In Hardcore, Trick Room is permanent, so the slowest Pokemon moves first: Tapu Fini, Mega Camerupt, Glastrier, Magearna, Iron Hands and Jellicent.
        </Paragraph>
        <Tip><strong>Key encounters:</strong> Aron in Rock Tunnel 1F resists Psychic and Fairy moves. Pawniard in Mt. Moon B2F is immune to Psychic moves. Both are slow enough to be useful in Hardcore's Trick Room.</Tip>
        <Tip><strong>Key strategy:</strong> Plan both slots together. In Normal, Psychic Terrain stops priority moves against grounded Pokemon. In Hardcore, bring your slowest strong attackers. Ground moves hit Mega Camerupt, Magearna and Iron Hands, and Water moves do 4x damage to Mega Camerupt.</Tip>
        <GuideRouteCard routeName="rock tunnel 1f" gameName="radical-red" generation={9} />
        {fight('Leader Sabrina').map((t) => (
          <TrainerCard key={t.id} trainer={t} defaultExpanded hideActions movesLayout="2x2" />
        ))}

        <SectionHeading id="gym-6" title="Gym 6: Koga" levelCap={capOf('Leader Koga')} />
        <Paragraph>
          Koga's team isn't built around Poison types. It's fast and hits hard: Swellow, Accelgor, Greninja, Drapion, Iron Valiant and Toxtricity in Normal. In Hardcore his side has a permanent Tailwind, which doubles its Speed, for Tapu Lele, Hoopa Unbound, Krookodile, Chi-Yu, Nidoking and Toxtricity.
        </Paragraph>
        <Tip><strong>Key encounters:</strong> Skarmory on Route 17 and Klefki in the northern Safari Zone are Steel types, so Poison moves can't hurt them.</Tip>
        <Tip><strong>Key strategy:</strong> You won't outspeed him in Hardcore. Use bulky Pokemon that survive a hit, or priority moves, though Tapu Lele's Psychic Terrain blocks priority moves against grounded Pokemon until it runs out.</Tip>
        <GuideRouteCard routeName="route 17" gameName="radical-red" generation={9} />
        <GuideRouteCard routeName="safari zone north" gameName="radical-red" generation={9} />
        {fight('Leader Koga').map((t) => (
          <TrainerCard key={t.id} trainer={t} defaultExpanded hideActions movesLayout="2x2" />
        ))}

        <SectionHeading id="gym-7" title="Gym 7: Blaine" levelCap={capOf('Leader Blaine')} />
        <Paragraph>
          Normal has permanent sun and ends with Mega Charizard Y. Hardcore has permanent Desolate Land, in which damaging Water moves fail completely, and a team of Sandy Shocks, Great Tusk, Walking Wake, Venusaur, Ho-Oh and Mega Charizard X.
        </Paragraph>
        <Tip><strong>Key encounters:</strong> Rock moves do 4x damage to Ho-Oh and Mega Charizard Y. Rhyhorn on Route 16 learns them and takes little from Fire moves. Kabuto on Route 18 by day and Omanyte there at night are Rock types too.</Tip>
        <Tip><strong>Key strategy:</strong> Leave Water attackers at home, above all in Hardcore. Ho-Oh's Phoenix Down revives it at half HP the first time it faints, so save enough PP and health to beat it twice.</Tip>
        <GuideRouteCard routeName="route 16" gameName="radical-red" generation={9} />
        <GuideRouteCard routeName="route 18" gameName="radical-red" generation={9} />
        {fight('Leader Blaine').map((t) => (
          <TrainerCard key={t.id} trainer={t} defaultExpanded hideActions movesLayout="2x2" />
        ))}

        <SectionHeading id="gym-8" title="Gym 8: Clair" levelCap={capOf('Leader Clair')} />
        <Paragraph>
          Clair is the last gym leader. Her Normal team is Aerodactyl, Roaring Moon, Dragonite, Magearna, Gouging Fire and Naganadel. In Hardcore you can't use Fairy types or remove entry hazards, and she has Necrozma with an Ultranecrozium Z and Eternatus.
        </Paragraph>
        <Tip><strong>Key encounters:</strong> Swinub in the Seafoam Islands by day and Snover on Route 18 bring Ice moves, which do 4x damage to Dragonite. They are your main answer to her Dragon types in Hardcore.</Tip>
        <Tip><strong>Key strategy:</strong> In Normal, a Fairy type is immune to Dragon moves and does 4x damage to Roaring Moon. In Hardcore, plan to take hazard damage on every switch, and attack Shuckle early to limit what it sets up.</Tip>
        <GuideRouteCard routeName="seafoam islands 1f" gameName="radical-red" generation={9} />
        <GuideRouteCard routeName="route 18" gameName="radical-red" generation={9} />
        {fight('Leader Clair').map((t) => (
          <TrainerCard key={t.id} trainer={t} defaultExpanded hideActions movesLayout="2x2" />
        ))}

        <SectionHeading id="rocket" title="Team Rocket" />
        <Paragraph>
          Archer is the first real test after Brock. You fight Giovanni at the Rocket Hideout, Silph Co. and Cerulean Cave, and each fight has its own level cap. At Silph Co. you beat Ariana and Archer with Brendan as your partner, then go straight on to Giovanni.
        </Paragraph>
        <Tip><strong>Catch before this fight:</strong> Diglett in Diglett's Cave for Archer in Mt. Moon. Ground moves do 4x damage to Glimmet once its Shuca Berry is gone. For Giovanni at the Rocket Hideout, remember that Orthworm's Earth Eater heals it from Ground moves.</Tip>
        <Tip><strong>Cerulean Cave:</strong> Lance is your partner in the last Giovanni fight. Mewtwo Mega Evolves after it faints for the first time, so keep something healthy for the second half.</Tip>
        {trainersNamed(trainers, 'Rocket Admin Archer').map((t) => (
          <TrainerCard key={t.id} trainer={t} hideActions movesLayout="2x2" />
        ))}
        {trainersNamed(trainers, 'Boss Giovanni').map((t) => (
          <TrainerCard key={t.id} trainer={t} hideActions movesLayout="2x2" />
        ))}

        <SectionHeading id="rival" title="Rival, Brendan and May" />
        <Paragraph>
          Blue's team depends on your starter. Each card says which starter it is for. Brendan fights you in Viridian Forest, on the S.S. Anne, in Fuchsia City and on Route 23, and May waits on Cinnabar Island.
        </Paragraph>
        <Tip><strong>Key strategy:</strong> Heal and reach the cap before Route 22, Cerulean City, Silph Co. 7F and Route 23. In Hardcore, May's field damages everything except Fire types each turn, and the field in Blue's last fight before the League depends on your starter.</Tip>
        {trainersNamed(trainers, 'Rival Blue').map((t) => (
          <TrainerCard key={t.id} trainer={t} hideActions movesLayout="2x2" />
        ))}
        {trainersNamed(trainers, 'PkMn Trainer Brendan').map((t) => (
          <TrainerCard key={t.id} trainer={t} hideActions movesLayout="2x2" />
        ))}
        {trainersNamed(trainers, 'PkMn Trainer May').map((t) => (
          <TrainerCard key={t.id} trainer={t} hideActions movesLayout="2x2" />
        ))}

        <SectionHeading id="elite-four" title="Elite Four & Champion" levelCap={capOf('Champion Blue')} />
        <Paragraph>
          Each Elite Four member has two possible teams, and Blue has three. Prepare for all of them.
        </Paragraph>
        <h3 style={{ fontFamily: 'var(--font-pokemon)', fontSize: '0.75rem', color: 'var(--color-text-primary)', marginTop: '24px' }}>
          Lorelei
        </h3>
        <Paragraph>
          A Double Battle, with either a rain team or a snow team. In Hardcore the rain is Primordial Sea, where damaging Fire moves fail.
        </Paragraph>
        <Tip><strong>Strategy:</strong> Bring an answer to both weathers. Grass and Electric moves work on most of the rain team, though Swampert is immune to Electric. Fire, Rock and Fighting moves suit the snow team.</Tip>
        {trainersNamed(trainers, 'Elite Four Lorelei').map((t) => (
          <TrainerCard key={t.id} trainer={t} hideActions movesLayout="2x2" />
        ))}
        <h3 style={{ fontFamily: 'var(--font-pokemon)', fontSize: '0.75rem', color: 'var(--color-text-primary)', marginTop: '24px' }}>
          Bruno
        </h3>
        <Paragraph>
          Bruno has Zacian and Iron Valiant on both teams. In Hardcore, permanent Misty Terrain halves Dragon damage to grounded Pokemon and stops status conditions.
        </Paragraph>
        <Tip><strong>Strategy:</strong> Poison and Steel moves hit Iron Valiant. Fire and Ground moves hit Zacian, which is Fairy and Steel with a Rusted Sword.</Tip>
        {trainersNamed(trainers, 'Elite Four Bruno').map((t) => (
          <TrainerCard key={t.id} trainer={t} hideActions movesLayout="2x2" />
        ))}
        <h3 style={{ fontFamily: 'var(--font-pokemon)', fontSize: '0.75rem', color: 'var(--color-text-primary)', marginTop: '24px' }}>
          Agatha
        </h3>
        <Paragraph>
          Agatha leans on Ghost and Dark types and uses very fast attackers. In Hardcore, permanent Psychic Terrain blocks priority moves against grounded Pokemon.
        </Paragraph>
        <Tip><strong>Strategy:</strong> Fairy moves hit her Dark types, but watch for Gholdengo in Normal: it is a Steel type and Good as Gold blocks status moves.</Tip>
        {trainersNamed(trainers, 'Elite Four Agatha').map((t) => (
          <TrainerCard key={t.id} trainer={t} hideActions movesLayout="2x2" />
        ))}
        <h3 style={{ fontFamily: 'var(--font-pokemon)', fontSize: '0.75rem', color: 'var(--color-text-primary)', marginTop: '24px' }}>
          Lance
        </h3>
        <Paragraph>
          Both teams have Melmetal, Dragonite and Dialga. In Hardcore, Glimmora sets hazards you can't remove, and the last Pokemon is Rayquaza.
        </Paragraph>
        <Tip><strong>Strategy:</strong> Break Dragonite's Multiscale with any damage before using your strongest move. Fighting and Ground moves are the way to hurt Dialga.</Tip>
        {trainersNamed(trainers, 'Elite Four Lance').map((t) => (
          <TrainerCard key={t.id} trainer={t} hideActions movesLayout="2x2" />
        ))}
        <h3 style={{ fontFamily: 'var(--font-pokemon)', fontSize: '0.75rem', color: 'var(--color-text-primary)', marginTop: '24px' }}>
          Champion Blue
        </h3>
        <Paragraph>
          Normal's teams end in a Ditto with a Choice Scarf that copies whatever you have out. Every Hardcore team has Eternatus and Arceus, along with Kyogre or Groudon.
        </Paragraph>
        <Tip><strong>Strategy:</strong> In Normal, leave a Pokemon you can handle on the field when Ditto comes in. In Hardcore, Kyogre and Groudon bring their own weather, so don't rely on Fire or Water moves alone.</Tip>
        {trainersNamed(trainers, 'Champion Blue').map((t) => (
          <TrainerCard key={t.id} trainer={t} hideActions movesLayout="2x2" />
        ))}

        <SectionHeading id="tips" title="Nuzlocke Tips" />
        <Tip><strong>Check the species page first.</strong> A Pokemon's stats, typing or abilities may not be what you remember.</Tip>
        <Tip><strong>Use the time of day.</strong> Many places have different Pokemon by day and night, so you can choose which list your encounter comes from.</Tip>
        <Tip><strong>Read the effect on the card.</strong> Fights with a special rule show it under the trainer's name, and it changes between Normal and Hardcore.</Tip>
        <Tip><strong>Trade evolutions use a Link Cable.</strong> You can buy it on the 4th floor of the Celadon Department Store.</Tip>
        <Tip><strong>Decide on raids before you start.</strong> Raid Dens give strong Pokemon, and which star levels you can fight depends on your badges. Agree on whether they count as encounters.</Tip>
        <Tip><strong>Caps are tight.</strong> Most regular trainers are within a few levels of the cap, so arrive at every new area with a full, healed team.</Tip>
        </article>
      </main>

      <RelatedLinks currentSlug="radical-red" />
      <AppFooter />
      <BackToTop />
    </div>
  );
}
