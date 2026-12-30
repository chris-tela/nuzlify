import { usePageMeta } from '../../hooks/usePageMeta';
import { buildGuideBreadcrumb } from './guideBreadcrumb';
import { useImportantTrainers } from '../../hooks/useTrainers';
import { nthTrainer } from './guideTrainers';
import { StarterTypes, StarterVerdict } from './StarterBadges';
import { PublicNav } from '../../components/PublicNav';
import { AppFooter } from '../../components/AppFooter';
import { TrainerCard } from '../../components/TrainerCard';
import type { Trainer } from '../../types/trainer';
import { TABLE_OF_CONTENTS } from './orasData';
import { GuaranteedEncounters } from './GuaranteedEncounters';
import { guaranteed } from './guaranteed/omega-ruby-alpha-sapphire';
import { GuideRouteCard } from './GuideRouteCard';
import { SpriteImg, TypeBadgeInline, SectionHeading, Tip, BackToTop, BackToGuides, Paragraph , StartNuzlockeButton, RelatedLinks } from './GuideComponents';

export function ORASGuidePage() {
  usePageMeta({
    title: 'Pokemon Omega Ruby & Alpha Sapphire Nuzlocke Guide | Nuzlify',
    description:
      'Complete Nuzlocke guide for Pokemon Omega Ruby & Alpha Sapphire. Guaranteed encounters, Mega Evolution strategies, gym leader teams, Elite Four tips, DexNav encounters, and key encounter advice for your Gen 6 Hoenn remake Nuzlocke run.',
    canonical: 'https://nuzlify.com/guides/omega-ruby-alpha-sapphire',
    ogImage: 'https://nuzlify.com/images/games/omega-ruby.webp',
    jsonLd: [
      {
        '@context': 'https://schema.org',
        '@type': 'Article',
        headline: 'Pokemon Omega Ruby & Alpha Sapphire Nuzlocke Guide',
        description: 'Complete Nuzlocke guide for Pokemon Omega Ruby & Alpha Sapphire with guaranteed encounters, gym leader teams, Mega Evolution strategies, and encounter tips.',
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
      buildGuideBreadcrumb('Pokemon Omega Ruby & Alpha Sapphire Nuzlocke Guide', 'omega-ruby-alpha-sapphire'),
    ],
  });

  const { data: trainers, isLoading } = useImportantTrainers('omega-ruby');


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
            src="/images/games/omega-ruby.webp"
            alt="Pokemon Omega Ruby cover art"
            style={{
              width: '150px',
              height: 'auto',
              borderRadius: 'var(--radius-lg)',
              boxShadow: 'var(--shadow-lg)',
            }}
          />
          <img
            src="/images/games/alpha-sapphire.webp"
            alt="Pokemon Alpha Sapphire cover art"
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
          Pokemon Omega Ruby & Alpha Sapphire<br />Nuzlocke Guide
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

        <StartNuzlockeButton gameVersion="omega-ruby" />
        <SectionHeading id="overview" title="Overview" />
        <Paragraph>
          Omega Ruby and Alpha Sapphire remake Ruby and Sapphire with Gen 6 mechanics. Each move has its own physical or special category, the Fairy type exists, and you can Mega Evolve one Pokemon per battle. The Exp. Share, which a Devon worker gives you in Petalburg Woods, gives experience to your whole party.
        </Paragraph>
        <Paragraph>
          The DexNav shows hidden Pokemon in an area. Searching for the same species again and again makes it more likely that a hidden Pokemon has good IVs, an Egg Move or its Hidden Ability. Decide before the run whether DexNav encounters count under your rules.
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
              Swampert is Water/Ground, so its only weakness is Grass. Waterfall is now physical and uses its high Attack, and Mega Swampert has Swift Swim.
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
              Blaziken has Blaze, but Mega Blaziken gets Speed Boost, which raises its Speed every turn. It learns Brave Bird at Level 50 and Flare Blitz at Level 63. Both moves hurt the user with recoil.
            </p>
          </div>
          {/* Treecko */}
          <div className="card" style={{ padding: '14px', textAlign: 'center' }}>
            <SpriteImg name="Treecko" pokeId={252} size={64} />
            <div style={{ fontWeight: 700, fontSize: '0.9rem', color: 'var(--color-text-primary)', margin: '6px 0 4px' }}>
              Treecko
            </div>
            <StarterTypes types={['Grass']} />
            <StarterVerdict verdict="Solid" />
            <p style={{ fontSize: '0.82rem', color: 'var(--color-text-secondary)', lineHeight: 1.5, margin: 0 }}>
              Sceptile uses its Special Attack with Energy Ball (TM53) and Leaf Storm (Level 63). Mega Sceptile is Grass/Dragon with Lightning Rod, which makes it immune to Electric moves. Sceptile is frail and weak to five types.
            </p>
          </div>
        </div>

        <GuaranteedEncounters data={guaranteed} slug="omega-ruby-alpha-sapphire">
          <Tip>
            <strong>Feebas on Route 119:</strong> it only bites on certain tiles, so find one before you start fishing. The tables leave out the DexNav.
          </Tip>
        </GuaranteedEncounters>

        <SectionHeading id="gym-1" title="Gym 1: Roxanne" badge="Stone Badge" />
        <Paragraph>
          Water, Grass and Fighting moves hit Roxanne's Geodude and Nosepass super effectively. Both have Rock Tomb, which lowers your Speed, and Geodude's Sturdy lets it survive one hit from full HP.
        </Paragraph>
        <Tip>
          <strong>Key encounters:</strong> Mudkip and Lotad (Route 102, Alpha Sapphire) handle Roxanne. Shroomish (Petalburg Woods) has Absorb. Wingull (Route 104) has Water Gun but is weak to Rock moves.
        </Tip>
        <GuideRouteCard routeName="hoenn-route-102" gameName="omega-ruby" generation={6} />
        {findTrainer('Leader Roxanne') && (
          <TrainerCard trainer={findTrainer('Leader Roxanne')!} defaultExpanded hideActions movesLayout="2x2" />
        )}

        <SectionHeading id="gym-2" title="Gym 2: Brawly" badge="Knuckle Badge" />
        <Paragraph>
          Flying, Psychic and Fairy moves hit Machop and Makuhita super effectively. Both use Bulk Up to raise Attack and Defense, so knock them out before they stack it.
        </Paragraph>
        <Tip>
          <strong>Key encounters:</strong> Taillow (Route 104, Petalburg Woods) and Wingull (Route 104) have Flying moves. Ralts (Route 102) is a Psychic type. In Alpha Sapphire, Sableye (Granite Cave) is immune to Fighting moves.
        </Tip>
        <GuideRouteCard routeName="granite-cave-1f" gameName="omega-ruby" generation={6} />
        {findTrainer('Leader Brawly') && (
          <TrainerCard trainer={findTrainer('Leader Brawly')!} defaultExpanded hideActions movesLayout="2x2" />
        )}

        <SectionHeading id="gym-3" title="Gym 3: Wattson" badge="Dynamo Badge" />
        <Paragraph>
          Ground types are immune to Electric moves, and Magneton (Steel/Electric) takes 4x damage from Ground moves. All three of Wattson's Pokemon have Volt Switch, and Magnemite has Thunder Wave.
        </Paragraph>
        <Tip>
          <strong>Key encounters:</strong> Geodude (Granite Cave) and Marshtomp are part Ground and immune to Electric moves.
        </Tip>
        <GuideRouteCard routeName="granite-cave-1f" gameName="omega-ruby" generation={6} />
        {findTrainer('Leader Wattson') && (
          <TrainerCard trainer={findTrainer('Leader Wattson')!} defaultExpanded hideActions movesLayout="2x2" />
        )}

        <SectionHeading id="gym-4" title="Gym 4: Flannery" badge="Heat Badge" />
        <Paragraph>
          Water, Ground and Rock moves hit Flannery's team super effectively, and Numel (Fire/Ground) takes 4x from Water. All three use Sunny Day, which powers up Fire moves and weakens Water moves. Torkoal and Slugma have Overheat, and Numel's Simple doubles the effect of its Amnesia.
        </Paragraph>
        <Tip>
          <strong>Key encounters:</strong> Marshtomp takes neutral damage from Fire and hits back with Water and Ground moves. Geodude takes a quarter damage from Fire moves. You get Surf only after Norman.
        </Tip>
        <GuideRouteCard routeName="hoenn-route-112" gameName="omega-ruby" generation={6} />
        {findTrainer('Leader Flannery') && (
          <TrainerCard trainer={findTrainer('Leader Flannery')!} defaultExpanded hideActions movesLayout="2x2" />
        )}

        <SectionHeading id="gym-5" title="Gym 5: Norman" badge="Balance Badge" />
        <Paragraph>
          Norman has two Slaking with 160 base Attack. Truant makes them skip every other turn. Vigoroth has no Truant and attacks every turn. All three have Retaliate, which doubles in power if one of Norman's Pokemon fainted on the previous turn.
        </Paragraph>
        <Tip>
          <strong>Strategy:</strong> Use Protect or switch on the turns Slaking can act, and attack on the turns it loafs. Makuhita (Granite Cave) evolves into Hariyama, which hits Normal types super effectively. Ghost types are immune to Retaliate, but all three have Feint Attack, a Dark move.
        </Tip>
        <GuideRouteCard routeName="hoenn-route-117" gameName="omega-ruby" generation={6} />
        {findTrainer('Leader Norman') && (
          <TrainerCard trainer={findTrainer('Leader Norman')!} defaultExpanded hideActions movesLayout="2x2" />
        )}

        <SectionHeading id="gym-6" title="Gym 6: Winona" badge="Feather Badge" />
        <Paragraph>
          Altaria is Winona's ace, with Cotton Guard to raise its Defense, Roost to heal, and Earthquake for the Electric and Rock types you bring. Pelipper also has Roost. Skarmory has high Defense.
        </Paragraph>
        <Tip>
          <strong>Key encounters:</strong> Magnemite (Route 110) and Electrike (Routes 110 and 118) handle Swellow, Pelipper and Skarmory, but Altaria's Earthquake is super effective on them. Ice moves do 4x damage to Altaria. Fire and Electric moves hit Skarmory super effectively.
        </Tip>
        <GuideRouteCard routeName="hoenn-route-110" gameName="omega-ruby" generation={6} />
        {findTrainer('Leader Winona') && (
          <TrainerCard trainer={findTrainer('Leader Winona')!} defaultExpanded hideActions movesLayout="2x2" />
        )}

        <SectionHeading id="gym-7" title="Gym 7: Liza & Tate" badge="Mind Badge" />
        <Paragraph>
          Liza & Tate use Lunatone and Solrock together in a Double Battle. Lunatone has Calm Mind and Hypnosis, and Solrock has Rock Slide, Sunny Day and Solar Beam. Both know Psychic.
        </Paragraph>
        <Tip>
          <strong>Strategy:</strong> Dark types are immune to Psychic. Water and Grass moves hit both super effectively. In Gen 6, Surf also hits your own partner in a Double Battle, so pair your Surfer with a Water type or a Pokemon that can take the hit.
        </Tip>
        <GuideRouteCard routeName="hoenn-route-121" gameName="omega-ruby" generation={6} />
        {findTrainer('Liza & Tate') && (
          <TrainerCard trainer={findTrainer('Liza & Tate')!} defaultExpanded hideActions movesLayout="2x2" />
        )}

        <SectionHeading id="gym-8" title="Gym 8: Wallace" badge="Rain Badge" />
        <Paragraph>
          Grass and Electric moves hit most of Wallace's team. Milotic has Recover, Hydro Pump and Ice Beam, and Marvel Scale raises its Defense while it has a status condition. Whiscash is Water/Ground, so it is immune to Electric moves and takes 4x damage from Grass moves.
        </Paragraph>
        <Tip>
          <strong>Key encounters:</strong> Grass types such as Breloom or Sceptile handle most of the team, and Magneton or Manectric covers the pure Water types. Marvel Scale only raises Defense, so special Grass and Electric moves hit Milotic at full strength.
        </Tip>
        <GuideRouteCard routeName="hoenn-route-123" gameName="omega-ruby" generation={6} />
        {findTrainer('Leader Wallace') && (
          <TrainerCard trainer={findTrainer('Leader Wallace')!} defaultExpanded hideActions movesLayout="2x2" />
        )}

        <SectionHeading id="elite-four" title="Elite Four & Champion" />
        <Paragraph>
          The Elite Four are Level 50 to 55, and Champion Steven's Metagross (Level 59) Mega Evolves.
        </Paragraph>

        <h3 style={{ fontSize: '1rem', color: 'var(--color-text-primary)', margin: '24px 0 8px' }}>
          Sidney, <TypeBadgeInline type="Dark" />
        </h3>
        <Paragraph>
          Fighting, Bug and Fairy moves hit all five of Sidney's Pokemon super effectively, and Fairy types resist Dark moves. Mightyena has Sucker Punch and Sharpedo has Aqua Jet, both priority moves. Sharpedo's Rough Skin hurts Pokemon that make contact with it.
        </Paragraph>
        {findTrainer('Elite Four Sidney') && (
          <TrainerCard trainer={findTrainer('Elite Four Sidney')!} defaultExpanded hideActions movesLayout="2x2" />
        )}

        <h3 style={{ fontSize: '1rem', color: 'var(--color-text-primary)', margin: '24px 0 8px' }}>
          Phoebe, <TypeBadgeInline type="Ghost" />
        </h3>
        <Paragraph>
          Dark and Ghost moves hit Dusclops, both Banette and Dusknoir super effectively. Sableye is weak only to Fairy in Gen 6. Dusknoir carries Fire Punch, Ice Punch and Thunder Punch.
        </Paragraph>
        {findTrainer('Elite Four Phoebe') && (
          <TrainerCard trainer={findTrainer('Elite Four Phoebe')!} defaultExpanded hideActions movesLayout="2x2" />
        )}

        <h3 style={{ fontSize: '1rem', color: 'var(--color-text-primary)', margin: '24px 0 8px' }}>
          Glacia, <TypeBadgeInline type="Ice" />
        </h3>
        <Paragraph>
          Fire, Rock and Steel moves hit Glacia's Glalie and Froslass super effectively. Froslass is Ice/Ghost, so Fighting and Normal moves can't touch it. Walrein is part Water, so Fire and Steel moves only do neutral damage to it, and it has Sheer Cold, which knocks out in one hit if it lands.
        </Paragraph>
        {findTrainer('Elite Four Glacia') && (
          <TrainerCard trainer={findTrainer('Elite Four Glacia')!} defaultExpanded hideActions movesLayout="2x2" />
        )}

        <h3 style={{ fontSize: '1rem', color: 'var(--color-text-primary)', margin: '24px 0 8px' }}>
          Drake, <TypeBadgeInline type="Dragon" />
        </h3>
        <Paragraph>
          Ice moves do 4x damage to Altaria, both Flygon and Salamence. Kingdra (Water/Dragon) takes neutral damage from Ice and is weak only to Dragon and Fairy. Fairy types are immune to Dragon moves, but Altaria has Moonblast.
        </Paragraph>
        {findTrainer('Elite Four Drake') && (
          <TrainerCard trainer={findTrainer('Elite Four Drake')!} defaultExpanded hideActions movesLayout="2x2" />
        )}

        <h3 style={{ fontSize: '1rem', color: 'var(--color-text-primary)', margin: '24px 0 8px' }}>
          Champion Steven, <TypeBadgeInline type="Steel" /> <TypeBadgeInline type="Rock" />
        </h3>
        <Paragraph>
          Steven's Metagross Mega Evolves, and Mega Metagross's Tough Claws powers up its contact moves, including Meteor Mash and Bullet Punch. In Gen 6, Steel/Psychic is weak to Fire, Ground, Ghost and Dark. Aggron (Steel/Rock) takes 4x damage from Ground and Fighting.
        </Paragraph>
        <Tip>
          <strong>Key threats:</strong> Metagross's Bullet Punch always goes first. Bring a bulky Ground, Fire, Ghost or Dark type that can take a Meteor Mash. Cradily (Rock/Grass) is weak to Ice, Fighting, Bug and Steel.
        </Tip>
        {findTrainer('Champion Steven') && (
          <TrainerCard trainer={findTrainer('Champion Steven')!} defaultExpanded hideActions movesLayout="2x2" />
        )}

        <SectionHeading id="evil-team" title="Team Magma & Aqua" />
        <Paragraph>
          You fight Team Magma in Omega Ruby and Team Aqua in Alpha Sapphire.
        </Paragraph>

        <h3 style={{ fontSize: '1rem', color: 'var(--color-text-primary)', margin: '24px 0 8px' }}>
          Maxie (Team Magma)
        </h3>
        <Paragraph>
          Maxie's ace is Camerupt (Fire/Ground), which takes 4x damage from Water moves. At Seafloor Cavern it holds the Cameruptite and Mega Evolves. Weezing has Explosion.
        </Paragraph>
        {findTrainer('Magma Leader Maxie', 1) && (
          <TrainerCard trainer={findTrainer('Magma Leader Maxie', 1)!} defaultExpanded hideActions movesLayout="2x2" />
        )}
        {findTrainer('Magma Leader Maxie', 2) && (
          <TrainerCard trainer={findTrainer('Magma Leader Maxie', 2)!} defaultExpanded={false} hideActions movesLayout="2x2" />
        )}

        <h3 style={{ fontSize: '1rem', color: 'var(--color-text-primary)', margin: '24px 0 8px' }}>
          Archie (Team Aqua)
        </h3>
        <Paragraph>
          Archie's ace is Sharpedo (Water/Dark). At Seafloor Cavern it holds the Sharpedonite and Mega Evolves. Electric, Grass, Fighting, Bug and Fairy moves hit it super effectively.
        </Paragraph>
        {findTrainer('Aqua Leader Archie', 1) && (
          <TrainerCard trainer={findTrainer('Aqua Leader Archie', 1)!} defaultExpanded hideActions movesLayout="2x2" />
        )}
        {findTrainer('Aqua Leader Archie', 2) && (
          <TrainerCard trainer={findTrainer('Aqua Leader Archie', 2)!} defaultExpanded={false} hideActions movesLayout="2x2" />
        )}

        <h3 style={{ fontSize: '1rem', color: 'var(--color-text-primary)', margin: '24px 0 8px' }}>
          Admin Final Battles
        </h3>
        <Paragraph>
          From Mt. Pyre on, Courtney uses a lone Camerupt and Matt a lone Sharpedo. Bring a Water type for Camerupt, or an Electric or Grass type for Sharpedo.
        </Paragraph>
        {findTrainer('Magma Admin Courtney', 3) && (
          <TrainerCard trainer={findTrainer('Magma Admin Courtney', 3)!} defaultExpanded={false} hideActions movesLayout="2x2" />
        )}
        {findTrainer('Aqua Admin Matt', 3) && (
          <TrainerCard trainer={findTrainer('Aqua Admin Matt', 3)!} defaultExpanded={false} hideActions movesLayout="2x2" />
        )}

        <SectionHeading id="rival" title="Rival" />
        <Paragraph>
          Your rival, May or Brendan, has the starter with a type advantage over yours. In Lilycove they use Swellow, two of Wailord, Breloom and Magcargo, and their fully evolved starter at Level 39.
        </Paragraph>
        <Tip>
          <strong>Strategy:</strong> Bring a counter for their starter: Water or Ground for Blaziken, Grass for Swampert, and Fire, Ice or Flying for Sceptile. Rock, Electric and Ice moves hit Swellow super effectively.
        </Tip>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          {findAllTrainers('Rival 4').map((trainer, i) => (
            <TrainerCard key={i} trainer={trainer} defaultExpanded={i === 0} hideActions movesLayout="2x2" />
          ))}
        </div>

        <SectionHeading id="wally" title="Wally" />
        <Paragraph>
          Wally first battles you in Mauville with a Ralts. In Victory Road his ace is Gallade, which holds the Galladite, Mega Evolves, and has Swords Dance, Close Combat and Psycho Cut.
        </Paragraph>
        <Tip>
          <strong>Strategy:</strong> Gallade (Psychic/Fighting) is weak to Flying, Ghost and Fairy. Ghost types are immune to Close Combat, and Fairy types resist it. Ground types handle Magneton, and Ice moves do 4x to Altaria.
        </Tip>
        {findTrainer('Wally 1') && (
          <TrainerCard trainer={findTrainer('Wally 1')!} defaultExpanded={false} hideActions movesLayout="2x2" />
        )}
        {findTrainer('Wally 2') && (
          <TrainerCard trainer={findTrainer('Wally 2')!} defaultExpanded hideActions movesLayout="2x2" />
        )}

        <SectionHeading id="tips" title="Nuzlocke Tips" />
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <Tip>
            <strong>Your starter can Mega Evolve.</strong> Steven gives you its Mega Stone on Route 120, just before Winona's Gym. You can only Mega Evolve one Pokemon per battle.
          </Tip>
          <Tip>
            <strong>Moves have their own category now.</strong> Gyarados's Waterfall uses its Attack, and Gengar's Shadow Ball uses its Special Attack. Check each move before you judge a Pokemon by its stats.
          </Tip>
          <Tip>
            <strong>Decide on the Exp. Share.</strong> It gives experience to your whole party and can leave you over-leveled. Turn it off for a harder run.
          </Tip>
          <Tip>
            <strong>Fairy types help against Dragon and Fighting.</strong> Fairy is immune to Dragon and resists Fighting, Dark and Bug. Gardevoir (Psychic/Fairy), Mawile (Steel/Fairy) and Azumarill (Water/Fairy) are Fairy types.
          </Tip>
          <Tip>
            <strong>The rematch is much harder.</strong> After the Delta Episode, the Elite Four and Steven have new Pokemon around Level 70 to 79.
          </Tip>
        </div>

        </article>
      </main>

      <BackToTop />
      <RelatedLinks currentSlug="omega-ruby-alpha-sapphire" />
      <AppFooter />
    </div>
  );
}
