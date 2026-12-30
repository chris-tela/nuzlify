import { usePageMeta } from '../../hooks/usePageMeta';
import { buildGuideBreadcrumb } from './guideBreadcrumb';
import { useImportantTrainers } from '../../hooks/useTrainers';
import { nthTrainer } from './guideTrainers';
import { StarterTypes, StarterVerdict } from './StarterBadges';
import { PublicNav } from '../../components/PublicNav';
import { AppFooter } from '../../components/AppFooter';
import { TrainerCard } from '../../components/TrainerCard';
import type { Trainer } from '../../types/trainer';
import { TABLE_OF_CONTENTS } from './bdspData';
import { GuaranteedEncounters } from './GuaranteedEncounters';
import { guaranteed } from './guaranteed/brilliant-diamond-shining-pearl';
import { GuideRouteCard } from './GuideRouteCard';
import { SpriteImg, TypeBadgeInline, SectionHeading, Tip, BackToTop, BackToGuides, Paragraph, StartNuzlockeButton, RelatedLinks } from './GuideComponents';

export function BDSPGuidePage() {
  usePageMeta({
    title: 'Pokemon Brilliant Diamond & Shining Pearl Nuzlocke Guide | Nuzlify',
    description:
      'Complete Nuzlocke guide for Pokemon Brilliant Diamond & Shining Pearl. Guaranteed encounters, gym leader teams, Elite Four strategies, starter analysis, Grand Underground tips, and key encounter advice for your BDSP Nuzlocke run.',
    canonical: 'https://nuzlify.com/guides/brilliant-diamond-shining-pearl',
    ogImage: 'https://nuzlify.com/images/games/brilliant-diamond.webp',
    jsonLd: [
      {
        '@context': 'https://schema.org',
        '@type': 'Article',
        headline: 'Pokemon Brilliant Diamond & Shining Pearl Nuzlocke Guide',
        description: 'Complete Nuzlocke guide for Pokemon Brilliant Diamond & Shining Pearl with guaranteed encounters, gym leader teams, strategies, and encounter tips.',
        datePublished: '2026-08-30',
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
      buildGuideBreadcrumb('Pokemon Brilliant Diamond & Shining Pearl Nuzlocke Guide', 'brilliant-diamond-shining-pearl'),
    ],
  });

  const { data: trainers, isLoading } = useImportantTrainers('brilliant-diamond');


  const findTrainer = (name: string, n = 1) => nthTrainer(trainers, name, n);

  const findAllTrainers = (name: string): Trainer[] => {
    if (!trainers) return [];
    return trainers.filter(t => t.trainer_name === name);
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
            src="/images/games/brilliant-diamond.webp"
            alt="Pokemon Brilliant Diamond cover art"
            style={{
              width: '150px',
              height: 'auto',
              borderRadius: 'var(--radius-lg)',
              boxShadow: 'var(--shadow-lg)',
            }}
          />
          <img
            src="/images/games/shining-pearl.webp"
            alt="Pokemon Shining Pearl cover art"
            style={{
              width: '150px',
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
          Pokemon Brilliant Diamond &<br />Shining Pearl Nuzlocke Guide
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

        <StartNuzlockeButton gameVersion="brilliant-diamond" />
        <SectionHeading id="overview" title="Overview" />
        <Paragraph>
          Brilliant Diamond and Shining Pearl remake Diamond and Pearl for the Switch with the same story, gym order and region. Gym Leaders, the Elite Four and Cynthia have new movesets and held items.
        </Paragraph>
        <Paragraph>
          The Exp. Share is always on, so your whole party gains experience from every battle. The Grand Underground adds Pokemon that the originals lacked before the postgame. The Fairy type exists, and affection lets your Pokemon survive a hit with 1 HP.
        </Paragraph>

        <SectionHeading id="starters" title="Starter Selection" />
        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))',
          gap: '12px',
          margin: '16px 0',
        }}>
          {/* Chimchar */}
          <div className="card" style={{ padding: '14px', textAlign: 'center' }}>
            <SpriteImg name="Chimchar" pokeId={390} size={64} />
            <div style={{ fontWeight: 700, fontSize: '0.9rem', color: 'var(--color-text-primary)', margin: '6px 0 4px' }}>
              Chimchar
            </div>
            <StarterTypes types={['Fire']} />
            <StarterVerdict verdict="Recommended" />
            <p style={{ fontSize: '0.82rem', color: 'var(--color-text-secondary)', lineHeight: 1.5, margin: 0 }}>
              Infernape (Fire/Fighting) is fast, and its two types hit Steel, Ice and Grass super effectively. Ponyta and the Grand Underground's Houndoom are the other early Fire options.
            </p>
          </div>
          {/* Piplup */}
          <div className="card" style={{ padding: '14px', textAlign: 'center' }}>
            <SpriteImg name="Piplup" pokeId={393} size={64} />
            <div style={{ fontWeight: 700, fontSize: '0.9rem', color: 'var(--color-text-primary)', margin: '6px 0 4px' }}>
              Piplup
            </div>
            <StarterTypes types={['Water']} />
            <StarterVerdict verdict="Strong" />
            <p style={{ fontSize: '0.82rem', color: 'var(--color-text-secondary)', lineHeight: 1.5, margin: 0 }}>
              Empoleon (Water/Steel) resists 10 types, including Fairy, and is immune to Poison.
            </p>
          </div>
          {/* Turtwig */}
          <div className="card" style={{ padding: '14px', textAlign: 'center' }}>
            <SpriteImg name="Turtwig" pokeId={387} size={64} />
            <div style={{ fontWeight: 700, fontSize: '0.9rem', color: 'var(--color-text-primary)', margin: '6px 0 4px' }}>
              Turtwig
            </div>
            <StarterTypes types={['Grass']} />
            <StarterVerdict verdict="Solid" />
            <p style={{ fontSize: '0.82rem', color: 'var(--color-text-secondary)', lineHeight: 1.5, margin: 0 }}>
              Torterra (Grass/Ground) is bulky and slow, with high Attack. It takes 4x damage from Ice, which matters at Candice's gym.
            </p>
          </div>
        </div>

        <GuaranteedEncounters data={guaranteed} slug="brilliant-diamond-shining-pearl">
          <Paragraph>
            The Grand Underground isn't included. The tables only cover the routes, caves and towns on the surface.
          </Paragraph>
        </GuaranteedEncounters>

        <SectionHeading id="gym-1" title="Gym 1: Roark" badge="Coal Badge" levelCap="14" />
        <Paragraph>
          Roark's Geodude and Onix are Rock/Ground and take 4x damage from Water and Grass. His ace, Cranidos, has high Attack, low Defense and Bulldoze.
        </Paragraph>
        <Tip>
          <strong>Key encounters:</strong> Piplup's Water moves and Turtwig's Grass moves cover the whole gym. Chimchar evolves into Monferno (Fire/Fighting) at Level 14. Machop is on Route 207 and Budew on Route 204.
        </Tip>
        <GuideRouteCard routeName="sinnoh-route-207" gameName="brilliant-diamond" generation={8} />
        {findTrainer('Gym Leader Roark') && (
          <TrainerCard trainer={findTrainer('Gym Leader Roark')!} defaultExpanded hideActions movesLayout="2x2" />
        )}

        <SectionHeading id="gym-2" title="Gym 2: Gardenia" badge="Forest Badge" levelCap="22" />
        <Paragraph>
          Gardenia's ace, Roserade, has Technician, Grass Knot, Petal Blizzard, Poison Sting and Stun Spore. Cherubi has Dazzling Gleam. In Eterna City the Underground Man gives you the Explorer Kit, which opens the Grand Underground.
        </Paragraph>
        <Tip>
          <strong>Key encounters:</strong> Fire and Flying moves hit all three super effectively. Starly is on Routes 201 to 204, and Zubat is in Oreburgh Gate and on Route 204.
        </Tip>
        <GuideRouteCard routeName="sinnoh-route-204-south-towards-jubilife-city" gameName="brilliant-diamond" generation={8} />
        {findTrainer('Gym Leader Gardenia') && (
          <TrainerCard trainer={findTrainer('Gym Leader Gardenia')!} defaultExpanded hideActions movesLayout="2x2" />
        )}

        <SectionHeading id="gym-3" title="Gym 3: Maylene" badge="Cobble Badge" levelCap="28" />
        <Paragraph>
          Maylene's Lucario (Steel/Fighting) has Drain Punch, Bulk Up, Screech and Metal Claw and holds a Big Root. Machoke has Knock Off and Rock Tomb. Fairy and Flying moves hit Meditite and Machoke super effectively, and Psychic moves hit Machoke.
        </Paragraph>
        <Tip>
          <strong>Key encounters:</strong> Fire, Fighting and Ground moves hit Lucario super effectively. Ralts and Togepi live in the Grand Underground's Fountainspring Cave and Dazzling Cave. Abra is on Route 203.
        </Tip>
        <GuideRouteCard routeName="sinnoh-route-203" gameName="brilliant-diamond" generation={8} />
        {findTrainer('Gym Leader Maylene') && (
          <TrainerCard trainer={findTrainer('Gym Leader Maylene')!} defaultExpanded hideActions movesLayout="2x2" />
        )}

        <SectionHeading id="gym-4" title="Gym 4: Crasher Wake" badge="Fen Badge" levelCap="30" />
        <Paragraph>
          Crasher Wake's Gyarados has Intimidate, Ice Fang, Crunch and Brine. Quagsire (Water/Ground) has Scald and Rain Dance, is immune to Electric moves, and takes 4x damage from Grass. Floatzel has Swift Swim and Aqua Jet.
        </Paragraph>
        <Tip>
          <strong>Key encounters:</strong> Electric moves hit Gyarados (4x) and Floatzel super effectively but don't affect Quagsire. Grass moves hit Quagsire (4x) and Floatzel. Shinx and Budew are on Route 204.
        </Tip>
        <GuideRouteCard routeName="sinnoh-route-204-south-towards-jubilife-city" gameName="brilliant-diamond" generation={8} />
        {findTrainer('Gym Leader Wake') && (
          <TrainerCard trainer={findTrainer('Gym Leader Wake')!} defaultExpanded hideActions movesLayout="2x2" />
        )}

        <SectionHeading id="gym-5" title="Gym 5: Fantina" badge="Relic Badge" levelCap="36" />
        <Paragraph>
          Fantina has Drifblim, Gengar and Mismagius. Gengar and Mismagius have Dazzling Gleam and Confuse Ray, Mismagius has Phantom Force, and Drifblim has Hex, Will-O-Wisp and Strength Sap.
        </Paragraph>
        <Tip>
          <strong>Key encounters:</strong> Dark types resist Ghost moves and hit back super effectively, but Dazzling Gleam hits them super effectively. In Brilliant Diamond, Murkrow is in Eterna Forest and Stunky is on Route 206. Houndoom is in several Grand Underground caves in both versions.
        </Tip>
        <GuideRouteCard routeName="lost-tower-2f" gameName="brilliant-diamond" generation={8} />
        {findTrainer('Gym Leader Fantina') && (
          <TrainerCard trainer={findTrainer('Gym Leader Fantina')!} defaultExpanded hideActions movesLayout="2x2" />
        )}

        <SectionHeading id="gym-6" title="Gym 6: Byron" badge="Mine Badge" levelCap="39" />
        <Paragraph>
          Byron's Bastiodon (Rock/Steel) has very high Defense and takes 4x damage from Ground and Fighting. Steelix (Steel/Ground) has Earthquake and Thunder Fang. Bronzor has Levitate and Trick Room.
        </Paragraph>
        <Tip>
          <strong>Key encounters:</strong> Fire moves hit Bronzor and Steelix super effectively. Water, Fighting and Ground moves hit Steelix and Bastiodon. Bastiodon has Thunderbolt and Stone Edge. Shellos is on Route 205.
        </Tip>
        <GuideRouteCard routeName="sinnoh-route-205-south-towards-floaroma-town" gameName="brilliant-diamond" generation={8} />
        {findTrainer('Gym Leader Byron') && (
          <TrainerCard trainer={findTrainer('Gym Leader Byron')!} defaultExpanded hideActions movesLayout="2x2" />
        )}

        <SectionHeading id="gym-7" title="Gym 7: Candice" badge="Icicle Badge" levelCap="42" />
        <Paragraph>
          Candice has Snover, Sneasel, Medicham and Abomasnow. Snover and Abomasnow (Grass/Ice) have Snow Warning, which sets Hail, and take 4x damage from Fire. Abomasnow has Aurora Veil, Earthquake and Blizzard. Medicham has Ice Punch and Rock Slide.
        </Paragraph>
        <Tip>
          <strong>Key encounters:</strong> Fire moves hit Snover, Sneasel and Abomasnow super effectively. Riley gives you a Riolu Egg on Iron Island, and Lucario resists Ice moves. Hail damages everything that isn't Ice type each turn.
        </Tip>
        <GuideRouteCard routeName="sinnoh-route-216" gameName="brilliant-diamond" generation={8} />
        {findTrainer('Gym Leader Candice') && (
          <TrainerCard trainer={findTrainer('Gym Leader Candice')!} defaultExpanded hideActions movesLayout="2x2" />
        )}

        <SectionHeading id="gym-8" title="Gym 8: Volkner" badge="Beacon Badge" levelCap="48" />
        <Paragraph>
          Volkner has Raichu, Ambipom, Octillery and Luxray. Raichu has Surf, Ambipom has Fake Out and Thunderbolt, and Luxray has Intimidate, Ice Fang and Crunch.
        </Paragraph>
        <Tip>
          <strong>Key encounters:</strong> Ground types are immune to the Electric moves, but Raichu's Surf, Octillery's Aurora Beam and Luxray's Ice Fang hit them super effectively. Fighting moves hit Ambipom super effectively, and Grass or Electric moves hit Octillery.
        </Tip>
        <GuideRouteCard routeName="sinnoh-route-222" gameName="brilliant-diamond" generation={8} />
        {findTrainer('Gym Leader Volkner') && (
          <TrainerCard trainer={findTrainer('Gym Leader Volkner')!} defaultExpanded hideActions movesLayout="2x2" />
        )}

        <SectionHeading id="team-galactic" title="Team Galactic" />
        <Paragraph>
          Cyrus leads Team Galactic. You fight Commanders Mars, Jupiter and Saturn along the way, and Cyrus at Team Galactic HQ and at Spear Pillar.
        </Paragraph>

        <h3 style={{ fontSize: '1rem', color: 'var(--color-text-primary)', margin: '24px 0 8px' }}>
          Commander Mars
        </h3>
        <Paragraph>
          Mars's Purugly has Fake Out, Thief and Thick Fat and holds an Oran Berry. Her Zubat has Supersonic.
        </Paragraph>
        {findTrainer('Commander Mars 1 | Valley Windworks') && (
          <TrainerCard trainer={findTrainer('Commander Mars 1 | Valley Windworks')!} defaultExpanded hideActions movesLayout="2x2" />
        )}

        <h3 style={{ fontSize: '1rem', color: 'var(--color-text-primary)', margin: '24px 0 8px' }}>
          Cyrus (Team Galactic HQ)
        </h3>
        <Paragraph>
          Cyrus's first team is Murkrow, Golbat and Sneasel. Murkrow has Taunt and Assurance, and Sneasel has Beat Up and Icy Wind. Electric and Rock moves hit Murkrow and Golbat super effectively, and Fighting moves hit Sneasel.
        </Paragraph>
        {findTrainer('Cyrus 1 | TCHQ') && (
          <TrainerCard trainer={findTrainer('Cyrus 1 | TCHQ')!} defaultExpanded hideActions movesLayout="2x2" />
        )}

        <h3 style={{ fontSize: '1rem', color: 'var(--color-text-primary)', margin: '24px 0 8px' }}>
          Cyrus (Spear Pillar)
        </h3>
        <Paragraph>
          At Spear Pillar Cyrus has Honchkrow, Crobat, Gyarados and Weavile. Gyarados has Earthquake, and Weavile holds a Chople Berry that weakens one Fighting move. The legendary battle comes right after.
        </Paragraph>
        {findTrainer('Cyrus 2 | Spear Pillar') && (
          <TrainerCard trainer={findTrainer('Cyrus 2 | Spear Pillar')!} defaultExpanded hideActions movesLayout="2x2" />
        )}

        <SectionHeading id="elite-four" title="Elite Four & Champion" />
        <Paragraph>
          Volkner's Luxray is Level 49, the Elite Four starts at 53, and Cynthia's Garchomp is Level 66.
        </Paragraph>

        <h3 style={{ fontSize: '1rem', color: 'var(--color-text-primary)', margin: '24px 0 8px' }}>
          Aaron, <TypeBadgeInline type="Bug" />
        </h3>
        <Paragraph>
          Aaron's Drapion is Poison/Dark, not Bug, and is weak only to Ground. Heracross has Guts with a Flame Orb, Facade, Earthquake and Rock Slide. Fire and Flying moves hit his four Bug types super effectively.
        </Paragraph>
        {findTrainer('Elite Four Aaron') && (
          <TrainerCard trainer={findTrainer('Elite Four Aaron')!} defaultExpanded hideActions movesLayout="2x2" />
        )}

        <h3 style={{ fontSize: '1rem', color: 'var(--color-text-primary)', margin: '24px 0 8px' }}>
          Bertha, <TypeBadgeInline type="Ground" />
        </h3>
        <Paragraph>
          Bertha has Quagsire, Sudowoodo, Golem, Whiscash and Hippowdon. Sudowoodo is pure Rock. Quagsire and Whiscash are immune to Electric moves and take 4x damage from Grass. Hippowdon's Sand Stream damages everything that isn't Rock, Ground or Steel.
        </Paragraph>
        {findTrainer('Elite Four Bertha') && (
          <TrainerCard trainer={findTrainer('Elite Four Bertha')!} defaultExpanded hideActions movesLayout="2x2" />
        )}

        <h3 style={{ fontSize: '1rem', color: 'var(--color-text-primary)', margin: '24px 0 8px' }}>
          Flint, <TypeBadgeInline type="Fire" />
        </h3>
        <Paragraph>
          Only Rapidash and Infernape are Fire types. Steelix is Steel/Ground with Sheer Force and a Life Orb, Drifblim is Ghost/Flying with Minimize and Baton Pass, and Lopunny is Normal. Water and Ground moves hit Rapidash, Steelix and Infernape super effectively.
        </Paragraph>
        {findTrainer('Elite Four Flint') && (
          <TrainerCard trainer={findTrainer('Elite Four Flint')!} defaultExpanded hideActions movesLayout="2x2" />
        )}

        <h3 style={{ fontSize: '1rem', color: 'var(--color-text-primary)', margin: '24px 0 8px' }}>
          Lucian, <TypeBadgeInline type="Psychic" />
        </h3>
        <Paragraph>
          Lucian's Bronzong (Steel/Psychic) has Levitate and Trick Room, so Fire is its only weakness. Girafarig also has Trick Room, Mr. Mime has Reflect and Light Screen, and Alakazam has Magic Guard and a Life Orb. Dark types are immune to Psychic moves.
        </Paragraph>
        {findTrainer('Elite Four Lucian') && (
          <TrainerCard trainer={findTrainer('Elite Four Lucian')!} defaultExpanded hideActions movesLayout="2x2" />
        )}

        <h3 style={{ fontSize: '1rem', color: 'var(--color-text-primary)', margin: '24px 0 8px' }}>
          Champion Cynthia
        </h3>
        <Paragraph>
          Cynthia's Garchomp (Level 66) holds a Yache Berry, which halves one super effective Ice hit, and has Swords Dance, Dragon Claw, Earthquake and Poison Jab. Spiritomb is weak only to Fairy. Milotic has Marvel Scale with a Flame Orb and Recover. Lucario has Nasty Plot and Aura Sphere.
        </Paragraph>
        <Tip>
          <strong>Key threats:</strong> The Yache Berry means one Ice move may not knock out Garchomp, so plan two hits. Fairy moves hit Spiritomb super effectively. Grass moves do 4x damage to Gastrodon.
        </Tip>
        {findTrainer('Champion Cynthia') && (
          <TrainerCard trainer={findTrainer('Champion Cynthia')!} defaultExpanded hideActions movesLayout="2x2" />
        )}

        <SectionHeading id="rival" title="Rival" />
        <Paragraph>
          Your rival Barry takes the starter that is strong against yours. His last battle before the Elite Four is at the Pokemon League, with a team of Level 49 to 55.
        </Paragraph>
        <Tip>
          <strong>Strategy:</strong> Staraptor has Intimidate, Close Combat and a Focus Sash. Heracross has Swords Dance and Rock Slide, and Snorlax has Crunch, Yawn and Hammer Arm or High Horsepower. Bring a counter for his starter.
        </Tip>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          {findAllTrainers('Rival 5 | Pokemon League').map((trainer, i) => (
            <TrainerCard key={i} trainer={trainer} defaultExpanded={i === 0} hideActions movesLayout="2x2" />
          ))}
        </div>

        <SectionHeading id="tips" title="Nuzlocke Tips" />
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <Tip>
            <strong>Decide on Grand Underground rules.</strong> The Explorer Kit from Eterna City opens hideaways full of Pokemon the routes don't have. Settle before the run whether each hideaway counts as its own area.
          </Tip>
          <Tip>
            <strong>The Exp. Share can't be turned off.</strong> Your whole party gains experience, so box Pokemon that near a level cap.
          </Tip>
          <Tip>
            <strong>Decide on affection rules.</strong> High affection lets a Pokemon survive a hit with 1 HP and land extra critical hits. Some rulesets ban these effects.
          </Tip>
          <Tip>
            <strong>Plan two hits for Garchomp.</strong> Its Yache Berry halves the first super effective Ice move.
          </Tip>
          <Tip>
            <strong>Fairy moves hit Spiritomb.</strong> Togepi and Ralts live in the Grand Underground.
          </Tip>
          <Tip>
            <strong>TMs are single-use but buyable.</strong> Every TM except TM28 can be bought in the Veilstone Department Store or from Grand Underground merchants.
          </Tip>
        </div>

        </article>
      </main>

      <BackToTop />
      <RelatedLinks currentSlug="brilliant-diamond-shining-pearl" />
      <AppFooter />
    </div>
  );
}
