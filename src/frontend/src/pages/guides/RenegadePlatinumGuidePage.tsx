import { usePageMeta } from '../../hooks/usePageMeta';
import { buildGuideBreadcrumb } from './guideBreadcrumb';
import { useImportantTrainers } from '../../hooks/useTrainers';
import { nthTrainer } from './guideTrainers';
import { StarterTypes, StarterVerdict } from './StarterBadges';
import { PublicNav } from '../../components/PublicNav';
import { AppFooter } from '../../components/AppFooter';
import { TrainerCard } from '../../components/TrainerCard';
import type { Trainer } from '../../types/trainer';
import { GuideRouteCard } from './GuideRouteCard';
import { TABLE_OF_CONTENTS, LEVEL_CAPS } from './renegadePlatinumData';
import { GuaranteedEncounters } from './GuaranteedEncounters';
import { guaranteed } from './guaranteed/renegade-platinum';
import { SpriteImg, TypeBadgeInline, SectionHeading, Tip, BackToTop, BackToGuides, Paragraph, StartNuzlockeButton, RelatedLinks } from './GuideComponents';

const GAME = 'renegade-platinum';
// Renegade Platinum runs on Gen 7 (USUM) mechanics, so Fairy typings apply.
const GEN = 7;

export function RenegadePlatinumGuidePage() {
  usePageMeta({
    title: 'Pokemon Renegade Platinum Nuzlocke Guide | Nuzlify',
    description:
      'Complete Nuzlocke guide for Pokemon Renegade Platinum. Guaranteed encounters, full gym leader, Elite Four, and Cynthia teams with held items, level caps, starter analysis, and Complete vs Classic type changes.',
    canonical: 'https://nuzlify.com/guides/renegade-platinum',
    ogImage: 'https://nuzlify.com/images/games/renegade-platinum.webp',
    jsonLd: [
      {
        '@context': 'https://schema.org',
        '@type': 'Article',
        headline: 'Pokemon Renegade Platinum Nuzlocke Guide',
        description: 'Complete Nuzlocke guide for Pokemon Renegade Platinum with guaranteed encounters, gym leader teams, level caps, and strategies.',
        datePublished: '2026-09-26',
        dateModified: '2026-12-29',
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
      buildGuideBreadcrumb('Pokemon Renegade Platinum Nuzlocke Guide', 'renegade-platinum'),
    ],
  });

  const { data: trainers, isLoading } = useImportantTrainers(GAME);


  const findTrainer = (name: string, n = 1) => nthTrainer(trainers, name, n);

  const findAllTrainers = (name: string, location?: string): Trainer[] => {
    if (!trainers) return [];
    return trainers.filter(t => t.trainer_name === name && (!location || t.location === location));
  };

  const renderLeader = (name: string) => {
    const trainer = findTrainer(name);
    return trainer && <TrainerCard trainer={trainer} defaultExpanded hideActions movesLayout="2x2" />;
  };

  const renderAll = (name: string, location?: string, expandFirst = true) => (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      {findAllTrainers(name, location).map((trainer, i) => (
        <TrainerCard key={trainer.id} trainer={trainer} defaultExpanded={expandFirst && i === 0} hideActions movesLayout="2x2" />
      ))}
    </div>
  );

  const e4Heading = (title: string) => (
    <h3 style={{ fontFamily: 'var(--font-pokemon)', fontSize: '0.75rem', color: 'var(--color-text-primary)', marginTop: '24px' }}>
      {title}
    </h3>
  );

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
            src="/images/games/renegade-platinum.webp"
            alt="Pokemon Renegade Platinum cover art"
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
          Pokemon Renegade Platinum<br />Nuzlocke Guide
        </h1>
      </section>

      {/* Main content */}
      <main style={{
        maxWidth: '800px',
        margin: '0 auto',
        padding: '0 24px 64px',
      }}>
        <article>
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

        <StartNuzlockeButton gameVersion={GAME} />
        <SectionHeading id="overview" title="Overview" />
        <Paragraph>
          Pokemon Renegade Platinum is Drayano's hack of Pokemon Platinum. The story and region are unchanged, but trainer teams, level-up movesets and wild encounters are rebuilt, and later-generation moves are added.
        </Paragraph>
        <Paragraph>
          Gym Leaders bring six Pokemon with held items and set movesets, using Stealth Rock, weather and screens. The Elite Four reach the 70s, and each Elite Four member and Cynthia uses one of four teams.
        </Paragraph>
        <Paragraph>
          Natures show which stat they raise and lower, a Hidden Power teller is in the Jubilife Trainers' School, and eggs hatch almost immediately. Some trade evolutions now happen by level, such as Kadabra into Alakazam at Level 36.
        </Paragraph>
        <Tip>
          Level caps in this guide are the highest level on each boss's team.
        </Tip>

        <SectionHeading id="versions" title="Complete vs Classic" />
        <Paragraph>
          Renegade Platinum comes in two versions. Complete adds stat changes, new abilities and new typings. Classic is a smaller patch on top that removes those Complete-only changes. Trainer teams are the same in both.
        </Paragraph>
        <Paragraph>
          Some boss Pokemon have different types in Complete.
        </Paragraph>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: '8px', margin: '12px 0 16px' }}>
          {[
            ['Charizard', 'Fire', 'Dragon'],
            ['Ninetales', 'Fire', 'Fairy'],
            ['Ampharos', 'Electric', 'Dragon'],
            ['Luxray', 'Electric', 'Dark'],
            ['Electivire', 'Electric', 'Fighting'],
            ['Lopunny', 'Normal', 'Fighting'],
            ['Milotic', 'Water', 'Fairy'],
            ['Mismagius', 'Ghost', 'Fairy'],
            ['Flygon', 'Bug', 'Dragon'],
            ['Masquerain', 'Bug', 'Water'],
            ['Glalie', 'Ice', 'Rock'],
            ['Altaria', 'Dragon', 'Fairy'],
          ].map(([name, t1, t2]) => (
            <div key={name} className="card" style={{ padding: '8px 12px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
              <span style={{ fontSize: '0.82rem', fontWeight: 700, color: 'var(--color-text-primary)' }}>{name}</span>
              <span><TypeBadgeInline type={t1} /> <TypeBadgeInline type={t2} /></span>
            </div>
          ))}
        </div>
        <Tip>
          <strong>Complete typings:</strong> Fantina's and Cynthia's Mismagius are Ghost/Fairy, Cynthia's Milotic is Water/Fairy, Volkner's Luxray is Electric/Dark and his Electivire is Electric/Fighting, and one of Flint's teams has a Fire/Dragon Charizard. In Classic they keep their usual types.
        </Tip>

        <SectionHeading id="starters" title="Starter Selection" />
        <Paragraph>
          The Sinnoh starters keep their types. Barry takes the starter that beats yours.
        </Paragraph>
        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))',
          gap: '12px',
          margin: '16px 0',
        }}>
          <div className="card" style={{ padding: '14px', textAlign: 'center' }}>
            <SpriteImg name="Piplup" pokeId={393} size={64} />
            <div style={{ fontWeight: 700, fontSize: '0.9rem', color: 'var(--color-text-primary)', margin: '6px 0 4px' }}>Piplup</div>
            <StarterTypes types={['Water']} />
            <StarterVerdict verdict="Recommended" />
            <p style={{ fontSize: '0.82rem', color: 'var(--color-text-secondary)', lineHeight: 1.5, margin: 0 }}>
              Water handles Roark's all-Rock team, the first real wall. Empoleon's Water/Steel typing resists the Dazzling Gleam that Gardenia, Fantina, and Cynthia spread across their teams, and it resists Candice's Ice moves.
            </p>
          </div>
          <div className="card" style={{ padding: '14px', textAlign: 'center' }}>
            <SpriteImg name="Chimchar" pokeId={390} size={64} />
            <div style={{ fontWeight: 700, fontSize: '0.9rem', color: 'var(--color-text-primary)', margin: '6px 0 4px' }}>Chimchar</div>
            <StarterTypes types={['Fire']} />
            <StarterVerdict verdict="Strong" />
            <p style={{ fontSize: '0.82rem', color: 'var(--color-text-secondary)', lineHeight: 1.5, margin: 0 }}>
              Infernape hits Gardenia, Byron, and Candice super effectively and carries the late game. The catch is Roark: his six Rock types all punish a Fire starter, so you need a Water or Grass catch before Oreburgh.
            </p>
          </div>
          <div className="card" style={{ padding: '14px', textAlign: 'center' }}>
            <SpriteImg name="Turtwig" pokeId={387} size={64} />
            <div style={{ fontWeight: 700, fontSize: '0.9rem', color: 'var(--color-text-primary)', margin: '6px 0 4px' }}>Turtwig</div>
            <StarterTypes types={['Grass']} />
            <StarterVerdict verdict="Strong" />
            <p style={{ fontSize: '0.82rem', color: 'var(--color-text-secondary)', lineHeight: 1.5, margin: 0 }}>
              Great early game against Roark and a strong answer to Wake. Torterra's 4x Ice weakness is a real risk against Candice and Cyrus's Weavile, and Cyrus and Mars's later teams lead with Crobat.
            </p>
          </div>
        </div>

        <GuaranteedEncounters data={guaranteed} slug="renegade-platinum">
          <Tip>
            <strong>If you count floors separately:</strong> every rod in Mt. Coronet's basement pool (B1F) only catches Feebas, so that floor is a guaranteed Milotic with no setup. Use Repels on the way to the water. The table below has the longer setup for players who count Mt. Coronet as one area.
          </Tip>
        </GuaranteedEncounters>

        <SectionHeading id="gym-1" title="Gym 1: Roark (Rock)" badge="Coal Badge" levelCap={`${LEVEL_CAPS['gym-1']}`} />
        <Paragraph>
          Roark has six Pokemon. Nosepass, Bonsly and Onix all have Stealth Rock, and Nosepass and Onix have Sandstorm. Larvitar has Guts and a Flame Orb, Geodude has an Expert Belt with Fire Punch and Thunder Punch, and his ace is a Level 16 Cranidos with a Sitrus Berry.
        </Paragraph>
        <Tip><strong>Key strategy:</strong> Water, Grass and Fighting moves hit his whole team super effectively. Stealth Rock damages each Pokemon you switch in, so lead with something that hits hard right away.</Tip>
        <GuideRouteCard routeName="route 202" gameName={GAME} generation={GEN} />
        <GuideRouteCard routeName="route 204 south" gameName={GAME} generation={GEN} />
        <GuideRouteCard routeName="route 203" gameName={GAME} generation={GEN} />
        <GuideRouteCard routeName="oreburgh gate 1f" gameName={GAME} generation={GEN} />
        <GuideRouteCard routeName="oreburgh mine 1f" gameName={GAME} generation={GEN} />
        {renderLeader('Gym Leader Roark')}

        <SectionHeading id="gym-2" title="Gym 2: Gardenia (Grass)" badge="Forest Badge" levelCap={`${LEVEL_CAPS['gym-2']}`} />
        <Paragraph>
          Breloom has Technician, a Muscle Band, Spore and Mach Punch. Cherrim has Sunny Day, Weather Ball and a Focus Sash. Bellossom and Roserade have Dazzling Gleam, and Tangela has Shock Wave and Ancient Power.
        </Paragraph>
        <Tip><strong>Key strategy:</strong> Fire and Flying moves hit her whole team super effectively and do 4x to Breloom. Grass types are immune to Breloom's Spore, and a Chesto or Lum Berry also protects against it.</Tip>
        <GuideRouteCard routeName="route 204 north" gameName={GAME} generation={GEN} />
        <GuideRouteCard routeName="floaroma meadow" gameName={GAME} generation={GEN} />
        <GuideRouteCard routeName="valley windworks" gameName={GAME} generation={GEN} />
        <GuideRouteCard routeName="route 205 south" gameName={GAME} generation={GEN} />
        <GuideRouteCard routeName="eterna forest" gameName={GAME} generation={GEN} />
        {renderLeader('Gym Leader Gardenia')}

        <SectionHeading id="gym-3" title="Gym 3: Fantina (Ghost)" badge="Relic Badge" levelCap={`${LEVEL_CAPS['gym-3']}`} />
        <Paragraph>
          Dusclops, Banette, Spiritomb and Gengar all have Will-O-Wisp, which halves a burned Pokemon's physical damage. Drifblim can pass Calm Mind boosts with Baton Pass, and the ace, a Level 33 Mismagius, has Calm Mind and Power Gem. Elite Four Aaron also battles you at the Hearthome City west gate with a Level 31 to 32 team.
        </Paragraph>
        <Tip><strong>Key strategy:</strong> Dark moves hit most of her team super effectively, but only do neutral damage to Spiritomb (Ghost/Dark) and to the Ghost/Fairy Mismagius in Complete. Special attackers don't lose damage to burns, and Normal types are immune to Ghost moves.</Tip>
        <GuideRouteCard routeName="route 206" gameName={GAME} generation={GEN} />
        <GuideRouteCard routeName="wayward cave" gameName={GAME} generation={GEN} />
        <GuideRouteCard routeName="route 207" gameName={GAME} generation={GEN} />
        <GuideRouteCard routeName="route 208" gameName={GAME} generation={GEN} />
        {renderLeader('Gym Leader Fantina')}
        {e4Heading('Elite Four Aaron, Hearthome Gate')}
        {renderAll('Elite Four Aaron', undefined, false)}

        <SectionHeading id="gym-4" title="Gym 4: Maylene (Fighting)" badge="Cobble Badge" levelCap={`${LEVEL_CAPS['gym-4']}`} />
        <Paragraph>
          Medicham has Pure Power, Machamp has Guts and a Toxic Orb, and Infernape has a Life Orb and Mach Punch. Gallade sets up Reflect and Light Screen. Her ace, a Level 39 Lucario, has Adaptability, a Focus Sash, Aura Sphere, Flash Cannon and Dark Pulse.
        </Paragraph>
        <Tip><strong>Key strategy:</strong> Flying, Psychic and Fairy moves hit most of her team, but Lucario (Steel/Fighting) takes neutral damage from all three, so use Fire, Fighting or Ground moves on it. Burning or paralyzing Machamp triggers Guts. Break Lucario's Focus Sash with a weak hit before using your best attacker.</Tip>
        <GuideRouteCard routeName="route 209" gameName={GAME} generation={GEN} />
        <GuideRouteCard routeName="lost tower" gameName={GAME} generation={GEN} />
        <GuideRouteCard routeName="solaceon ruins" gameName={GAME} generation={GEN} />
        <GuideRouteCard routeName="route 210 south" gameName={GAME} generation={GEN} />
        <GuideRouteCard routeName="route 215" gameName={GAME} generation={GEN} />
        {renderLeader('Gym Leader Maylene')}

        <SectionHeading id="gym-5" title="Gym 5: Wake (Water)" badge="Fen Badge" levelCap={`${LEVEL_CAPS['gym-5']}`} />
        <Paragraph>
          Ludicolo and Floatzel have Swift Swim and a Life Orb, Sharpedo has Speed Boost and a Focus Sash, and Gyarados has Dragon Dance. Quagsire and Poliwrath have Water Absorb. Barry battles you in Pastoria before this gym, with Pokemon up to Level 42.
        </Paragraph>
        <Tip><strong>Key strategy:</strong> Electric and Grass moves hit most of his team, but Quagsire is immune to Electric and holds a Rindo Berry against Grass. Ludicolo (Water/Grass) takes 4x-resisted damage from Grass and neutral from Electric, so use Flying or Poison moves on it. Knock out Sharpedo before Speed Boost raises its Speed.</Tip>
        <GuideRouteCard routeName="route 214" gameName={GAME} generation={GEN} />
        <GuideRouteCard routeName="valor lakefront" gameName={GAME} generation={GEN} />
        <GuideRouteCard routeName="route 213" gameName={GAME} generation={GEN} />
        {renderLeader('Gym Leader Wake')}

        <SectionHeading id="gym-6" title="Gym 6: Byron (Steel)" badge="Mine Badge" levelCap={`${LEVEL_CAPS['gym-6']}`} />
        <Paragraph>
          Bronzong has Stealth Rock and both screens, and Forretress has Spikes and Toxic Spikes. Steelix and Forretress have Explosion. Aggron has a Focus Sash and Head Smash, Bastiodon has Metal Burst, and Magnezone's Magnet Pull stops Steel types from switching out.
        </Paragraph>
        <Tip><strong>Key strategy:</strong> Fire and Ground moves hit most of his team super effectively, but Bronzong's Levitate makes it immune to Ground. Fighting moves do 4x to Aggron and Bastiodon. Knock out Bronzong and Forretress early to limit the hazards.</Tip>
        <GuideRouteCard routeName="route 210 north" gameName={GAME} generation={GEN} />
        <GuideRouteCard routeName="celestic town" gameName={GAME} generation={GEN} />
        <GuideRouteCard routeName="fuego ironworks" gameName={GAME} generation={GEN} />
        <GuideRouteCard routeName="route 219" gameName={GAME} generation={GEN} />
        <GuideRouteCard routeName="route 221" gameName={GAME} generation={GEN} />
        <GuideRouteCard routeName="route 218" gameName={GAME} generation={GEN} />
        <GuideRouteCard routeName="iron island outside" gameName={GAME} generation={GEN} />
        {renderLeader('Gym Leader Byron')}

        <SectionHeading id="gym-7" title="Gym 7: Candice (Ice)" badge="Icicle Badge" levelCap={`${LEVEL_CAPS['gym-7']}`} />
        <Paragraph>
          Abomasnow's Snow Warning starts hail, which powers Glaceon's Snow Cloak, backed by Bright Powder and Double Team, and makes Blizzard always hit. Weavile has Technician and Swords Dance, Mamoswine has Earthquake and Stone Edge, and her ace, a Level 56 Froslass with a Life Orb, has Thunderbolt and Shadow Ball.
        </Paragraph>
        <Tip><strong>Key strategy:</strong> Fire, Steel and Rock moves hit most of her team super effectively. Knocking out Abomasnow ends the hail. Walrein and Mamoswine have Thick Fat, which halves Fire damage, and Walrein holds a Chople Berry against Fighting moves.</Tip>
        <GuideRouteCard routeName="route 216" gameName={GAME} generation={GEN} />
        <GuideRouteCard routeName="route 217" gameName={GAME} generation={GEN} />
        <GuideRouteCard routeName="acuity lakefront" gameName={GAME} generation={GEN} />
        {renderLeader('Gym Leader Candice')}

        <SectionHeading id="gym-8" title="Gym 8: Volkner (Electric)" badge="Beacon Badge" levelCap={`${LEVEL_CAPS['gym-8']}`} />
        <Paragraph>
          Rotom-Wash and Rotom-Heat have Levitate, so Ground moves miss them. Luxray has a Choice Band, his Level 62 ace Electivire has Motor Drive, and Jolteon has Volt Absorb, so Electric moves boost Electivire and heal Jolteon.
        </Paragraph>
        <Tip><strong>Key strategy:</strong> Ground moves hit Jolteon, Raichu, Luxray and Electivire, though Raichu and Jolteon have Grass Knot. Have a separate answer for both Rotom. In Complete, Luxray is Electric/Dark and Electivire is Electric/Fighting.</Tip>
        <GuideRouteCard routeName="route 222" gameName={GAME} generation={GEN} />
        <GuideRouteCard routeName="mt coronet 4f" gameName={GAME} generation={GEN} />
        {renderLeader('Gym Leader Volkner')}

        <SectionHeading id="elite-four" title="Elite Four & Champion" levelCap={`${LEVEL_CAPS['elite-four']}`} />
        <Paragraph>
          Each Elite Four member and Cynthia uses one of four teams, all shown below. The aces stay the same: Aaron's Drapion, Bertha's Rhyperior, Flint's Magmortar, Lucian's Gallade and Cynthia's Garchomp.
        </Paragraph>
        <GuideRouteCard routeName="route 223" gameName={GAME} generation={GEN} />
        <GuideRouteCard routeName="victory road 1f" gameName={GAME} generation={GEN} />
        <GuideRouteCard routeName="route 224" gameName={GAME} generation={GEN} />

        {e4Heading('Elite Four Aaron, Bug')}
        <Tip><strong>Strategy:</strong> Fire and Flying moves hit most of Aaron's Bug types. Every version has Heracross or Pinsir with Stone Edge, and two have Armaldo. Drapion (Sniper, Scope Lens) is weak only to Ground.</Tip>
        {renderAll('Sinnoh Pokemon League Elite Four Aaron')}

        {e4Heading('Elite Four Bertha, Ground')}
        <Tip><strong>Strategy:</strong> Two of Bertha's versions open with Hippowdon's Sand Stream, and two with a Choice Scarf Tyranitar. Water and Grass moves work best. Gliscor, in two versions, has Poison Heal and takes 4x from Ice. Rhyperior's Solid Rock reduces super effective damage.</Tip>
        {renderAll('Sinnoh Pokemon League Elite Four Bertha')}

        {e4Heading('Elite Four Flint, Fire')}
        <Tip><strong>Strategy:</strong> Several of Flint's versions set sun with Drought Ninetales, Drought Torkoal or a Heat Rock Rapidash, which weakens Water moves. Rock and Ground moves are safer than Water.</Tip>
        {renderAll('Sinnoh Pokemon League Elite Four Flint')}

        {e4Heading('Elite Four Lucian, Psychic')}
        <Tip><strong>Strategy:</strong> Dark and Ghost types work best. Three versions lead with a Light Clay screen setter (Mr. Mime, Espeon or Hypno), so bring Brick Break or knock it out fast.</Tip>
        {renderAll('Sinnoh Pokemon League Elite Four Lucian')}

        {e4Heading('Champion Cynthia')}
        <Tip><strong>Strategy:</strong> Garchomp holds a Yache Berry, which halves the first Ice hit, so plan for two Ice or Fairy hits. A Life Orb Lucario is in three of the four versions, and Milotic, in all four, is Water/Fairy in Complete.</Tip>
        {renderAll('Sinnoh Pokemon League Champion Cynthia')}

        <SectionHeading id="galactic" title="Team Galactic" />
        <Paragraph>
          Cyrus and the Galactic commanders have full teams with held items. Cyrus battles you at Galactic HQ and again in the Distortion World, and Mars and Jupiter battle you at Spear Pillar.
        </Paragraph>
        <Tip>At Galactic HQ and in the Distortion World, Cyrus leads with a Choice Band Crobat and has a Technician Weavile. At Galactic HQ his Honchkrow has Super Luck and a Scope Lens, so expect critical hits.</Tip>
        {renderAll('Commander Mars', 'Valley Windworks Inside', false)}
        {renderAll('Commander Jupiter', 'Team Galactic Eterna Building - 4f', false)}
        {renderAll('Commander Saturn', 'Route 212 - North', false)}
        {renderAll('Galactic Boss Cyrus', 'Celestic Town Ruins', false)}
        {renderAll('Galactic Boss Cyrus', 'Galactic Hq Third Floor', false)}
        {renderAll('Commander Mars', 'Mt Coronet Spear Pillar', false)}
        {renderAll('Commander Jupiter', 'Mt Coronet Spear Pillar', false)}
        {renderAll('Galactic Boss Cyrus', 'Distortion World', false)}

        <SectionHeading id="rival" title="Rival (Barry)" />
        <Paragraph>
          Barry takes the starter that beats yours. His team always has Staraptor, Heracross and Snorlax, plus two of Azumarill, Breloom and Arcanine. He battles you in Pastoria before Wake, in Canalave before Byron and at the Pokemon League. Only the team for your starter appears in the game.
        </Paragraph>
        <Tip><strong>Strategy:</strong> Staraptor has Reckless and later a Choice item, Heracross has Guts, so don't burn it, and Breloom has Spore. Arcanine has Intimidate.</Tip>
        {renderAll('Rival Barry', 'Pokemon League Inside')}

        <SectionHeading id="tips" title="Nuzlocke Tips" />
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <Tip>
            <strong>Check every boss team.</strong> The trainer cards above list each important trainer's items, moves and natures.
          </Tip>
          <Tip>
            <strong>Plan for Stealth Rock.</strong> Roark has it on three Pokemon, and Byron and several Elite Four teams use hazards too. A Rapid Spin or Defog user saves HP.
          </Tip>
          <Tip>
            <strong>Don't status Guts or Poison Heal Pokemon.</strong> Larvitar, Machamp and Heracross have Guts, and Gliscor has Poison Heal.
          </Tip>
          <Tip>
            <strong>Prepare for all four Elite Four teams.</strong> You don't know which version you face until the battle starts.
          </Tip>
          <Tip>
            <strong>Check your version.</strong> In Complete, Flygon is Bug/Dragon, Farfetch'd is Fighting/Flying and Glalie is Ice/Rock.
          </Tip>
        </div>
        </article>
      </main>

      <RelatedLinks currentSlug="renegade-platinum" />
      <AppFooter />
      <BackToTop />
    </div>
  );
}
