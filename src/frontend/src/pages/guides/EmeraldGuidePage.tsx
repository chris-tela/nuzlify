import { useMemo } from 'react';
import { usePageMeta } from '../../hooks/usePageMeta';
import { buildGuideBreadcrumb } from './guideBreadcrumb';
import { useImportantTrainers } from '../../hooks/useTrainers';
import { nthTrainer } from './guideTrainers';
import { StarterTypes, StarterVerdict } from './StarterBadges';
import { PublicNav } from '../../components/PublicNav';
import { AppFooter } from '../../components/AppFooter';
import { TrainerCard } from '../../components/TrainerCard';
import type { Trainer } from '../../types/trainer';
import { TABLE_OF_CONTENTS } from './emeraldData';
import { GuaranteedEncounters } from './GuaranteedEncounters';
import { guaranteed } from './guaranteed/emerald';
import { GuideRouteCard } from './GuideRouteCard';
import { SpriteImg, TypeBadgeInline, SectionHeading, Tip, BackToTop, BackToGuides, Paragraph , StartNuzlockeButton, RelatedLinks } from './GuideComponents';
const coverArt = '/images/games/emerald.webp';

export function EmeraldGuidePage() {
  usePageMeta({
    title: 'Pokemon Emerald Nuzlocke Guide | Nuzlify',
    description:
      'Complete Nuzlocke guide for Pokemon Emerald. Guaranteed encounters, gym leader teams, Elite Four strategies, starter analysis, and key encounter advice for your Gen 3 Nuzlocke run.',
    canonical: 'https://nuzlify.com/guides/emerald',
    ogImage: 'https://nuzlify.com/images/games/emerald.webp',
    jsonLd: [
      {
        '@context': 'https://schema.org',
        '@type': 'Article',
        headline: 'Pokemon Emerald Nuzlocke Guide',
        description: 'Complete Nuzlocke guide for Pokemon Emerald with guaranteed encounters, gym leader teams, strategies, and encounter tips.',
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
      buildGuideBreadcrumb('Pokemon Emerald Nuzlocke Guide', 'emerald'),
    ],
  });

  const { data: trainers, isLoading } = useImportantTrainers('emerald');


  const findTrainer = (name: string, n = 1) => nthTrainer(trainers, name, n);

  // Wally is fought twice (Mauville City, Victory Road) under the same name; this section covers Victory Road.
  const victoryRoadWally =
    trainers?.find((t) => t.trainer_name === 'Pokémon Trainer Wally' && t.location === 'Victory Road') ?? null;

  const finalRivals = useMemo(() => {
    if (!trainers) return [];
    const rivals = trainers.filter(t => t.trainer_name === 'Rival');
    const byFilter: Record<string, Trainer[]> = {};
    for (const r of rivals) {
      const filter = r.starter_filter || 'unknown';
      if (!byFilter[filter]) byFilter[filter] = [];
      byFilter[filter].push(r);
    }
    return Object.values(byFilter).map(group => {
      return group.reduce((best, curr) => {
        const bestMax = Math.max(...(best.pokemon || []).map((p) => p.level || 0));
        const currMax = Math.max(...(curr.pokemon || []).map((p) => p.level || 0));
        return currMax > bestMax ? curr : best;
      });
    });
  }, [trainers]);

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
        <img
          src={coverArt}
          alt="Pokemon Emerald cover art"
          style={{
            width: '160px',
            height: 'auto',
            borderRadius: 'var(--radius-lg)',
            boxShadow: 'var(--shadow-lg)',
            marginBottom: '20px',
          }}
        />
        <h1 style={{
          fontFamily: 'var(--font-pokemon)',
          fontSize: '1rem',
          color: 'var(--color-text-primary)',
          marginBottom: '12px',
          lineHeight: 1.6,
        }}>
          Pokemon Emerald<br />Nuzlocke Guide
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

        <StartNuzlockeButton gameVersion="emerald" />
        <SectionHeading id="overview" title="Overview" />
        <Paragraph>
          Emerald changes Ruby and Sapphire in ways that matter for a Nuzlocke. You fight both Team Aqua and Team Magma, Juan is the eighth Gym Leader with Wallace as Champion, and every Gym Leader except Juan has one or two more Pokemon than in Ruby and Sapphire.
        </Paragraph>
        <Paragraph>
          In Gen 3 a move's type decides whether it is physical or special. Fire, Water, Grass, Electric, Ice, Psychic, Dragon and Dark moves are special. Normal, Fighting, Flying, Poison, Ground, Rock, Bug, Ghost and Steel moves are physical. Before you build around a Pokemon, check that its better attacking stat matches the types of its moves.
        </Paragraph>

        <SectionHeading id="starters" title="Starter Pokemon" />
        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))',
          gap: '16px',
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
              Swampert is Water/Ground, so its only weakness is Grass. Water moves hit Roxanne, Flannery and Tate & Liza's Solrock and Lunatone super effectively, and Ground typing makes it immune to Wattson's Electric moves.
            </p>
          </div>

          {/* Torchic */}
          <div className="card" style={{ padding: '14px', textAlign: 'center' }}>
            <SpriteImg name="Torchic" pokeId={255} size={64} />
            <div style={{ fontWeight: 700, fontSize: '0.9rem', color: 'var(--color-text-primary)', margin: '6px 0 4px' }}>
              Torchic
            </div>
            <StarterTypes types={['Fire']} />
            <span style={{
              display: 'inline-block',
              fontSize: '0.65rem',
              fontWeight: 700,
              padding: '2px 8px',
              borderRadius: 'var(--radius-sm)',
              backgroundColor: '#2980B9',
              color: '#FFF',
              marginBottom: '8px',
            }}>
              Strong Choice
            </span>
            <p style={{ fontSize: '0.82rem', color: 'var(--color-text-secondary)', lineHeight: 1.5, margin: 0 }}>
              Blaziken is Fire/Fighting, but its Attack (120) is higher than its Special Attack (110), and Fire moves are special in Gen 3. It learns Blaze Kick at Level 36 and Sky Uppercut only at Level 59. Torchic has a hard time against Roxanne's Rock types.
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
              Sceptile is fast, and its Special Attack (105) suits Grass moves, which are special in Gen 3. Leaf Blade uses that stat. Flannery's Fire types, Winona's Flying types and Drake's Dragon types all resist Grass, so you need other coverage.
            </p>
          </div>
        </div>

        <GuaranteedEncounters data={guaranteed} slug="emerald">
          <Tip>
            <strong>Repel trick:</strong> Surf on Route 134 with a Repel active and a Level 31 to 35 Pokemon in front. Wingull and Pelipper stop at Level 30 there, so only Tentacool can appear.
          </Tip>
        </GuaranteedEncounters>

        <SectionHeading id="gym-1" title="Gym 1: Roxanne" badge="Stone Badge" />
        <Paragraph>
          Roxanne's two Geodude and Nosepass are weak to Water, Grass, Fighting, Ground and Steel. Nosepass holds an Oran Berry, and all three have Rock Tomb, which lowers your Speed.
        </Paragraph>
        <Tip>
          <strong>Key encounters:</strong> Lotad (Route 102) is Water/Grass, and both types hit Rock super effectively. Shroomish (Petalburg Woods) hits Rock types super effectively with Absorb. Wingull (Route 104) has Water Gun but is weak to Rock Tomb, so use it carefully. If you picked Torchic, catch Lotad or Shroomish for this fight.
        </Tip>
        <GuideRouteCard routeName="hoenn-route-102" gameName="emerald" generation={3} />
        {findTrainer('Leader Roxanne') && (
          <TrainerCard trainer={findTrainer('Leader Roxanne')!} defaultExpanded hideActions movesLayout="2x2" />
        )}

        <SectionHeading id="gym-2" title="Gym 2: Brawly" badge="Knuckle Badge" />
        <Paragraph>
          Makuhita is Brawly's ace: Bulk Up raises its Attack and Defense, Vital Throw never misses, and Reversal hits harder as its HP drops. Meditite has Focus Punch and sets up Reflect and Light Screen. Flying and Psychic moves hit all three super effectively.
        </Paragraph>
        <Tip>
          <strong>Key encounters:</strong> Taillow (Route 104, Petalburg Woods, Route 116) has Flying moves and the Guts ability. Ralts (Route 102) evolves into Kirlia and learns Psychic moves. Wingull resists Fighting moves. Abra (Granite Cave, Route 116) is a Psychic type that only knows Teleport until it evolves.
        </Tip>
        <GuideRouteCard routeName="granite-cave-1f" gameName="emerald" generation={3} />
        {findTrainer('Leader Brawly') && (
          <TrainerCard trainer={findTrainer('Leader Brawly')!} defaultExpanded hideActions movesLayout="2x2" />
        )}

        <SectionHeading id="gym-3" title="Gym 3: Wattson" badge="Dynamo Badge" />
        <Paragraph>
          Magneton and Manectric both have Thunder Wave, Magneton adds Supersonic and Sonic Boom, and Voltorb can Selfdestruct. Ground types are immune to Electric moves.
        </Paragraph>
        <Tip>
          <strong>Key encounters:</strong> Geodude (Granite Cave) is Rock/Ground and immune to Electric moves. Marshtomp is Water/Ground and does the same job. Avoid Water and Flying types here.
        </Tip>
        <GuideRouteCard routeName="granite-cave-1f" gameName="emerald" generation={3} />
        {findTrainer('Leader Wattson') && (
          <TrainerCard trainer={findTrainer('Leader Wattson')!} defaultExpanded hideActions movesLayout="2x2" />
        )}

        <SectionHeading id="gym-4" title="Gym 4: Flannery" badge="Heat Badge" />
        <Paragraph>
          All four of Flannery's Pokemon know Overheat and Sunny Day. Sun powers up Fire moves and weakens Water moves. Overheat lowers the user's Special Attack, but Torkoal holds a White Herb that restores it once. Numel has Magnitude.
        </Paragraph>
        <Tip>
          <strong>Key encounters:</strong> Marshtomp's Water moves hit all four super effectively, even when the sun weakens them. Tentacool (Old Rod on Routes 106, 109 and 110) gives you another Water type. Geodude takes a quarter damage from Fire moves and hits back with Rock moves.
        </Tip>
        <GuideRouteCard routeName="hoenn-route-112" gameName="emerald" generation={3} />
        {findTrainer('Leader Flannery') && (
          <TrainerCard trainer={findTrainer('Leader Flannery')!} defaultExpanded hideActions movesLayout="2x2" />
        )}

        <SectionHeading id="gym-5" title="Gym 5: Norman" badge="Balance Badge" />
        <Paragraph>
          Slaking's Truant makes it skip every other turn, but Facade hits hard on the turns it acts, and Counter punishes physical attacks. Vigoroth has no Truant. Linoone can use Belly Drum, and Spinda's Teeter Dance confuses your Pokemon. Fighting is the only type that hits Normal types super effectively.
        </Paragraph>
        <Tip>
          <strong>Key encounters:</strong> Makuhita (Granite Cave) evolves into Hariyama, a bulky Fighting type. Machop is on Fiery Path and Jagged Pass. Against Slaking, use Protect or a switch on the turns it can act and attack on the turns it loafs.
        </Tip>
        <GuideRouteCard routeName="fiery-path" gameName="emerald" generation={3} />
        {findTrainer('Leader Norman') && (
          <TrainerCard trainer={findTrainer('Leader Norman')!} defaultExpanded hideActions movesLayout="2x2" />
        )}

        <SectionHeading id="gym-6" title="Gym 6: Winona" badge="Feather Badge" />
        <Paragraph>
          Altaria is the threat: Dragon Dance raises its Attack and Speed, and it has Earthquake and DragonBreath. Tropius uses Sunny Day with SolarBeam, and Swablu has Perish Song. Skarmory's high Defense makes it hard to hurt with physical moves. Electric and Ice moves cover most of the team.
        </Paragraph>
        <Tip>
          <strong>Key encounters:</strong> Magnemite (New Mauville) evolves into Magneton, which resists Flying moves, but Altaria's Earthquake is 4x effective on it. Electrike and Manectric are on Route 118. Ice moves are 4x effective on Altaria. Ground moves miss most of her team, and her Flying types resist Fighting.
        </Tip>
        <GuideRouteCard routeName="hoenn-route-118" gameName="emerald" generation={3} />
        {findTrainer('Leader Winona') && (
          <TrainerCard trainer={findTrainer('Leader Winona')!} defaultExpanded hideActions movesLayout="2x2" />
        )}

        <SectionHeading id="gym-7" title="Gym 7: Tate & Liza" badge="Mind Badge" />
        <Paragraph>
          This is a Double Battle, and Emerald adds Claydol and Xatu to Ruby and Sapphire's Solrock and Lunatone. Claydol's Earthquake hits both of your Pokemon, Xatu has Psychic and Confuse Ray, and Lunatone has Hypnosis. Dark and Water moves cover the team.
        </Paragraph>
        <Tip>
          <strong>Key encounters:</strong> Swampert's Surf hits both opponents and is super effective on Solrock and Lunatone. Absol (Route 120) is a Dark type. Carvanha (Route 118) evolves into Sharpedo, which is Water/Dark. Pair your Surfer with a Flying type or a Pokemon with Levitate so Earthquake can't hit it.
        </Tip>
        <GuideRouteCard routeName="mossdeep-city" gameName="emerald" generation={3} />
        {findTrainer('Leader Tate&Liza') && (
          <TrainerCard trainer={findTrainer('Leader Tate&Liza')!} defaultExpanded hideActions movesLayout="2x2" />
        )}

        <SectionHeading id="gym-8" title="Gym 8: Juan" badge="Rain Badge" />
        <Paragraph>
          Kingdra is Water/Dragon, so only Dragon moves hit it super effectively. It uses Double Team, and Rest with a Chesto Berry. Crawdaunt hits hard with Crabhammer and can Taunt. Electric and Grass moves cover the rest of the team.
        </Paragraph>
        <Tip>
          <strong>Key encounters:</strong> Manectric or Magneton handles Luvdisc, Sealeo and Crawdaunt. Whiscash is Water/Ground and immune to Electric moves, so bring a Grass type such as Breloom or Ludicolo. For Kingdra, use your strongest neutral attacks, or Toxic.
        </Tip>
        <GuideRouteCard routeName="hoenn-route-124" gameName="emerald" generation={3} />
        {findTrainer('Leader Juan') && (
          <TrainerCard trainer={findTrainer('Leader Juan')!} defaultExpanded hideActions movesLayout="2x2" />
        )}

        <SectionHeading id="wally" title="Wally" />
        <Paragraph>
          Wally waits in Victory Road. His ace is Gardevoir, which uses Calm Mind to raise its Special Attack and Special Defense before attacking with Psychic. Knock it out before it sets up.
        </Paragraph>
        <Tip>
          <strong>Strategy:</strong> A Dark type such as Absol or Mightyena is immune to Gardevoir's Psychic. Magneton has Thunderbolt. Altaria has Dragon Dance, so hit it with Ice before it sets up. Fire, Ice, Flying and Psychic moves hit Roselia super effectively, and a Ground type handles Magneton.
        </Tip>
        {victoryRoadWally && (
          <TrainerCard trainer={victoryRoadWally} defaultExpanded hideActions movesLayout="2x2" />
        )}

        <SectionHeading id="elite-four" title="Elite Four & Champion" />
        <Paragraph>
          You fight the Elite Four in order, and the four members' aces are Level 49 to 55, with Wallace's Milotic at 58. Compared with Ruby and Sapphire, Sidney has Crawdaunt in place of Sharpedo, and Drake has Kingdra in place of one Flygon.
        </Paragraph>

        <h3 style={{ fontSize: '1rem', color: 'var(--color-text-primary)', margin: '24px 0 8px' }}>
          Sidney, <TypeBadgeInline type="Dark" />
        </h3>
        <Paragraph>
          Fighting and Bug moves hit all five of Sidney's Pokemon super effectively. Mightyena's Intimidate lowers your Attack when it comes in, Absol has Swords Dance, and Crawdaunt has Surf, so Fire and Ground types are not safe against it.
        </Paragraph>
        {findTrainer('Elite Four Sidney') && (
          <TrainerCard trainer={findTrainer('Elite Four Sidney')!} defaultExpanded hideActions movesLayout="2x2" />
        )}

        <h3 style={{ fontSize: '1rem', color: 'var(--color-text-primary)', margin: '24px 0 8px' }}>
          Phoebe, <TypeBadgeInline type="Ghost" />
        </h3>
        <Paragraph>
          Dark and Ghost moves hit Dusclops and Banette super effectively. Sableye is Dark/Ghost and has no weaknesses in Gen 3. Her last Dusclops carries Ice Beam, Rock Slide and Earthquake, and one Banette has Will-O-Wisp. A burn halves the damage of physical moves.
        </Paragraph>
        {findTrainer('Elite Four Phoebe') && (
          <TrainerCard trainer={findTrainer('Elite Four Phoebe')!} defaultExpanded hideActions movesLayout="2x2" />
        )}

        <h3 style={{ fontSize: '1rem', color: 'var(--color-text-primary)', margin: '24px 0 8px' }}>
          Glacia, <TypeBadgeInline type="Ice" />
        </h3>
        <Paragraph>
          Fighting and Rock moves hit her whole team super effectively. Sealeo and Walrein are part Water, so Electric moves are super effective on them, while Fire and Steel moves only do neutral damage. Walrein has Sheer Cold, a move that knocks out in one hit if it lands, and one Glalie has Explosion.
        </Paragraph>
        {findTrainer('Elite Four Glacia') && (
          <TrainerCard trainer={findTrainer('Elite Four Glacia')!} defaultExpanded hideActions movesLayout="2x2" />
        )}

        <h3 style={{ fontSize: '1rem', color: 'var(--color-text-primary)', margin: '24px 0 8px' }}>
          Drake, <TypeBadgeInline type="Dragon" />
        </h3>
        <Paragraph>
          Ice moves are super effective on four of Drake's five Pokemon. Kingdra is the exception: only Dragon moves hit it super effectively, and it can use Dragon Dance. Salamence's Intimidate lowers your Attack, so special Ice moves such as Ice Beam work best on it.
        </Paragraph>
        {findTrainer('Elite Four Drake') && (
          <TrainerCard trainer={findTrainer('Elite Four Drake')!} defaultExpanded hideActions movesLayout="2x2" />
        )}

        <h3 style={{ fontSize: '1rem', color: 'var(--color-text-primary)', margin: '24px 0 8px' }}>
          Champion Wallace, <TypeBadgeInline type="Water" />
        </h3>
        <Paragraph>
          Wallace's ace is Milotic, with high Special Defense, Recover, Toxic and Ice Beam. Electric and Grass moves are special in Gen 3, so Milotic's Special Defense blunts them. Ludicolo is Water/Grass and takes neutral damage from Electric moves.
        </Paragraph>
        <Tip>
          <strong>Key threat:</strong> Milotic can Recover through most special attacks, so poison it with Toxic or hit it with strong physical moves. Gyarados has Intimidate and Dragon Dance, and Electric moves are 4x effective on it, but it carries Earthquake. Whiscash is immune to Electric moves, so you need a Grass move for it.
        </Tip>
        {findTrainer('Champion Wallace') && (
          <TrainerCard trainer={findTrainer('Champion Wallace')!} defaultExpanded hideActions movesLayout="2x2" />
        )}

        <SectionHeading id="rival" title="Rival" />
        <Paragraph>
          Your rival, May or Brendan, always has the starter with a type advantage over yours. Their last battle, in Lilycove City, is Level 31 to 34.
        </Paragraph>
        <Tip>
          <strong>Strategy:</strong> Their starter is the Level 34 ace, so bring a counter for it. The rest of the team is Tropius with two of Pelipper, Ludicolo and Slugma, depending on your starter.
        </Tip>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          {finalRivals.map((trainer, i) => (
            <TrainerCard key={i} trainer={trainer} defaultExpanded={i === 0} hideActions movesLayout="2x2" />
          ))}
        </div>

        <SectionHeading id="tips" title="Nuzlocke Tips" />
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <Tip>
            <strong>Tate & Liza's Double Battle is the hardest gym.</strong> Claydol's Earthquake hits both of your Pokemon. Pair your Surfer with a Flying type or a Pokemon with Levitate.
          </Tip>
          <Tip>
            <strong>Swellow uses its status to its advantage.</strong> Guts raises Attack by 50% while Swellow has a status condition, and Facade doubles in power when it is burned, poisoned or paralyzed. Taillow is on Route 104, Petalburg Woods, Route 116 and Route 115.
          </Tip>
          <Tip>
            <strong>Plan for Water at the end.</strong> Juan and Wallace both lead Water teams, and each has a Water/Ground Whiscash that is immune to Electric moves. Bring an Electric type and a Grass type.
          </Tip>
        </div>

        </article>
      </main>

      <BackToTop />
      <RelatedLinks currentSlug="emerald" />
      <AppFooter />
    </div>
  );
}
