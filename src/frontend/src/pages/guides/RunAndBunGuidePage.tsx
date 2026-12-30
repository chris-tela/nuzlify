import { usePageMeta } from '../../hooks/usePageMeta';
import { buildGuideBreadcrumb } from './guideBreadcrumb';
import { useImportantTrainers } from '../../hooks/useTrainers';
import { nthTrainer, trainersNamed } from './guideTrainers';
import { StarterTypes, StarterVerdict } from './StarterBadges';
import { PublicNav } from '../../components/PublicNav';
import { AppFooter } from '../../components/AppFooter';
import { TrainerCard } from '../../components/TrainerCard';
import { GuideRouteCard } from './GuideRouteCard';
import { TABLE_OF_CONTENTS, LEVEL_CAPS, BOSS_CAPS } from './runAndBunData';
import { GuaranteedEncounters } from './GuaranteedEncounters';
import { guaranteed } from './guaranteed/run-and-bun';
import { SpriteImg, SectionHeading, Tip, BackToTop, BackToGuides, Paragraph, StartNuzlockeButton, RelatedLinks } from './GuideComponents';

const GAME = 'run-and-bun';
// Run & Bun runs on Gen 8 mechanics: Fairy type, physical/special split, Megas.
const GEN = 8;

export function RunAndBunGuidePage() {
  usePageMeta({
    title: 'Pokemon Run & Bun Nuzlocke Guide & Tracker | Nuzlify',
    description:
      'Complete Nuzlocke guide and tracker for Pokemon Run & Bun. Guaranteed encounters, every gym leader, Elite Four and Champion Wallace team, the official level caps, Team Magma and Aqua bosses, key encounters, and starter analysis, plus a free Nuzlocke tracker with route encounters, trainer teams and a damage calculator.',
    canonical: 'https://nuzlify.com/guides/run-and-bun',
    ogImage: 'https://nuzlify.com/images/games/run-and-bun.webp',
    jsonLd: [
      {
        '@context': 'https://schema.org',
        '@type': 'Article',
        headline: 'Pokemon Run & Bun Nuzlocke Guide',
        description: 'Complete Nuzlocke guide for Pokemon Run & Bun with guaranteed encounters, boss teams, official level caps, and strategies.',
        datePublished: '2026-12-05',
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
      buildGuideBreadcrumb('Pokemon Run & Bun Nuzlocke Guide', 'run-and-bun'),
    ],
  });

  const { data: trainers, isLoading } = useImportantTrainers(GAME);

  const renderLeader = (name: string, n = 1) => {
    const trainer = nthTrainer(trainers, name, n);
    return trainer && <TrainerCard trainer={trainer} defaultExpanded hideActions movesLayout="2x2" />;
  };

  const renderAll = (name: string, location?: string, expandFirst = true) => (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      {trainersNamed(trainers, name, location).map((trainer, i) => (
        <TrainerCard key={trainer.id} trainer={trainer} defaultExpanded={expandFirst && i === 0} hideActions movesLayout="2x2" />
      ))}
    </div>
  );

  const subHeading = (title: string) => (
    <h3 style={{ fontFamily: 'var(--font-pokemon)', fontSize: '0.75rem', color: 'var(--color-text-primary)', marginTop: '24px' }}>
      {title}
    </h3>
  );

  const starterCard = (name: string, pokeId: number, types: string[], verdict: 'Recommended' | 'Strong' | 'Challenging', text: string) => (
    <div className="card" style={{ padding: '14px', textAlign: 'center' }}>
      <SpriteImg name={name} pokeId={pokeId} size={64} />
      <div style={{ fontWeight: 700, fontSize: '0.9rem', color: 'var(--color-text-primary)', margin: '6px 0 4px' }}>{name}</div>
      <StarterTypes types={types} />
      <StarterVerdict verdict={verdict} />
      <p style={{ fontSize: '0.82rem', color: 'var(--color-text-secondary)', lineHeight: 1.5, margin: 0 }}>{text}</p>
    </div>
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
        <figure style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '8px', margin: '0 0 20px' }}>
          <img
            src="/images/games/run-and-bun.webp"
            alt="Pokemon Run & Bun box art"
            style={{
              width: '180px',
              height: 'auto',
              borderRadius: 'var(--radius-lg)',
              boxShadow: 'var(--shadow-lg)',
            }}
          />
          <figcaption style={{ fontSize: '0.75rem', color: 'var(--color-text-secondary)' }}>
            Box art by{' '}
            <a href="https://www.reddit.com/user/PraiseDannyWoodhead/" target="_blank" rel="noopener noreferrer">
              u/PraiseDannyWoodhead
            </a>
          </figcaption>
        </figure>
        <h1 style={{
          fontFamily: 'var(--font-pokemon)',
          fontSize: '1rem',
          color: 'var(--color-text-primary)',
          marginBottom: '12px',
          lineHeight: 1.6,
        }}>
          Pokemon Run & Bun<br />Nuzlocke Guide
        </h1>
      </section>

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
          Pokemon Run & Bun is a difficulty hack of Pokemon Emerald. The story still runs through Hoenn, but the wild Pokemon come from every generation up to Gen 8, every trainer has a hand-built team with items, natures and abilities, and the game runs on Gen 8 battle mechanics: Fairy type, the physical/special split, Mega Evolution and modern abilities.
        </Paragraph>
        <Paragraph>
          The route order is not vanilla Emerald's. After Petalburg you sail to Dewford and Slateport first, so <strong>Brawly is the first gym and Roxanne the second</strong>. Norman comes before Flannery, Juan is the eighth leader, and <strong>Wallace is the Champion</strong>.
        </Paragraph>
        <Paragraph>
          The battle style is forced to Set, and you cannot open the bag during trainer battles, so held items are your only in-battle healing. EVs are removed from the game. Gym trainers and leaders heal your party before the fight.
        </Paragraph>

        <SectionHeading id="level-caps" title="Level Caps" />
        <Paragraph>
          Run & Bun enforces its own level caps. Once a Pokemon reaches the cap, it stops gaining experience in battle and at the Day Care, and the Endless Candy stops working. Each boss you beat raises the cap. Rare Candies can push past it, but they are rare and limited. These are the bosses and caps from the hack's Mechanic Changes document:
        </Paragraph>
        <div className="card" style={{ padding: '12px 16px', margin: '16px 0' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.85rem' }}>
            <thead>
              <tr style={{ textAlign: 'left', color: 'var(--color-text-secondary)' }}>
                <th style={{ padding: '4px 0' }}>Boss</th>
                <th style={{ padding: '4px 0', textAlign: 'right' }}>Level cap</th>
              </tr>
            </thead>
            <tbody>
              {BOSS_CAPS.map(([boss, cap]) => (
                <tr key={boss} style={{ borderTop: '1px solid var(--color-border)', color: 'var(--color-text-primary)' }}>
                  <td style={{ padding: '4px 0' }}>{boss}</td>
                  <td style={{ padding: '4px 0', textAlign: 'right', fontWeight: 700 }}>{cap}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <Tip>
          <strong>Leaders' aces sit above the cap.</strong> Flannery's Mega Charizard is Level 58 against a cap of 57, and Juan's Mega Glalie is Level 93 against a cap of 91. Plan to win a level or two down.
        </Tip>

        <SectionHeading id="starters" title="Starter Selection" />
        <Paragraph>
          You choose Treecko, Torchic or Mudkip. Your rival takes the starter with the type advantage over yours, and their team changes with it in every fight. Lavaridge Town also gives you an Egg with a random Hoenn starter.
        </Paragraph>
        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))',
          gap: '12px',
          margin: '16px 0',
        }}>
          {starterCard('Mudkip', 258, ['Water'], 'Recommended',
            "Marshtomp's Water/Ground typing is immune to Wattson's Electric moves and hits Roxanne's Aurorus, Lunatone and Solrock super effectively. Watch for Grass coverage, which is 4x effective on it: Wattson's Magnezone has Hidden Power Grass and Zeraora has Grass Knot.")}
          {starterCard('Torchic', 255, ['Fire'], 'Strong',
            "Combusken's Fighting moves are 4x effective on Roxanne's Bisharp and Aurorus and super effective on Norman's Porygon2, Diggersby and Cinccino. Torchic is weak to Roxanne's Rock moves before it evolves, and both forms are weak to Zygarde's Thousand Arrows.")}
          {starterCard('Treecko', 252, ['Grass'], 'Challenging',
            "Grass is 4x effective on Roxanne's Carracosta and resists Wattson's Electric moves, but Brawly brings a Combusken and Poliwhirl with Ice Beam. Flannery's all-Fire team and Winona's Flying types are hard for a Grass starter.")}
        </div>

        <GuaranteedEncounters data={guaranteed} slug="run-and-bun">
          <Paragraph>
            Run & Bun has almost none of these. We checked every place and method, and the three below are all we found. Its places rarely share the same few Pokemon, and the usual fishing setups are gone: the hack removes the Old Rod and Good Rod and gives the Super Rod ten slots.
          </Paragraph>
        </GuaranteedEncounters>

        <SectionHeading id="gym-1" title="Gym 1: Brawly (Fighting)" badge="Knuckle Badge" levelCap={`${LEVEL_CAPS['gym-1']}`} />
        <Paragraph>
          Before Brawly you fight two boss battles: a Team Aqua Grunt on Route 104 (cap 12) and two Aqua Grunts in the Slateport Museum (cap 17). Brawly has six Pokemon at Level 19-21. Kubfu has Zen Headbutt and Sucker Punch, Hitmontop has Rock Slide and Fake Out, Combusken has Speed Boost and Thunder Punch, and Poliwhirl carries Ice Beam and Hidden Power Grass.
        </Paragraph>
        <Tip><strong>Key strategy:</strong> Flying and Psychic types are the obvious answers, but Hitmontop's Rock Slide and Combusken's Thunder Punch punish Flying types, and Kubfu's Sucker Punch hits Psychic types. A bulky Psychic or Fairy type that can take a Rock Slide is the safest pick.</Tip>
        <Tip><strong>Catch before this fight:</strong> Dewford Town's grass is almost all Fighting types, and <strong>Meditite</strong> is the one to want. Its Psychic moves hit Kubfu, Hitmontop and Combusken super effectively, its Fighting moves handle Lopunny and Scraggy, and nothing on Brawly's team hits Fighting/Psychic super effectively. <strong>Ralts</strong> on Route 102 evolves into Kirlia at Level 20, and Psychic/Fairy takes a quarter damage from Fighting moves. <strong>Gligar</strong> in Granite Cave (Steven's Room) is immune to Combusken's Thunder Punch, but Poliwhirl's Ice Beam is 4x effective on it.</Tip>
        <GuideRouteCard routeName="dewford town" gameName={GAME} generation={GEN} />
        <GuideRouteCard routeName="granite cave steven's room" gameName={GAME} generation={GEN} />
        <GuideRouteCard routeName="route 102" gameName={GAME} generation={GEN} />
        <GuideRouteCard routeName="route 104" gameName={GAME} generation={GEN} />
        <GuideRouteCard routeName="granite cave 1f" gameName={GAME} generation={GEN} />
        <GuideRouteCard routeName="route 110" gameName={GAME} generation={GEN} />
        {renderLeader('Leader Brawly')}

        <SectionHeading id="gym-2" title="Gym 2: Roxanne (Rock)" badge="Stone Badge" levelCap={`${LEVEL_CAPS['gym-2']}`} />
        <Paragraph>
          Roxanne's team is Level 23-25, and two of the six are not Rock types. Zygarde-10% has Thousand Arrows and Extreme Speed, Bisharp has a Focus Sash, Aurorus has Refrigerate, and Lunatone holds a Weakness Policy, so hitting it super effectively can backfire if you don't knock it out.
        </Paragraph>
        <Tip><strong>Key strategy:</strong> Fighting moves cover Bisharp and Aurorus (4x) and Carracosta (2x). Water and Grass handle Lunatone and Solrock. Zygarde is Dragon/Ground: Ice is the move to bring for it, and Thousand Arrows hits Flying types and Levitate users.</Tip>
        <Tip><strong>Catch before this fight:</strong> Fish in Littleroot Town or Petalburg City. <strong>Tympole</strong> evolves into Palpitoad at Level 16, and Water/Ground hits everything but Zygarde super effectively. Bisharp's Grass move is 4x effective on it, though. <strong>Lotad</strong> from the same spots evolves into Lombre at Level 14 and hits Aurorus, Carracosta, Lunatone and Solrock super effectively. In Petalburg Woods, <strong>Shroomish</strong> evolves into Breloom at Level 23, and its Grass and Fighting moves cover everything except Zygarde. Swinub (Granite Cave B2F) has the Ice moves that are 4x effective on Zygarde, but Lunatone and Solrock's Levitate blocks its Ground moves.</Tip>
        <GuideRouteCard routeName="petalburg city" gameName={GAME} generation={GEN} />
        <GuideRouteCard routeName="petalburg woods" gameName={GAME} generation={GEN} />
        <GuideRouteCard routeName="rustboro city" gameName={GAME} generation={GEN} />
        <GuideRouteCard routeName="route 116" gameName={GAME} generation={GEN} />
        {renderLeader('Leader Roxanne')}

        <SectionHeading id="gym-3" title="Gym 3: Wattson (Electric)" badge="Dynamo Badge" levelCap={`${LEVEL_CAPS['gym-3']}`} />
        <Paragraph>
          Chelle on Route 117 is a boss fight (cap 32) before Wattson. Wattson's six Pokemon are Level 34-35, with Mega Ampharos (Mold Breaker) as the ace. Rotom-Fan and Eelektross have Levitate, Lanturn has Volt Absorb, Magnezone has Custap Berry and Explosion, and Zeraora has Grass Knot and Close Combat.
        </Paragraph>
        <Tip><strong>Key strategy:</strong> A Ground type is still the backbone, but two of the six are immune to Ground moves, and Magnezone and Zeraora carry Grass coverage for your Ground answer. Bring a second answer for Rotom-Fan and Eelektross.</Tip>
        <Tip><strong>Catch before this fight:</strong> <strong>Shellos</strong> (fished in Petalburg City or on Route 111) evolves into Gastrodon at Level 30, and Palpitoad is still Water/Ground at this cap. Water/Ground is weak only to Grass, so Zeraora's Grass Knot and Magnezone's Hidden Power Grass are the moves to watch. <strong>Trapinch</strong> in Rusturf Tunnel evolves into Vibrava at Level 30, but Mega Ampharos's Dragon moves hit Vibrava super effectively. Route 111's grass already has Excadrill, Krookodile, Donphan and Vibrava at Level 32, ready to use. Their Ground moves can't touch Rotom-Fan or Eelektross, though. Bring an Ice or Rock move for Rotom-Fan, and just hit Eelektross hard: with Levitate it has no weakness at all.</Tip>
        <GuideRouteCard routeName="rusturf tunnel" gameName={GAME} generation={GEN} />
        <GuideRouteCard routeName="route 117" gameName={GAME} generation={GEN} />
        <GuideRouteCard routeName="route 111" gameName={GAME} generation={GEN} />
        <GuideRouteCard routeName="route 118" gameName={GAME} generation={GEN} />
        {renderLeader('Pokémon Trainer Chelle')}
        {renderLeader('Leader Wattson')}

        <SectionHeading id="gym-4" title="Gym 4: Norman (Normal)" badge="Balance Badge" levelCap={`${LEVEL_CAPS['gym-4']}`} />
        <Paragraph>
          Your rival waits on the Cycling Road (cap 38) before Norman. Petalburg Gym comes straight after Mauville, with no new routes in between. Norman is a single battle at Level 40-42: Azumarill and Diggersby both have Huge Power, Meloetta has Close Combat and Relic Song, Cinccino has Skill Link with Rock Blast and Triple Axel, and Mega Pidgeot has No Guard with Hurricane and Heat Wave.
        </Paragraph>
        <Tip><strong>Key strategy:</strong> Fighting moves hit Porygon2, Diggersby and Cinccino super effectively. Azumarill is Water/Fairy and Mega Pidgeot never misses with Hurricane, so don't rely on a Fighting type alone. Diggersby's Focus Sash means a one-hit plan needs a second hit.</Tip>
        <Tip><strong>Catch before this fight:</strong> <strong>Croagunk</strong> (Dewford Town, or fished in Petalburg City) evolves into Toxicroak at Level 30, and Poison/Fighting hits Porygon2, Azumarill, Diggersby and Cinccino super effectively. Meloetta's Psychic moves are 4x effective on it, though, and Mega Pidgeot's Hurricane and Diggersby's Ground moves are also super effective. <strong>Pancham</strong> (Dewford Town) becomes Pangoro at Level 32 and is immune to Psychic moves, but Azumarill's Fairy moves are 4x effective on it. For Azumarill and Mega Pidgeot, an Electric type from Route 110 (Shinx, Mareep, Electrike or Yamper) hits both super effectively. Diggersby's Ground moves are the only thing on Norman's team that hits them super effectively.</Tip>
        {renderLeader('Leader Norman')}

        <SectionHeading id="gym-5" title="Gym 5: Flannery (Fire)" badge="Heat Badge" levelCap={`${LEVEL_CAPS['gym-5']}`} />
        <Paragraph>
          Vito in Fallarbor Town (cap 48) and Maxie at Mt. Chimney (cap 54) come first. Flannery is a <strong>Double Battle</strong> at Level 57-58. Mega Charizard Y's Drought sets <strong>permanent sun</strong> in Run & Bun, so Solar Beam needs no charge and Water moves are weakened. Salazzle and Incineroar have Fake Out, Talonflame has Gale Wings and Tailwind, and Entei and Alolan Marowak hit hard physically.
        </Paragraph>
        <Tip><strong>Key strategy:</strong> Rock moves are 4x effective on Charizard and Talonflame, and Rock Slide hits both targets. Water types still help, but under permanent sun a Flash Fire or Fire-resistant Rock or Ground type does more work.</Tip>
        <Tip><strong>Catch before this fight:</strong> <strong>Dwebble</strong> (Granite Cave B1F, Route 111) evolves into Crustle at Level 34. Bug/Rock takes neutral damage from Fire, Grass, Ground and Flying, and Entei's Rock move is the only thing on the team that hits it super effectively. <strong>Aron</strong> (Granite Cave 1F) evolves into Lairon at Level 26 and Aggron at Level 42. Its Rock moves hit the whole team, but Alolan Marowak's Ground moves are 4x effective on it. Water moves are halved in the sun, so <strong>Tentacool</strong> (fished on Route 103, evolves at Level 30) and <strong>Magikarp</strong> (fished on Route 114, Gyarados at Level 20) are bulky answers rather than sweepers. Both take neutral damage from the Solar Beams and Grass coverage that hit other Water types hard.</Tip>
        <GuideRouteCard routeName="route 113" gameName={GAME} generation={GEN} />
        <GuideRouteCard routeName="route 114" gameName={GAME} generation={GEN} />
        <GuideRouteCard routeName="route 112" gameName={GAME} generation={GEN} />
        <GuideRouteCard routeName="fiery path" gameName={GAME} generation={GEN} />
        <GuideRouteCard routeName="jagged pass" gameName={GAME} generation={GEN} />
        {renderLeader('Leader Flannery')}

        <SectionHeading id="gym-6" title="Gym 6: Winona (Flying)" badge="Feather Badge" levelCap={`${LEVEL_CAPS['gym-6']}`} />
        <Paragraph>
          Shelly at the Weather Institute (cap 65) and your rival on the Route 119 bridge, a double battle (cap 66), come first. Route 119 has permanent rain, and sometimes a thunderstorm with Electric Terrain. Winona is a single battle at Level 68-70 with Choice Scarf Staraptor, Quiver Dance Volcarona, Hawlucha, Celesteela, Shaymin-Sky and Mega Altaria with Pixilate.
        </Paragraph>
        <Tip><strong>Key strategy:</strong> Rock, Electric and Ice cover most of the team. Celesteela is Steel/Flying, so Ice does nothing special to it: use Electric or Fire. Mega Altaria becomes Dragon/Fairy, so Steel or Poison moves are the answer there.</Tip>
        <Tip><strong>Catch before this fight:</strong> <strong>Gligar</strong> (Granite Cave, Rusturf Tunnel, Route 120) or <strong>Gliscor</strong> (Mirage Tower 3F, Route 120) is the safest pick. Nothing on Winona's team hits Ground/Flying super effectively, and its moves hit Volcarona, Hawlucha and Shaymin-Sky super effectively. <strong>Azumarill</strong> (Fallarbor Town, or fished on Route 114) and Primarina (surf the Scorched Slab for <strong>Brionne</strong>, now that you have Surf) hit Volcarona, Hawlucha and Mega Altaria super effectively, but Shaymin-Sky's Grass moves hit them back. <strong>Chinchou</strong> (fished on Routes 103, 110 and 117) evolves into Lanturn at Level 27 and handles Staraptor, Hawlucha, Celesteela and Volcarona, but keep it away from Celesteela's and Mega Altaria's Ground moves.</Tip>
        <GuideRouteCard routeName="route 134" gameName={GAME} generation={GEN} />
        <GuideRouteCard routeName="route 105" gameName={GAME} generation={GEN} />
        <GuideRouteCard routeName="abandoned ship" gameName={GAME} generation={GEN} />
        <GuideRouteCard routeName="route 119" gameName={GAME} generation={GEN} />
        <GuideRouteCard routeName="route 120" gameName={GAME} generation={GEN} />
        {renderLeader('Leader Winona')}

        <SectionHeading id="gym-7" title="Gym 7: Tate & Liza (Psychic)" badge="Mind Badge" levelCap={`${LEVEL_CAPS['gym-7']}`} />
        <Paragraph>
          The road to Mossdeep has four boss fights: your rival in Lilycove (cap 73), Archie at Mt. Pyre (a tag battle with Chelle on your side, cap 76), Maxie in the Magma Hideout (cap 79) and Matt in the Aqua Hideout (cap 81). Tate & Liza are a <strong>Double Battle</strong> with eight Pokemon at Level 84-86: Azelf, Mega Latios, Zoroark, Hoopa, Tapu Lele, Latias, Mega Metagross and Hoopa Unbound.
        </Paragraph>
        <Tip><strong>Key strategy:</strong> Tapu Lele's Psychic Surge sets <strong>permanent Psychic Terrain</strong>, which blocks priority moves against grounded Pokemon and boosts Psychic moves. Dark and Ghost moves hit Azelf, Mega Latios, Latias, Hoopa and Mega Metagross super effectively. Zoroark resists both, Hoopa Unbound takes neutral damage from both, and Zoroark's Illusion disguises it as another Pokemon.</Tip>
        <Tip><strong>Catch before this fight:</strong> Bug types are the theme. <strong>Sizzlipede</strong> from Oldale Town evolves into Centiskorch at Level 25: its Fire/Bug typing hits six of the eight super effectively (all but Hoopa and Tapu Lele), and no move on their team hits it super effectively. Volcarona is on Route 120 at Level 55 (Larvesta doesn't evolve until 59). <strong>Dewpider</strong> (fished on Route 118, Araquanid at Level 22) and <strong>Wimpod</strong> (surf on Route 120, Golisopod at Level 30) are Water/Bug, and nothing on the team hits them super effectively either. Mt. Pyre's summit has <strong>Sableye</strong> and <strong>Spiritomb</strong> at Level 58. Dark/Ghost is immune to Hoopa's Fighting and Psychic moves and weak only to Fairy, so keep them away from Tapu Lele.</Tip>
        <GuideRouteCard routeName="mt. pyre summit" gameName={GAME} generation={GEN} />
        <GuideRouteCard routeName="route 121" gameName={GAME} generation={GEN} />
        <GuideRouteCard routeName="safari zone south" gameName={GAME} generation={GEN} />
        <GuideRouteCard routeName="mt. pyre 1f-2f" gameName={GAME} generation={GEN} />
        <GuideRouteCard routeName="magma hideout room 1" gameName={GAME} generation={GEN} />
        <GuideRouteCard routeName="route 124" gameName={GAME} generation={GEN} />
        {renderLeader('Leader Tate & Liza')}

        <SectionHeading id="gym-8" title="Gym 8: Juan (Water)" badge="Rain Badge" levelCap={`${LEVEL_CAPS['gym-8']}`} />
        <Paragraph>
          Maxie and Tabitha fight you together at the Mossdeep Space Center, with Steven as your partner, and Archie waits at the bottom of the Seafloor Cavern (cap 89). The Seafloor Cavern gives the opponent a permanent Aurora Veil. Juan is a <strong>Double Battle</strong> at Level 91-93 with Sneasler, Mega Glalie, Keldeo, Salamence, Basculegion and Glastrier. The gym's underground has <strong>permanent hail</strong>, so Mega Glalie's Blizzard never misses.
        </Paragraph>
        <Tip><strong>Key strategy:</strong> Sneasler has Fake Out and Salamence has Intimidate and Tailwind. Mega Glalie's Refrigerate turns Return into an Ice move. Fighting moves hit Glalie and Glastrier super effectively, and Fairy moves cover Salamence and Keldeo.</Tip>
        <Tip><strong>Catch before this fight:</strong> <strong>Rookidee</strong> (Route 102) becomes Corviknight at Level 44, and Corviknight is also wild on Route 114. Its Steel moves hit Mega Glalie and Glastrier, its Flying moves hit Sneasler and Keldeo, and only Salamence's Fire moves hit it super effectively. <strong>Magikarp</strong> (fished on Route 114) evolves into Gyarados, and nothing on Juan's team hits Water/Flying super effectively. <strong>Meditite</strong> (Dewford Town) is Medicham by now: its Fighting moves handle Mega Glalie and Glastrier and its Psychic moves are 4x effective on Sneasler, but keep it away from Basculegion's Ghost moves and Salamence's Flying moves.</Tip>
        <GuideRouteCard routeName="shoal cave entrance and inner room" gameName={GAME} generation={GEN} />
        <GuideRouteCard routeName="route 127" gameName={GAME} generation={GEN} />
        <GuideRouteCard routeName="route 126" gameName={GAME} generation={GEN} />
        <GuideRouteCard routeName="seafloor cavern rooms 1-5" gameName={GAME} generation={GEN} />
        <GuideRouteCard routeName="route 130" gameName={GAME} generation={GEN} />
        {renderLeader('Leader Juan')}

        <SectionHeading id="elite-four" title="Elite Four & Champion Wallace" levelCap={`${LEVEL_CAPS['elite-four']}`} />
        <Paragraph>
          Wally and Vito are both in Victory Road (Vito's cap is 95). Every Elite Four Pokemon is Level 99-100, and the docs list a singles team and a doubles team for each member. Both are shown below, singles first.
        </Paragraph>
        <GuideRouteCard routeName="victory road 1f" gameName={GAME} generation={GEN} />

        {subHeading('Elite Four Sidney')}
        <Tip><strong>Strategy:</strong> Both teams end with Mega Gyarados and include Urshifu, whose Unseen Fist hits through Protect. The singles team adds Yveltal and Necrozma; the doubles team adds Darkrai with Dark Void and Incineroar with Fake Out.</Tip>
        {renderAll('Elite Four Sidney')}
        {renderAll('Elite Four Sidney (Doubles)', undefined, false)}

        {subHeading('Elite Four Phoebe')}
        <Tip><strong>Strategy:</strong> Mega Gengar and Gothitelle (singles) and Chandelure (doubles) have Shadow Tag, so you cannot switch out against them. Lunala's Shadow Shield halves the first hit it takes.</Tip>
        {renderAll('Elite Four Phoebe')}
        {renderAll('Elite Four Phoebe (Doubles)', undefined, false)}

        {subHeading('Elite Four Glacia')}
        <Tip><strong>Strategy:</strong> Mega Abomasnow sets hail and Aurora Veil. The doubles team is built around Trick Room, with Magearna, Porygon2, Calyrex-Ice and Kyurem-Black (Room Service). Fire, Fighting, Rock and Steel moves cover most of both teams.</Tip>
        {renderAll('Elite Four Glacia')}
        {renderAll('Elite Four Glacia (Doubles)', undefined, false)}

        {subHeading('Elite Four Drake')}
        <Tip><strong>Strategy:</strong> Zygarde has Power Construct, and Mega Salamence's Aerilate turns Return or Hyper Voice into a Flying move. Ice and Fairy moves hit most of the team, but Suicune resists Ice.</Tip>
        {renderAll('Elite Four Drake')}
        {renderAll('Elite Four Drake (Doubles)', undefined, false)}

        {subHeading('Champion Wallace')}
        <Tip><strong>Strategy:</strong> Primal Kyogre's Primordial Sea makes Fire moves fail and powers up Water moves, and Barraskewda and Mega Swampert have Swift Swim. Electric and Grass are the answers, and Grass is 4x effective on Mega Swampert. Manaphy can Tail Glow.</Tip>
        <Tip><strong>Catch before this fight:</strong> <strong>Ferroseed</strong> in Sootopolis City evolves into Ferrothorn at Level 40. Grass/Steel resists Water, and Primordial Sea makes Fire moves fail, which removes its main weakness: nothing on Wallace's team hits it super effectively. <strong>Lotad</strong> becomes Lombre, then Ludicolo with a Water Stone (Ludicolo is also wild when you surf on Route 103), and nothing hits Water/Grass super effectively here either. <strong>Joltik</strong> (Route 117, Galvantula at Level 30) brings Electric moves for Kyogre, but Mega Swampert's Rock moves hit it super effectively.</Tip>
        <GuideRouteCard routeName="sootopolis city" gameName={GAME} generation={GEN} />
        {renderLeader('Champion Wallace')}

        <SectionHeading id="teams" title="Team Magma & Team Aqua" />
        <Paragraph>
          Every Magma and Aqua boss fight is listed here in story order. Team Aqua starts it with grunts on Route 104 and in the Slateport Museum, and the leaders end it with Groudon in the Magma Hideout and Kyogre in the Seafloor Cavern.
        </Paragraph>
        {renderAll('Team Aqua Grunt Petalburg Woods', undefined, false)}
        {renderAll('Team Aqua Grunt Museum #1', undefined, false)}
        {renderAll('Team Aqua Grunt Museum #2', undefined, false)}
        {renderAll('Magma Leader Maxie', 'Mt. Chimney', false)}
        {renderAll('Aqua Admin Shelly', 'Weather Institute', false)}
        {renderAll('Aqua Leader Archie', 'Mt. Pyre', false)}
        {renderAll('Magma Leader Maxie', 'Magma Hideout', false)}
        {renderAll('Aqua Admin Matt', 'Aqua Hideout', false)}
        {renderAll('Magma Leader Maxie & Magma Admin Tabitha', 'Mossdeep Space Center', false)}
        {renderAll('Aqua Leader Archie', 'Seafloor Cavern', false)}

        <SectionHeading id="rival" title="Rival, Wally & Vito" />
        <Paragraph>
          Your rival is May or Brendan, depending on which character you play. You fight them on Route 103, on the Cycling Road (Route 110), on the Route 119 bridge in a double battle, and in Lilycove City, and every team changes with your starter. The three Lilycove teams are shown below.
        </Paragraph>
        {renderAll('Rival May/Brendan', 'Lilycove City')}
        <Paragraph>
          The docs list Wally's first fight in Mauville as a Level 43 Kirlia and a Level 7 Galarian Zigzagoon, well above that point's cap of 35 for the Kirlia. His real team is in Victory Road, led by Mega Gardevoir.
        </Paragraph>
        {renderAll('Pokémon Trainer Wally', 'Victory Road')}
        <Paragraph>
          Vito of the Winstrate family is a boss twice: in Fallarbor Town with Mega Aggron, and in Victory Road with Mega Alakazam.
        </Paragraph>
        {renderAll('Winstrate Vito', undefined, false)}

        <SectionHeading id="tips" title="Nuzlocke Tips" />
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <Tip><strong>Weather and terrain abilities are permanent.</strong> Drought, Drizzle, Psychic Surge and the rest never wear off. Routes 119, 120, 123, 129, 130 and 131 have permanent rain, Routes 119 and 129 can have a thunderstorm with Electric Terrain, and Routes 129 and 131 can have permanent sun.</Tip>
          <Tip><strong>Some areas add a battle effect.</strong> Mt. Pyre's peak has a permanent Tailwind against you, Groudon's room in the Magma Hideout has a permanent Magma Storm on your whole party, and the Seafloor Cavern gives the opponent Aurora Veil.</Tip>
          <Tip><strong>Consumed items stay gone.</strong> Berries and other items used up or knocked off in battle are not restored afterwards. TMs are also used up when you teach them.</Tip>
          <Tip><strong>Fishing is Super Rod only.</strong> The Old Rod and Good Rod are removed, each area's fishing table has ten possible Pokemon, and every cast hooks without timing.</Tip>
          <Tip><strong>Each badge adds Pokemon to the Mauville Game Corner.</strong> Knuckle Badge: Smoochum, Elekid, Magby. Stone Badge: Tauros, Miltank. Dynamo Badge: Throh, Sawk. Balance Badge: Pinsir, Heracross. Heat Badge: Larvitar, Beldum. Feather Badge: Dratini, Bagon, Deino. Mind Badge: Gible, Goomy, Jangmo-o, Dreepy. Rain Badge: Mew, Celebi, Jirachi, Victini.</Tip>
          <Tip><strong>Paralysis cuts Speed by 75%</strong>, critical hits do 1.5x and happen 1 in 16, and a Pokemon that switches in asleep has its sleep counter reset.</Tip>
          <Tip><strong>Lead with Synchronize</strong> for a 50% chance to force its nature on a wild encounter, and HMs work as soon as you have the HM and the badge, with no need to teach them.</Tip>
        </div>
        </article>
      </main>

      <RelatedLinks currentSlug="run-and-bun" />
      <AppFooter />
      <BackToTop />
    </div>
  );
}
