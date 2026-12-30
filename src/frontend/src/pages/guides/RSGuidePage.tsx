import { usePageMeta } from '../../hooks/usePageMeta';
import { buildGuideBreadcrumb } from './guideBreadcrumb';
import { useImportantTrainers } from '../../hooks/useTrainers';
import { nthTrainer } from './guideTrainers';
import { StarterTypes, StarterVerdict } from './StarterBadges';
import { PublicNav } from '../../components/PublicNav';
import { AppFooter } from '../../components/AppFooter';
import { TrainerCard } from '../../components/TrainerCard';
import type { Trainer } from '../../types/trainer';
import { TABLE_OF_CONTENTS } from './rsData';
import { GuaranteedEncounters } from './GuaranteedEncounters';
import { guaranteed } from './guaranteed/ruby-sapphire';
import { GuideRouteCard } from './GuideRouteCard';
import { SpriteImg, TypeBadgeInline, SectionHeading, Tip, BackToTop, BackToGuides, Paragraph , StartNuzlockeButton, RelatedLinks } from './GuideComponents';

export function RSGuidePage() {
  usePageMeta({
    title: 'Pokemon Ruby & Sapphire Nuzlocke Guide | Nuzlify',
    description:
      'Complete Nuzlocke guide for Pokemon Ruby & Sapphire. Guaranteed encounters, gym leader teams, Elite Four strategies, starter analysis, and key encounter advice for your Gen 3 Hoenn Nuzlocke run.',
    canonical: 'https://nuzlify.com/guides/ruby-sapphire',
    ogImage: 'https://nuzlify.com/images/games/ruby.webp',
    jsonLd: [
      {
        '@context': 'https://schema.org',
        '@type': 'Article',
        headline: 'Pokemon Ruby & Sapphire Nuzlocke Guide',
        description: 'Complete Nuzlocke guide for Pokemon Ruby & Sapphire with guaranteed encounters, gym leader teams, strategies, and encounter tips.',
        datePublished: '2026-08-28',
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
      buildGuideBreadcrumb('Pokemon Ruby & Sapphire Nuzlocke Guide', 'ruby-sapphire'),
    ],
  });

  const { data: trainers, isLoading } = useImportantTrainers('ruby');


  const findTrainer = (name: string, n = 1) => nthTrainer(trainers, name, n);

  // Wally is fought twice (Mauville City, Victory Road) under the same name; this section covers Victory Road.
  const victoryRoadWally =
    trainers?.find((t) => t.trainer_name === 'Pokémon Trainer Wally' && t.location === 'Victory Road') ?? null;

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
            src="/images/games/ruby.webp"
            alt="Pokemon Ruby cover art"
            style={{
              width: '150px',
              height: 'auto',
              borderRadius: 'var(--radius-lg)',
              boxShadow: 'var(--shadow-lg)',
            }}
          />
          <img
            src="/images/games/sapphire.webp"
            alt="Pokemon Sapphire cover art"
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
          Pokemon Ruby & Sapphire<br />Nuzlocke Guide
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

        <StartNuzlockeButton gameVersion="ruby" />
        <SectionHeading id="overview" title="Overview" />
        <Paragraph>
          Ruby and Sapphire are the first Hoenn games. Some wild Pokemon depend on your version: Lotad and Sableye are Sapphire only, and Seedot and Mawile are Ruby only.
        </Paragraph>
        <Paragraph>
          In Gen 3 a move's type decides whether it is physical or special. Fire, Water, Grass, Electric, Ice, Psychic, Dragon and Dark moves are special. Normal, Fighting, Flying, Poison, Ground, Rock, Bug, Ghost and Steel moves are physical. So Fire Punch is special and Shadow Ball is physical, and Gyarados's high Attack does nothing for its Water moves.
        </Paragraph>

        <SectionHeading id="starters" title="Starter Selection" />
        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))',
          gap: '12px',
          margin: '16px 0',
        }}>
          {/* Mudkip */}
          <div className="card" style={{ padding: '14px', textAlign: 'center' }}>
            <SpriteImg name="Mudkip" pokeId={258} size={64} />
            <div style={{ fontWeight: 700, fontSize: '0.9rem', color: 'var(--color-text-primary)', margin: '6px 0 4px' }}>
              Mudkip
            </div>
            <StarterTypes types={['Water']} />
            <StarterVerdict verdict="Recommended" />
            <p style={{ fontSize: '0.82rem', color: 'var(--color-text-secondary)', lineHeight: 1.5, margin: 0 }}>
              Swampert is Water/Ground, so its only weakness is Grass (4x). It learns Earthquake at Level 52 and can use Surf and Waterfall. Its Water moves handle Roxanne, Flannery and Tate & Liza, and Ground typing makes it immune to Wattson's Electric moves.
            </p>
          </div>
          {/* Torchic */}
          <div className="card" style={{ padding: '14px', textAlign: 'center' }}>
            <SpriteImg name="Torchic" pokeId={255} size={64} />
            <div style={{ fontWeight: 700, fontSize: '0.9rem', color: 'var(--color-text-primary)', margin: '6px 0 4px' }}>
              Torchic
            </div>
            <StarterTypes types={['Fire']} />
            <StarterVerdict verdict="Strong" />
            <p style={{ fontSize: '0.82rem', color: 'var(--color-text-secondary)', lineHeight: 1.5, margin: 0 }}>
              Blaziken is Fire/Fighting with high Attack (120) and Special Attack (110). It learns Blaze Kick at Level 36 and Sky Uppercut only at Level 59. Torchic has a hard time against Roxanne's Rock types.
            </p>
          </div>
          {/* Treecko */}
          <div className="card" style={{ padding: '14px', textAlign: 'center' }}>
            <SpriteImg name="Treecko" pokeId={252} size={64} />
            <div style={{ fontWeight: 700, fontSize: '0.9rem', color: 'var(--color-text-primary)', margin: '6px 0 4px' }}>
              Treecko
            </div>
            <StarterTypes types={['Grass']} />
            <StarterVerdict verdict="Challenging" />
            <p style={{ fontSize: '0.82rem', color: 'var(--color-text-secondary)', lineHeight: 1.5, margin: 0 }}>
              Sceptile is fast (120 base Speed) and weak to Fire, Ice, Flying, Poison and Bug. Grass moves are special in Gen 3, so Leaf Blade uses its Special Attack (105). Flannery, Winona and Drake all resist Grass.
            </p>
          </div>
        </div>

        <GuaranteedEncounters data={guaranteed} slug="ruby-sapphire" />

        <SectionHeading id="gym-1" title="Gym 1: Roxanne" badge="Stone Badge" />
        <Paragraph>
          Water, Grass and Fighting moves hit Roxanne's Geodude and Nosepass super effectively, and Geodude takes 4x damage from Water and Grass. Both have Rock Tomb, which lowers your Speed.
        </Paragraph>
        <Tip>
          <strong>Key encounters:</strong> Mudkip and Lotad (Route 102, Sapphire) handle Roxanne. Shroomish (Petalburg Woods) has Absorb. Wingull (Route 104) has Water Gun but is weak to Rock moves. Treecko learns Absorb at Level 6.
        </Tip>
        <GuideRouteCard routeName="hoenn-route-104" gameName="ruby" generation={3} />
        {findTrainer('Leader Roxanne') && (
          <TrainerCard trainer={findTrainer('Leader Roxanne')!} defaultExpanded hideActions movesLayout="2x2" />
        )}

        <SectionHeading id="gym-2" title="Gym 2: Brawly" badge="Knuckle Badge" />
        <Paragraph>
          Flying and Psychic moves hit Brawly's Machop and Makuhita super effectively, and Ghost types are immune to Fighting moves. Both use Bulk Up to raise Attack and Defense, so knock them out before they stack it.
        </Paragraph>
        <Tip>
          <strong>Key encounters:</strong> Taillow (Route 104, Petalburg Woods) and Wingull (Route 104) have Flying moves. Ralts (Route 102) is a 4% encounter. In Sapphire, Sableye (Granite Cave) is immune to Fighting moves and has no weaknesses in Gen 3.
        </Tip>
        <GuideRouteCard routeName="granite-cave-1f" gameName="ruby" generation={3} />
        {findTrainer('Leader Brawly') && (
          <TrainerCard trainer={findTrainer('Leader Brawly')!} defaultExpanded hideActions movesLayout="2x2" />
        )}

        <SectionHeading id="gym-3" title="Gym 3: Wattson" badge="Dynamo Badge" />
        <Paragraph>
          Ground types are immune to Electric moves, and Magneton (Steel/Electric) takes 4x damage from Ground moves. Magnemite and Magneton have Thunder Wave. Voltorb has Selfdestruct, which Ghost types are immune to.
        </Paragraph>
        <Tip>
          <strong>Key encounters:</strong> Geodude (Granite Cave) is immune to Electric moves and learns Magnitude at Level 16. Marshtomp is Water/Ground and is also immune.
        </Tip>
        <GuideRouteCard routeName="granite-cave-1f" gameName="ruby" generation={3} />
        {findTrainer('Leader Wattson') && (
          <TrainerCard trainer={findTrainer('Leader Wattson')!} defaultExpanded hideActions movesLayout="2x2" />
        )}

        <SectionHeading id="gym-4" title="Gym 4: Flannery" badge="Heat Badge" />
        <Paragraph>
          Water, Ground and Rock moves hit Flannery's team super effectively. Torkoal is the threat: Overheat has 140 power in Gen 3, and Torkoal also has Body Slam. One Slugma also has Overheat.
        </Paragraph>
        <Tip>
          <strong>Key encounters:</strong> Marshtomp takes neutral damage from Fire and hits back with Water moves. Geodude (Rock Smash on Route 111) takes a quarter damage from Fire moves. You get Surf only after Norman, so bring Water Gun or Ground moves.
        </Tip>
        <GuideRouteCard routeName="hoenn-route-111" gameName="ruby" generation={3} />
        {findTrainer('Leader Flannery') && (
          <TrainerCard trainer={findTrainer('Leader Flannery')!} defaultExpanded hideActions movesLayout="2x2" />
        )}

        <SectionHeading id="gym-5" title="Gym 5: Norman" badge="Balance Badge" />
        <Paragraph>
          Norman has two Slaking with 160 base Attack. Truant makes them skip every other turn, and both carry Facade. Vigoroth has no Truant and attacks every turn. Encore can lock your Pokemon into the move it just used.
        </Paragraph>
        <Tip>
          <strong>Strategy:</strong> Use Protect or switch on the turns Slaking can act, and attack on the turns it loafs. Fighting moves hit his Normal types super effectively, and Makuhita (Granite Cave) evolves into Hariyama. In Gen 3, Sturdy only blocks one-hit KO moves, so it won't save a Pokemon from Slaking.
        </Tip>
        <GuideRouteCard routeName="hoenn-route-117" gameName="ruby" generation={3} />
        {findTrainer('Leader Norman') && (
          <TrainerCard trainer={findTrainer('Leader Norman')!} defaultExpanded hideActions movesLayout="2x2" />
        )}

        <SectionHeading id="gym-6" title="Gym 6: Winona" badge="Feather Badge" />
        <Paragraph>
          Electric moves hit three of Winona's four Pokemon super effectively. Altaria, which takes neutral damage from Electric, is the threat: Dragon Dance raises its Attack and Speed, and Earthquake hits the Electric and Rock types you would bring.
        </Paragraph>
        <Tip>
          <strong>Key encounters:</strong> Ice moves do 4x damage to Altaria. Magnemite (New Mauville) evolves into Magneton, and Electrike (Routes 110 and 118) into Manectric. Both handle the rest of her team, but Altaria's Earthquake is super effective on them.
        </Tip>
        <GuideRouteCard routeName="hoenn-route-118" gameName="ruby" generation={3} />
        {findTrainer('Leader Winona') && (
          <TrainerCard trainer={findTrainer('Leader Winona')!} defaultExpanded hideActions movesLayout="2x2" />
        )}

        <SectionHeading id="gym-7" title="Gym 7: Tate & Liza" badge="Mind Badge" />
        <Paragraph>
          Tate & Liza use Solrock and Lunatone together in a Double Battle. Both know Psychic. Lunatone has Calm Mind and Hypnosis, and Solrock has Sunny Day with SolarBeam and Flamethrower.
        </Paragraph>
        <Tip>
          <strong>Strategy:</strong> Dark types such as Mightyena or Sharpedo are immune to Psychic. Water and Grass moves hit both super effectively, and in Gen 3 Surf hits both opponents without touching your partner. Pair a Dark type with a Water type.
        </Tip>
        <GuideRouteCard routeName="mossdeep-city" gameName="ruby" generation={3} />
        {findTrainer('Leader Tate & Liza') && (
          <TrainerCard trainer={findTrainer('Leader Tate & Liza')!} defaultExpanded hideActions movesLayout="2x2" />
        )}

        <SectionHeading id="gym-8" title="Gym 8: Wallace" badge="Rain Badge" />
        <Paragraph>
          Grass and Electric moves hit most of Wallace's team. Milotic has Recover and Ice Beam, and Marvel Scale raises its Defense while it has a status condition. Whiscash is Water/Ground, so it is immune to Electric moves and takes 4x damage from Grass moves.
        </Paragraph>
        <Tip>
          <strong>Key encounters:</strong> Grass types such as Breloom or Sceptile handle most of the team, and Magneton or Manectric covers the pure Water types. Marvel Scale only raises Defense, so special Grass and Electric moves hit Milotic at full strength.
        </Tip>
        <GuideRouteCard routeName="hoenn-route-124" gameName="ruby" generation={3} />
        {findTrainer('Leader Wallace') && (
          <TrainerCard trainer={findTrainer('Leader Wallace')!} defaultExpanded hideActions movesLayout="2x2" />
        )}

        <SectionHeading id="elite-four" title="Elite Four & Champion" />
        <Paragraph>
          Wallace's ace is Level 43, Sidney's team starts at 46, and Steven's Metagross is Level 58.
        </Paragraph>

        <h3 style={{ fontSize: '1rem', color: 'var(--color-text-primary)', margin: '24px 0 8px' }}>
          Sidney, <TypeBadgeInline type="Dark" />
        </h3>
        <Paragraph>
          Fighting and Bug moves hit all five of Sidney's Pokemon super effectively, and Bug does 4x to Cacturne and Shiftry. Mightyena's Intimidate lowers your Attack, and Sharpedo's Rough Skin hurts Pokemon that make contact with it.
        </Paragraph>
        {findTrainer('Elite Four Sidney') && (
          <TrainerCard trainer={findTrainer('Elite Four Sidney')!} defaultExpanded hideActions movesLayout="2x2" />
        )}

        <h3 style={{ fontSize: '1rem', color: 'var(--color-text-primary)', margin: '24px 0 8px' }}>
          Phoebe, <TypeBadgeInline type="Ghost" />
        </h3>
        <Paragraph>
          Ghost and Dark moves hit Dusclops and Banette super effectively. Sableye is Dark/Ghost and has no weaknesses in Gen 3. Her first Dusclops has Curse, and her last carries Ice Beam and Earthquake.
        </Paragraph>
        {findTrainer('Elite Four Phoebe') && (
          <TrainerCard trainer={findTrainer('Elite Four Phoebe')!} defaultExpanded hideActions movesLayout="2x2" />
        )}

        <h3 style={{ fontSize: '1rem', color: 'var(--color-text-primary)', margin: '24px 0 8px' }}>
          Glacia, <TypeBadgeInline type="Ice" />
        </h3>
        <Paragraph>
          Fighting and Rock moves hit her whole team super effectively. Sealeo and Walrein are part Water, so Electric moves work on them, while Fire and Steel moves only do neutral damage. Walrein has Sheer Cold, which knocks out in one hit if it lands, and her team keeps Hail up.
        </Paragraph>
        {findTrainer('Elite Four Glacia') && (
          <TrainerCard trainer={findTrainer('Elite Four Glacia')!} defaultExpanded hideActions movesLayout="2x2" />
        )}

        <h3 style={{ fontSize: '1rem', color: 'var(--color-text-primary)', margin: '24px 0 8px' }}>
          Drake, <TypeBadgeInline type="Dragon" />
        </h3>
        <Paragraph>
          Ice moves hit all five of Drake's Pokemon super effectively, and do 4x to Altaria, Flygon and Salamence. Salamence has 135 base Attack, Intimidate, Dragon Claw, Crunch and Flamethrower. Altaria has Dragon Dance, and both Flygon are immune to Electric moves.
        </Paragraph>
        {findTrainer('Elite Four Drake') && (
          <TrainerCard trainer={findTrainer('Elite Four Drake')!} defaultExpanded hideActions movesLayout="2x2" />
        )}

        <h3 style={{ fontSize: '1rem', color: 'var(--color-text-primary)', margin: '24px 0 8px' }}>
          Champion Steven, <TypeBadgeInline type="Steel" /> <TypeBadgeInline type="Rock" />
        </h3>
        <Paragraph>
          Steven's ace is Metagross (Steel/Psychic), with Meteor Mash and Earthquake. In Gen 3 it is weak only to Fire and Ground. Claydol is weak to Water, Grass and Ice. Aggron (Steel/Rock) takes 4x damage from Ground and Fighting. Cradily (Rock/Grass) is weak to Ice, and Skarmory to Fire and Electric.
        </Paragraph>
        <Tip>
          <strong>Key threats:</strong> Earthquake from Swampert or another Ground type is the safest answer to Metagross. Fire types such as Blaziken also hit it super effectively, but Metagross's Earthquake hits them back super effectively.
        </Tip>
        {findTrainer('Champion Steven') && (
          <TrainerCard trainer={findTrainer('Champion Steven')!} defaultExpanded hideActions movesLayout="2x2" />
        )}

        <SectionHeading id="wally" title="Wally" />
        <Paragraph>
          Wally waits in Victory Road. His ace is Gardevoir, which uses Calm Mind before attacking with Psychic.
        </Paragraph>
        <Tip>
          <strong>Strategy:</strong> Dark types are immune to Psychic, and Steel types resist it. Bug, Ghost and Dark moves hit Gardevoir super effectively. Altaria has Dragon Dance, so hit it with Ice before it sets up.
        </Tip>
        {victoryRoadWally && (
          <TrainerCard trainer={victoryRoadWally} defaultExpanded hideActions movesLayout="2x2" />
        )}

        <SectionHeading id="rival" title="Rival" />
        <Paragraph>
          Your rival, May or Brendan, has the starter strong against yours. Their last battle is outside the Lilycove Department Store: Swellow (Level 31), two of Wailmer, Shroomish and Numel (Level 32), and their starter (Level 34).
        </Paragraph>
        <Tip>
          <strong>Strategy:</strong> Bring a counter for their starter: Water for Combusken, Grass for Marshtomp, Fire for Grovyle. Rock, Electric and Ice moves hit Swellow super effectively.
        </Tip>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          {findAllTrainers('Rival 4').map((trainer, i) => (
            <TrainerCard key={i} trainer={trainer} defaultExpanded={i === 0} hideActions movesLayout="2x2" />
          ))}
        </div>

        <SectionHeading id="tips" title="Nuzlocke Tips" />
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <Tip>
            <strong>Plan for Norman.</strong> Two Slaking with 160 base Attack make him the hardest early fight. Bring Protect and a Fighting type, and attack on the turns Slaking loafs.
          </Tip>
          <Tip>
            <strong>Keep a Pokemon for each HM.</strong> Victory Road needs Surf, Strength, Rock Smash and Waterfall, and Dive is needed to reach Sootopolis. If an HM user faints, you need another Pokemon that can learn the move.
          </Tip>
          <Tip>
            <strong>Watch for Dragon Dance.</strong> Winona's, Wally's and Drake's Altaria all have Dragon Dance. Lead with your Ice answer so it doesn't get a free turn.
          </Tip>
          <Tip>
            <strong>Surfing encounters repeat.</strong> Surfing on most of Routes 124 to 134 finds Tentacool and Wingull. Fishing gives you different Pokemon.
          </Tip>
        </div>

        </article>
      </main>

      <BackToTop />
      <RelatedLinks currentSlug="ruby-sapphire" />
      <AppFooter />
    </div>
  );
}
