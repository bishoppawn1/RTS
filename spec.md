# Iron Basin

Iron Basin is a modern-setting real-time strategy game played on an isometric battlefield. In **Foothold**, each side starts with a headquarters, one working metal mine, one refinery, one assigned hauler, 420 metal, and no oil. Both sides begin without combat units on every standard skirmish map. Scripted operations retain their mission forces. Unexplored ground is black. Explored ground outside current sight shows dim terrain. Teal diamonds mark metal and amber drops mark oil even in darkness. Enemy units and extractors require current sight. Build an oil well, deliver oil, and destroy the northern outpost. Losing HQ ends the mission. The after-action report compares actual refinery deliveries, completed production, and unit losses for both sides.

**Multiplayer.** Open Multiplayer and choose Create lobby. Share the six-character code with up to three friends. Each friend opens Multiplayer, enters the code, and chooses Join lobby. The host can choose Co-op to start a fresh Foothold match. In co-op, everyone commands the allied army and spends from the same stockpile, with individual cameras, selections and control groups. Keep the host tab open. The lobby closes to new arrivals at deployment, and leaving as host ends the session. Multiplayer uses PeerJS signaling and a WebRTC data connection between browsers.

In Versus, Four Corners, Fault Gates, Crown Sound and Oil Narrows support two, three or four commanders. The eight skirmish battlefields support duels. Empty seats stay open until the host uses Add AI or another human joins. Start Versus becomes available with two commanders, and Remove AI frees a seat for a friend. AI commanders gather resources, train forces and fight for their own HQ. Fault Gates splits ground columns around mesas. Crown Sound gives each commander a shipping lane to a shared resource island. Oil Narrows puts metal on the flanks and oil between reservoirs. Four Corners has two neutral metal-and-oil pairs along each approach to the center. Crown Sound also has offshore fields between the home islands and the central island. These three arenas give each commander a matching sector in two-, three-, and four-player matches. All commanders use the field and tactical map controls from single player, including construction, research, production queues, rally points, patrols and attack-move orders. Each commander starts with a Command HQ, a refinery and a working metal mine. A hauler runs the mine-to-refinery route. Each commander has 420 metal and 100 oil. Train all combat units, including scouts, from scratch. Choose and build your first production building. Each commander scouts independently and keeps their own stockpile and upgrades. Coastal maps support shipyards, offshore extraction, carriers and landings. Destroy rival HQs to win. A departing commander forfeits, and the host must stay connected.

## Operations

The eight skirmishes cover 224 × 224 tiles. In fresh matches, the starting mine and first oil field stay near HQ. On the seven maps outside Port Meridian, spare metal and oil deposits sit farther out, leaving room for production buildings west of HQ. Headquarters on those maps are roughly 127–135 tiles apart. Each side has two home metal sites and two home oil sites, plus two nearby neutral sites of each kind within 30 tiles of HQ. Six new expansion districts offer paired metal and oil on each of those seven maps, and each coastal side has access to offshore metal and oil. Either side can claim a deposit by building its extractor. Older checkpoints retain their original terrain and base positions.

**Broken Isles** has two home islands and seven neutral resource islands separated by open sea. Scout by air or sea. Place a refinery on the same island as the extractor so its free truck can collect there. Landing ships can ferry infantry, armor and supply trucks between beaches. [Play Broken Isles](https://bishoppawn1.github.io/RTS/?operation=brokenIsles)

**Foothold** is the inland opening map with a winding river and a road bridge. **Tidewater** opens onto the eastern sea. An eastern cape creates a sheltered crossing opposite the western beach, with the enemy camp on the far shore. Each skirmish uses the same starting economy and HQ victory condition. Open the operation selector at the top left or from the pause menu. Deploying starts a fresh match. The Tidewater map can also be opened directly through [its Pages link](https://bishoppawn1.github.io/RTS/?operation=tidewater).

**Switchback** is a dry canyon battlefield. Seven impassable red mesas split the ground routes into passes. Tanks can reach both forward deposits by driving around the cliff walls. **Long Reach** crosses open dry country between three separate lakes. **The Narrows** has two broad sea basins connected by one narrow strait between opposing headlands. **Saltmarsh** has eight marsh islands in a tidal sound. Long sandbars divide the shipping lanes, and two islands have offshore resource deposits. On Tidewater, The Narrows, and Saltmarsh, the enemy base is on the opposite shore. Bombard its HQ from the water or ferry armor to an eastern beach. Each eastern shore has metal and oil for a forward base. The enemy researches Amphibious lift, loads tanks and infantry at its beach, and ferries them to your shore to attack your HQ. Patrol boats and coastal monitors escort the crossing. When the convoy spots a sea-defense battery covering the landing, the transport holds offshore while the escorts attack. Surviving landing ships return for reinforcements. Existing checkpoints keep their previous coastlines and camps.

Port Meridian starts each side on an opposite edge with an HQ, working metal mine, refinery, one hauler and one nearby oil field. Each bank has eight metal sites, including the starting mine. The nearest expansion is about 25 tiles from HQ. The other seams follow the northern and southern approaches to the bridge. Build a refinery near a group of seams to shorten the haul. The central island holds two more metal seams and all eight contested oil fields. One east–west road crosses it. Both drawspans rise together, cutting off ground access from either bank while leaving the island road open. Train infantry at a barracks, select them and click Crew bridge. When they reach a control house, use Raise bridge to open the river to ships or Lower bridge to cross on land. Clear the span first. Enemy infantry at either control house contest the controls. Locate bridge centers the camera.

The operation selector contains 16 missions. Operations 01–07 and 16 are skirmishes. The eight missions below use separate checkpoint slots, objective text and cyan objective rings. **Locate objective** cycles through the rings on the field. On missions with a friendly HQ, losing it ends the mission.

| Operation | Mission | Objective |
| --- | --- | --- |
| 08 | Field School | An untimed tutorial. A gold pointer marks the next map click and a gold outline marks the next control. Select and move a tank, construct an oil well and vehicle factory, train a new hauler and use it to deliver oil, build barracks, train infantry and attack-move against an unarmed practice target. |
| 09 | Relay Watch | Keep armed ground troops within five tiles of the relay for 45 uninterrupted seconds. Entering the ring triggers an infantry counterattack. Further waves alternate between northern and western approaches every 22 seconds of occupation, including an armored squad. Enemy ground troops in the ring reset the transmission. |
| 10 | Oil Run | Deliver 650 oil in six minutes against a working enemy base. Oil spent on units or research still counts. |
| 11 | Safe Passage | Lead at least two of three designated trucks through Copper Narrows, an open basin and the western gate. Twelve enemies in six positions defend the route to the roadhead. Older checkpoints retain the lake route. Factory-built replacements cannot fulfill the contract. |
| 12 | Breakwater | Use a starting coastal monitor and two patrol boats to cross the inlet and silence three marked batteries on the enemy’s eastern shore. Each shore battery fires at ships within 9.1 tiles for 16 damage every 2.4 seconds. Keep the three ships together and engage the guns in turn. Hostile patrol boats guard the water beside the northern guns. The three ships are your entire force. There is no base, construction or unit production. Losing the fleet ends the mission. |
| 13 | Cold Start | Recover a light, battle and heavy tank, each starting at 20% health. Start with one repair-only factory and 91 metal, the exact cost to repair all three tanks. There is no income, construction or unit production. One tank destroyer and one rocketeer guard a single outpost building. An early assault plays out in combat. Restore the column before attacking, destroy the outpost, and bring a surviving tank within eight tiles to secure it. |
| 14 | Air Bridge | Use the transport helicopter to bring four of six stranded riflemen to the home landing zone within four minutes. A hostile patrol moves in after 90 seconds. |
| 15 | Last Light | Endless HQ defense. The first horde arrives after 55 seconds. Each cleared wave buys 18 seconds. Read the incoming formation in the objective and use Locate objective to cycle through the marked approaches. Helicopters accompany tank columns, and pincers attack from two directions simultaneously. Every fifth wave brings one boss with extra health. Heavy tanks, assault gunships and Colossus siege crawlers take turns leading these waves. The after-action report records waves cleared. |

Earlier Port Meridian checkpoints retain their original riverbanks or harbor. Start a fresh operation for the oil island. Earlier Cold Start and Breakwater checkpoints retain their starting forces and economy. Deploy again for the limited-force versions.

Friendly troops, HQ and completed structures reveal nearby terrain on the field and tactical map. Sight normally reaches at least 11 tiles. Most scout cars and aircraft see 15 tiles. Farwatch scout cars see 19. Explored ground stays dim after observers leave, while enemy markers and labels disappear. Checkpoints retain exploration. On older saves, sight starts around surviving friendly forces.

Enemy reserves intercept armed threats near their supply trucks and facilities. Raiders divert toward nearby trucks, refineries and working extractors they encounter, then resume the march toward their current objective when contact clears.

## Construction and production

Open **Build** from anywhere on the map. Place facilities on the highlighted grid. Every tile must be within 10 tiles of a completed friendly building or HQ, or within 18 tiles of a completed construction pylon. Buildings under construction begin extending that reach when they finish. Completed extractors and offshore shipyards can support further expansion. Each footprint snaps to whole tiles. Roads, water, occupied tiles, deposits, loading areas, and units constrain placement. Metal mines and oil wells go directly on their matching deposits.

A new construction site starts at zero HP and gains health in proportion to work completed. Damage stays deducted through completion. A site destroyed during construction is lost. Construction spends the cost and reserves the site immediately. Scaffolding and a percentage show progress. Extraction, the refinery’s free hauler, and unit production become available when construction finishes. Timers use game time and stop when paused.

| Building | Metal | Oil | Build time | Placement and purpose |
| --- | ---: | ---: | ---: | --- |
| Refinery | 150 | 0 | 10 s | 3 × 2 tiles. Receives both resources. Each completed refinery supplies one hauler. |
| Barracks | 110 | 0 | 8 s | 3 × 2 tiles. Trains infantry. |
| Vehicle factory | 190 | 0 | 14 s | 4 × 3 tiles. Builds haulers, tanks, scout cars, flak carriers, and advanced chassis designs. |
| Construction pylon | 60 | 0 | 12 s | 1 × 1 clear land or water tile. Extends construction reach to 18 tiles and reveals terrain within 26 tiles, including across shorelines. Losing a pylon removes its reach. |
| Defense turret | 135 | 0 | 9 s | 1 × 1 tiles. Automatically guards against hostile ground units and buildings within 7.4 tiles. |
| Air-defense turret | 145 | 0 | 10 s | 1 × 1 land tile. Engages aircraft within 9.5 tiles. |
| Sea-defense battery | 210 | 35 | 14 s | 2 × 2 open-water tiles on coastal maps. Engages ships and aircraft within 14 tiles. |
| Armory | 185 | 30 | 12 s | 3 × 2 tiles. Ground vehicle weapons, plating and chassis. |
| Infantry school | 105 | 0 | 9 s | 2 × 2 tiles. Infantry training and protection. |
| Avionics lab | 160 | 35 | 12 s | 3 × 2 tiles. Aircraft weapons and gunship designs. |
| Naval bureau | 160 | 30 | 12 s | 3 × 2 land tiles on coastal operations. Ship designs and hull protection. |
| Metal mine | 140 | 0 | 7 s | Metal deposit. Extracts 12 metal per second. |
| Oil well | 160 | 0 | 8 s | Oil field. Extracts 8 oil per second. |
| Helipad | 200 | 25 | 12 s | 3 × 3 tiles. Produces helicopters, interceptors, and strike aircraft. |
| Shipyard | 175 | 20 | 12 s | 4 × 3 clear tiles entirely in navigable bays, within friendly build range. Launches patrol boats, coastal monitors, torpedo boats, fleet tenders, and larger warships. |

The in-game field manual compares cost, production time, HP, reach, speed, and damage by producer. Select a factory or barracks to open its production panel. Shift-click matching buildings for a group, or use **Select factories** or **Select barracks** to select every completed producer of that type. Each click pays for one unit and queues it at the selected completed producer with the shortest remaining production time and a free slot. Each barracks or factory processes one unit at a time and can hold five orders, including the active order. Separate buildings can produce concurrently. The Build menu shows pictures and remaining times for structures under construction. **Queue** shows each selected producer and its orders with model thumbnails. Canceling a waiting unit refunds its full metal and oil. Canceling an active unit refunds the fraction of each resource corresponding to remaining build time, rounded down. Other producers continue independently.

| Unit | Producer | Metal | Oil | Production time |
| --- | --- | ---: | ---: | ---: |
| Infantry | Barracks | 45 | 0 | 4 s |
| Rocketeer | Barracks | 75 | 0 | 6 s |
| Machine gunner | Barracks | 65 | 0 | 5 s |
| Field medic | Barracks | 60 | 0 | 5 s |
| Field mechanic | Barracks | 85 | 0 | 6 s |
| Hauler | Vehicle factory | 85 | 0 | 4 s |
| Light tank | Vehicle factory | 105 | 25 | 6 s |
| Battle tank | Vehicle factory | 180 | 55 | 8 s |
| Heavy tank | Vehicle factory | 295 | 95 | 13 s |
| Scout car | Vehicle factory | 70 | 0 | 5 s |
| Flak carrier | Vehicle factory | 145 | 35 | 9 s |
| Transport helicopter | Helipad | 155 | 50 | 10 s |
| Interceptor | Helipad | 160 | 65 | 10 s |
| Basin bomber | Helipad | 260 | 95 | 18 s |
| Strike aircraft | Helipad | 220 | 85 | 13 s |
| Torpedo boat | Shipyard | 140 | 40 | 8 s |
| Fleet tender | Shipyard | 135 | 25 | 9 s |
| Scout helicopter | Helipad | 165 | 65 | 10 s |
| Patrol boat | Shipyard | 130 | 45 | 8 s |
| Coastal monitor | Shipyard | 230 | 85 | 14 s |
| Escort frigate | Shipyard | 255 | 75 | 15 s |
| Destroyer | Shipyard · Heavy hulls | 345 | 105 | 19 s |
| Aircraft carrier | Shipyard · Carrier aviation | 640 | 225 | 32 s |
| Landing ship | Shipyard · Amphibious lift | 200 | 55 | 13 s |
| Battleship | Shipyard · Heavy hulls | 490 | 165 | 27 s |
| Tank destroyer | Vehicle factory · Advanced chassis | 205 | 60 | 11 s |
| Marksman | Barracks · Precision training | 90 | 5 | 7 s |
| Siege gun | Vehicle factory · Advanced chassis | 235 | 65 | 13 s |
| Assault gunship | Helipad · Assault aviation | 245 | 95 | 15 s |
| Field surgeon | Barracks · Field triage | 115 | 20 | 9 s |
| Breacher | Barracks | 70 | 0 | 6 s |
| Skirmisher | Barracks | 40 | 0 | 3 s |
| Air-defense trooper | Barracks | 75 | 5 | 6 s |
| Recovery crawler | Vehicle factory | 125 | 15 | 8 s |
| Guard tank | Vehicle factory | 165 | 40 | 9 s |
| Twin-tail fighter | Helipad · Flight coordination | 240 | 95 | 14 s |
| Medevac helicopter | Helipad | 145 | 45 | 9 s |
| Maritime patrol plane | Helipad | 185 | 55 | 11 s |
| Harbor cutter | Shipyard | 80 | 0 | 5 s |
| Rocket barge | Shipyard | 195 | 55 | 12 s |
| Missile cruiser | Shipyard · Heavy hulls | 395 | 135 | 22 s |

Breachers specialize against buildings. Skirmishers are fast, lightly protected infantry. Air-defense troopers engage aircraft exclusively. Field surgeons treat up to three different friendly infantry within 3.2 tiles, restoring up to 10 HP each every 1.5 seconds, prioritizing the lowest health fractions. Medevac helicopters fly over terrain to treat one infantry member at a time. Recovery crawlers spend one metal to repair up to 10 HP on another ground vehicle every 1.5 seconds. Guard tanks absorb 3 damage per hit before research.

          <p>Train a Basin bomber at a helipad. Right-click a ground target for repeated bombing passes. The bomber drops straight down as it crosses its target. Nearby enemy ground units and buildings take 60% damage. Aircraft and ships are immune.</p>

Twin-tail fighters can hit two different aircraft in their forward firing cone in a volley. Maritime patrol planes deal 52 damage to ships and 15 to other surface targets. Assault gunships deal 34 damage to infantry and 23 to other surface targets. Harbor cutters cost only metal. Rocket barges deal half damage, rounded to the nearest integer before armor, to other enemy surface targets within 1.45 tiles of impact. Missile cruisers can hit two distinct surface targets per volley. A second shot requires another eligible enemy within weapon range.

## Research

Each specialist facility runs one paid project at a time. Multiple facilities can research different projects concurrently. Completed research belongs to the whole side for the rest of the match and applies to existing and future units. Losing a facility interrupts its active project and loses the investment. Losing it after completion preserves the upgrade and access to the designs.

| Facility | Project | Metal / oil | Time | Effect |
| --- | --- | ---: | ---: | --- |
| Armory | Vehicle weapons I / II | 100 / 20, then 155 / 40 | 14 s, then 20 s | Each tier adds 3 damage per hit for armed ground vehicles. |
| Armory | Vehicle plating I / II | 100 / 20, then 155 / 40 | 14 s, then 20 s | Each tier absorbs 2 damage per incoming hit on ground vehicles, including haulers. |
| Armory | Advanced chassis | 135 / 35 | 18 s | Factories can build siege guns and tank destroyers. |
| Infantry school | Precision training | 70 / 10 | 12 s | Barracks can train marksmen. |
| Infantry school | Infantry weapons I / II | 80 / 15, then 120 / 30 | 13 s, then 18 s | Each tier adds 2 damage per infantry hit. |
| Infantry school | Body armor I / II | 80 / 15, then 120 / 30 | 13 s, then 18 s | Each tier absorbs 1 damage per incoming hit on infantry. |
| Infantry school | Field triage | 105 / 30 | 16 s | Barracks can train field surgeons. |
| Avionics lab | Assault aviation | 125 / 40 | 18 s | Helipads can build assault gunships. |
| Avionics lab | Aircraft weapons I / II | 120 / 35, then 180 / 55 | 16 s, then 22 s | Each tier adds 3 damage per aircraft hit. |
| Avionics lab | Airframe armor I / II | 115 / 30, then 170 / 50 | 15 s, then 21 s | Each tier absorbs 2 damage per incoming hit on aircraft. |
| Avionics lab | Flight coordination | 150 / 45 | 20 s | Helipads can build twin-tail fighters. |
| Naval bureau | Carrier aviation | 205 / 70 | 25 s | Unlocks the aircraft carrier at shipyards. |
| Naval bureau | Amphibious lift | 110 / 25 | 15 s | Unlocks the landing ship at shipyards. |
| Naval bureau | Heavy hulls | 175 / 55 | 24 s | Shipyards can launch destroyers, battleships and missile cruisers. |
| Naval bureau | Naval weapons I / II | 130 / 35, then 195 / 60 | 17 s, then 24 s | Each tier adds 4 damage per naval hit. |
| Naval bureau | Hull reinforcement I / II | 130 / 35, then 195 / 60 | 17 s, then 24 s | Each tier absorbs 3 damage per incoming hit on ships. |

Each attack and armor upgrade track requires its own first tier before its second. Attack bonuses add to the damage against the chosen target. Armor then subtracts from that hit, down to a minimum of 1 damage. Structures receive neither bonus. The tank destroyer has 170 HP, reaches 8.2 tiles and deals 54 damage against armor or 14 against other surface targets before upgrades.

The escort frigate is available at any completed shipyard and provides air defense. The destroyer specializes against other ships. The battleship has 790 HP and can bombard buildings from 10.4 tiles away. All three use deeper water, deploy offshore, and spread out in formation.

A finished ground turret automatically engages enemy infantry, vehicles and buildings. Each hit deals 22 damage, or 32 against armor. It reloads in 1.65 seconds. Air-defense turrets hit aircraft for 30 every 1.5 seconds. Offshore sea-defense batteries hit ships for 65 or aircraft for 30 every 2.4 seconds, reaching beyond a battleship’s 10.4-tile bombardment range.

Light tanks have 155 HP, travel 1.50 tiles per second, and hit for 17. Battle tanks have 280 HP, travel 0.95 tiles per second, and hit for 32. Heavy tanks have 470 HP, travel 0.66 tiles per second, and hit for 55. Both armies pay the same costs and use the same queues. The northern base fields light, battle, and heavy tanks as its metal and oil deliveries allow.

Infantry and combat vehicles share ground space. Supply trucks pass through all mobile units, including other trucks, and keep following terrain and building limits. They remain selectable and vulnerable to attack. Ships have their own collision footprints, with larger hulls taking more room. Aircraft separate from each other and can pass over surface units. Both sides follow the same spacing rules.

Weapon reach, measured from the unit center, is 4.6 tiles for rifle infantry, 5 for gunners, 6.7 for rocketeers, 5.4 for light tanks, 6.3 for battle tanks, and 7 for heavy tanks. Selecting one unit displays its effective range on the battlefield. Tank turrets can fire across the hull while stationary. Shell flashes and rocket trails show shot direction. An idle unit fires at enemies in range. Automatic targeting favors armed threats and each specialist’s counters within firing range. Right-clicking an enemy overrides that choice. Attack Move can acquire targets another 1.6 tiles away and close to firing distance. On either side, an armed mobile unit hit while idle, patrolling, or on Attack Move can pursue the attacker and return fire through fog, provided its weapon can engage that target. A unit following a Move order, including a right-click on open ground, keeps going when hit. Only the unit hit receives the contact. An existing fight, repair, return flight or strafing run takes priority. When the attacker is gone, the unit resumes its route.

Rocketeers deal 42 damage per hit against tanks and 12 against other targets. Machine gunners walk at 0.78 tiles per second compared with rifle infantry’s 1.12. They deal 13 damage per hit against infantry and 5 against other targets. Field medics are unarmed. While idle or attack-moving they stop to restore up to 12 HP every 1.2 seconds to the most injured friendly infantry member within 2.6 tiles, excluding themselves. Move orders take priority over treatment.

Scout helicopters have 145 HP, travel 2.25 tiles per second, and hit air or ground targets for 20 within 5.7 tiles. They fly over terrain and buildings. Armed infantry and other helicopters can engage them. Rocketeers deal 32 damage to aircraft. Helipads launch aircraft at the pad and accept rally points over water. The northern base adds a helipad after fielding its first mixed armor force.

Patrol boats have 210 HP, move at 1.65 tiles per second, and deal 20 damage every 1.65 seconds within 7.2 tiles. They can engage shore units, buildings, aircraft, and other boats. Ships stay in navigable water. Inland move orders and shipyard rallies resolve to the closest navigable water cell. Destroying a shipyard frees its water tiles. Older checkpoints keep existing structures at their original sizes and locations, including shipyards and their production queues. On coastal operations the enemy also constructs a shipyard, pays for boats, and attacks along the coast.

Coastal monitors have 325 HP, travel at 0.82 tiles per second, and reach 8.8 tiles. They hit structures for 70 and surface units for 30 every 3.4 seconds. They favor buildings within reach. The northern shipyard can build monitors later in its production cycle.

An aircraft carrier operates in deep water and launches with one interceptor and one strike aircraft on deck. Select the carrier, press **F**, then click a destination or an enemy to launch all docked planes. They can take independent orders. Press **J** on the carrier to recall its wing to the ship’s current position. To assign a friendly fixed-wing aircraft, select the plane and right-click the carrier. Each carrier has four slots shared by its docked and airborne aircraft. Recovered planes keep their health. If the carrier sinks, planes on deck are lost and airborne planes remain under command. Automatic fighter defense starts enabled. A hostile unit within 11 tiles of the ship scrambles docked interceptors and twin-tail fighters. Surface contacts trigger a protective orbit around the moving ship. Fighters intercept hostile aircraft and can pursue them out to 15 tiles from the carrier. When a contact is gone, they intercept another aircraft, cover remaining surface contacts, or recover aboard. Manual orders take control of a scrambled fighter. **C** toggles automatic defense. **J** recalls the wing and holds automatic launches until re-enabled.

Fixed-wing aircraft can stay airborne indefinitely. Recovered aircraft are immediately available to launch again.

A surviving carrier automatically rebuilds each destroyed assigned plane for free, including aircraft assigned after launch. It builds the same model, one at a time, in six times the normal helipad production time. An interceptor takes 60 seconds and a strike aircraft takes 78 seconds. Each replacement reserves the lost plane’s slot and arrives ready to launch. Select the ship to see the current countdown and how many planes are waiting. Sinking the ship cancels its queue.

With automatic launches enabled, the included strike aircraft also launches against an armed enemy surface unit within 11 tiles. It returns to the deck when the contact clears. Select a carrier to see how many planes are ready, or an aircraft to see its remaining flight time.

A landing ship has eight cargo spaces. An infantry unit uses one space, a supply truck uses two, and an armored vehicle uses three. Bring the troops to a beach, select the ship, press **G**, and click clear shoreline near them. The ship boards eligible friendly units closest first within 2.2 tiles of that point. Press **U** and click a clear beach to land the troops. The ship stays afloat while the troops take separate positions on land. Units that cannot fit at the landing site remain aboard. New Tidewater matches have an eastern shore across the bay. Earlier checkpoints keep their original coastline.

A transport helicopter has six seats. Select it, press **G**, and click a squad or pickup point. Right-clicking a friendly soldier also orders pickup. The helicopter takes the nearest friendly infantry within 2.2 tiles on arrival. Embarked soldiers retain their health and control groups and cannot act or be targeted independently. Press **U** and click open land on the field or tactical map to unload. Passengers without a free landing spot stay aboard. Losing the helicopter costs everyone aboard.

Scout cars favor infantry and travel at 3.2 tiles per second for Ironclad or 3.8 for other factions when sent ahead on their own. In a mixed ground formation they match the slowest unit. Flak carriers have a 7.4-tile reach and favor aircraft. Interceptors and twin-tail fighters circle on station, chase hostile aircraft on focus-fire or attack-move orders, and keep flying as they engage. Press **S** and click the field or tactical map, or right-click enemy ground troops with interceptors or twin-tail fighters, to order one strafing pass. Each fighter can land up to three forward bursts on hostile infantry or vehicles within 2.5 tiles of the marked point. Each interceptor burst deals 14 damage, each twin-tail burst deals 16, and each strike aircraft burst deals 20 before research and armor. After the pass, the aircraft circles with weapons held or continues its queued orders. Empty runs fly through. The wing stays under player control and carrier recall interrupts the pass. An interceptor air-to-air hit deals 36 damage. A twin-tail volley deals 30 per aircraft hit. A shot requires range and a heading within 18 degrees of the target. Selecting a fighter shows its firing cone. Selecting a carrier with automatic defense enabled shows its launch radius. Fighters track their target and can fire several times on approach before banking for another pass. Interceptors fly at 5.2 tiles per second and reload in 0.55 seconds. Twin-tails fly at 4.8 and reload in 0.65 seconds. Move orders disengage, and Stop orders a local holding circle with weapons held. The northern helipad can also train interceptors. Strike aircraft circle on station and bank around for repeated passes on a focused or attack-move surface target. They deal 24 damage per aligned shot, or 72 against armor, and can fire again after 0.65 seconds. They also accept the single-pass Strafe order. Torpedo boats hit vessels for 44 and other surface targets for 10. Fleet tenders spend one metal to restore up to nine HP to another friendly boat within 3.25 tiles every 1.5 seconds.

## Northern base

The computer uses its own stockpile, mines, oil wells, refineries, trucks, construction timers, and production queues. It staffs each reachable working mine and oil well before adding extra haulers to longer routes. Fleet size depends on extraction rate, truck capacity, and the round trip to the closest reachable refinery. Factories pay for additional haulers and replacements. Trucks already in production and those due with unfinished refineries count toward local demand. Between combat orders the enemy can invest in deposits up to 28 hauling tiles away. For the farthest claims it budgets for a local refinery. A working extractor with a one-way haul of at least 7.5 tiles, or with no reachable refinery, can anchor a new refinery. The site must have a truck route of six tiles or less and save at least four tiles each way. Nearby mines and wells can share the building. It costs 150 metal, takes ten seconds, and starts receiving deliveries when construction finishes. Completed troops assemble near their outpost and in the northern bay. Each raid gathers a different target strength. Healthy armor can leave in smaller groups, while infantry need more bodies and unarmed support accompanies the attackers. A spotted outpost can prompt a lighter raid. Build-up waits for stronger forces and Veteran sends smaller groups sooner. Saving and resuming preserves the next raid’s strength target. Local defense can retain a specialist. Resource deliveries, production choices, and battlefield losses determine when forces are available. An alert announces each departure. Attacks on friendly haulers or buildings flag the location on the tactical map. Clicking the alert centers the camera, and HQ warnings take priority.

On island maps, once its factory, barracks and shipyard are operating and its trucks have delivered 900 metal, the enemy can claim an unoccupied resource island. It pays for pylons across the water, waiting for each to finish before extending its reach. Once the deposit is in range, it builds a mine or oil well and a refinery on the island. The refinery’s truck collects and unloads locally. The enemy can begin another claim after delivering 900 more metal.

The enemy builds a ground-defense turret within five tiles of an island refinery, keeping the truck route open. It researches Amphibious lift and pays for a landing ship to carry a tank and up to three armed infantry from its home beach. They stay on the island to defend the refinery. The ferry can supply another unguarded island or replace a wiped-out garrison. On Saltmarsh, a separate landing ship handles assaults on the player’s shore.

When two armored units, one aircraft, or three armed infantry approach within ten tiles of the northern HQ, its barracks can spend metal on a rocketeer or gunner. The enemy holds one matching available specialist back from its next wave while the threat remains.

The north pays for a scout car at its vehicle factory and sends it between contested deposits. On these surveys it returns fire if attacked. Helicopter sorties sweep alternating flanks. Troops and completed enemy buildings report outlying player structures within their sight radius. Ground and air raiders can divert toward the last reported position. Ships target outposts within reach of navigable water. An empty site clears the report when observed again, and unconfirmed reports expire after three minutes.

Two nearby aircraft, or air sightings on two decisions within 45 seconds, prompt the enemy to build one air-defense turret. A battleship approaching within 16 tiles of a completed northern building prompts an offshore sea-defense battery immediately. Other vessels trigger the same response after repeated sightings or in groups. Air contacts must be within 13 tiles. The enemy chooses a legal site covering the approach, pays normal prices and construction times, and can replace a destroyed defense.

Attacking trucks, extractors, refineries, or producers interrupts the enemy’s supply chain. It can replace losses when its remaining stockpile permits. Destroying the enemy HQ wins the mission.

## Resource deliveries

Each extractor holds up to 160 units. One truck loads at a time. A hauler takes up to 60 units after a one-second loading interval and drives to its refinery at 2.5 tiles per second. Resources enter the player’s stockpile on delivery.

A completed land or sea refinery can exchange the commander’s stockpiled resources immediately. **Buy oil (I)** spends 60 metal for 20 oil. **Buy metal (K)** spends 20 oil for 40 metal. Each order trades one batch, even with multiple refineries selected. Only deposits delivered by haulers count toward delivery objectives and statistics.

Select a completed refinery and open **Hauler routes (L)** to see reserves, each assigned truck’s current load, and its destination. Choose a specific operating extractor or return a truck to automatic collection. Haulers automatically choose an operating extractor, weighing available reserves against estimated travel time and loads claimed by waiting trucks. To dedicate a truck to metal or oil, select it and right-click the mine or well, or use **Assign route**. A loaded truck delivers its existing cargo before starting a newly assigned route.

## Repairs

Field mechanics are unarmed infantry who can accompany armor across the larger maps. While idle or attack-moving, each mechanic spends one metal to restore up to five HP to a nearby friendly armored vehicle or hauler every 1.5 seconds within 2.2 tiles. Move orders take priority.

Choose **Repair (V)** on damaged vehicles to send each to its nearest compatible producer, or right-click the desired producer. Factories repair ground vehicles, helipads repair aircraft, and shipyards repair vessels. One bay works in request order independently of the production queue. Service starts on arrival and costs one metal per increment of up to 8 HP. Factories repair every quarter second (32 HP per second). Helipads and shipyards repair every half second. Empty stockpiles pause work. A new movement order releases the bay. Haulers retain their cargo and assigned collection route. The northern army can service damaged reserves through its own economy.

## Orders and camera

- Click a unit to select it, Shift-click to add units, or drag a box around a group. When the box contains no friendly troops, it selects the most numerous completed friendly building type inside. Double-click a friendly unit or building to select friendly mobile units within five world tiles.
- Hold Shift while dragging another selection box to add friendly units to the current group. Overlapping boxes count each unit once.
- Save up to four groups of friendly units or completed matching buildings. Ctrl+1–4 or clicking an empty group button saves the current selection. A group button or its number recalls it on the field. Double recall centers the camera. Shift-click a button to replace its members. Alt+number recalls groups while construction and production keep their numeric shortcuts.
- **Move (M)** followed by a ground click sends units to their destination. **Attack Move (A)** engages enemies encountered on the way and resumes the route after combat. Right-click an enemy for a focused attack.
- Shift-right-click to append a destination. Shift-click the destination of a Move or Attack Move order to append that order. A selected unit shows its queued route on the field. **Patrol (T)** lets any mobile unit patrol between two chosen points. Click the first point and then the second on the field or tactical map. Units travel to the first point, then move back and forth. Armed units engage along the route. Haulers keep their cargo and suspend deliveries while patrolling. **Stop (X)** clears queued and patrol orders. Fighters circle and hold fire. Other armed units stop moving and can respond to new attacks. **Hold Position (Q)** cancels orders and keeps ground troops, ships and hovering aircraft stationary. They can fire at targets in range. A new movement order releases the hold. Stopped haulers retain their cargo until reassigned. Ground combat groups match nearby troops to formation slots and march at the slowest member’s pace. On Move and Attack Move, leaders ease off while others detour. At inland bridges each direction uses its own lane. Troops file through, then spread back into their assigned slots. Individual orders release units from the march.
- Right-click terrain with a producer, extractor, refinery or HQ selected to set its rally. A flag shows the point. New units leave their producer and head to its rally point. HQ supplies a default for facilities without their own. Haulers resume collection after rallying. Extractor rallies can act as waypoints for loaded trucks.
- Pan with arrow keys, middle-drag, Alt-drag, touch drag, or the tactical map. Scroll to zoom between 20% and 180% around the ground under the pointer. The zoom buttons use the viewport center. H centers HQ and Space pauses.
- The tactical map uses the battlefield’s isometric projection for terrain, units, structures, the viewport outline, and camera movement. Click or drag it to pan. Right-click the map to move selected units or set a building rally. Move, Attack Move, Patrol, and Set rally also accept a left-click or tap on the map. Hold Shift to append unit waypoints. A line marks the destination of a single selected unit or building.
- On touchscreens, tap a destination to give an order. For grid construction, tap once to preview a footprint and tap it again to build.

Red boxes mark recent attacks on your units and buildings on both the battlefield and tactical map. Click the warning to center on the reported location. The speaker button toggles weapon sounds, order confirmations and the attack alarm.

## Local checkpoints

The pause menu saves one manual checkpoint per operation in the browser on the current device. Saving again replaces that map’s slot. Continue from the pause or operation menu, including after a reload. The checkpoint preserves resources, units, active routes, production and repairs, construction, control groups, enemy plans, mission time, camera, and selection. Deploy starts a fresh game and leaves the saved checkpoint available.

## Hosting

GitHub Pages serves the static game from the root of the repository’s main branch. The game uses HTML, CSS, JavaScript, and the Canvas API. It runs locally by serving the same files over HTTP.

[Play Iron Basin](https://bishoppawn1.github.io/RTS/)

## Super units

On coastal operations, look for teal survey buoys over seabed metal and amber buoys over offshore oil. Build a Seabed mine or Offshore oil rig on the matching buoy. Place a Sea refinery in open water within construction range, then train a Sea hauler at the Shipyard. The mine extracts 16 metal per second and the rig extracts 12 oil per second. The boat automatically collects up to 85 metal or oil per trip from reachable platforms and unloads at a friendly Sea refinery. Right-click a working platform to dedicate a boat to it, or use the refinery’s Hauler routes panel to switch routes.

Every ship carries an independent anti-air gun, including carriers, tenders and landing ships. It automatically fires on the nearest enemy aircraft in range while the ship moves, attacks or supports the fleet. Right-click an enemy aircraft to give it priority without changing the ship’s current orders.

The Colossus siege crawler fires seismic shells for 180 damage (360 against structures), with half damage to other surface enemies within 4.5 tiles of impact. The Leviathan dreadnought fires a broadside at up to four surface targets within 14 tiles. The Aegis sky fortress costs 1,800 metal and 950 oil, takes 70 seconds to train, fires for 82 damage against air and surface targets and restores up to 150 HP to each other friendly unit within seven tiles every ten seconds. All three abilities operate automatically.

| Unit | Producer and research | Metal | Oil | Build time |
| --- | --- | ---: | ---: | ---: |
| Colossus siege crawler | Vehicle factory, Advanced chassis | 2,400 | 850 | 80 s |
| Leviathan dreadnought | Shipyard, Heavy hulls | 3,000 | 1,200 | 95 s |
| Aegis sky fortress | Helipad, Assault aviation | 1,800 | 950 | 70 s |

## Factions

Choose a faction before starting a base-building operation or Versus match. The host chooses for co-op. Ironclad is the default for new games. Each of the 45 shared unit classes has three distinct designs in sim.js (ROSTERS). Earlier numerical unit examples describe base classes. The field manual opens on the active design. Use **Compare faction** to preview other rosters without changing the match. Issued mission forces, reinforcements, deck aircraft and trained units use their owner’s design. Faction choices do not multiply army damage, protection or production speed. Each faction also has a unique producer and two specialists.

- Ironclad fields costly, durable units with longer build times. Its Bastion (220 metal, 14 s) restores 20 HP to friendly units within 7 tiles every 8 s. Wardens absorb 7 damage per hit. Lifelines restore 24 HP to other nearby units within 7 tiles every 10 s.
- Farwatch specializes in range and siege. Siege works (180 metal, 12 s, 3 × 2) train Lancers and Kites. Existing saves keep the producer and its queue. Build a separate Siege battery (200 metal, 14 s, 2 × 2) to automatically bombard ground targets within 13 tiles every 4 s for 34 damage (80 vs buildings), with half damage within 1.8 tiles. Neither building requires the other. Lancers deal 52 damage to structures at range 9 or 13 when deployed. Kites fly and engage two targets at range 8.
- The Foundry Guild builds cheap, fragile units quickly to overwhelm opponents. Its Turbo forge (210 metal, 13 s) increases research speed by 25% for friendly labs within 8 tiles. Coverage does not stack. Riveters repair 14 vehicle HP per metal. Arc rovers engage three surface targets per volley.

### Ironclad • Hold the line

Press Q to brace light, battle, heavy and guard tanks, Wardens and the Colossus. They absorb 3 extra damage per hit while stationary. Move or press X to pack up.

Press Q on a recovery crawler to set up a repair station. It can repair three vehicles per cycle within 5 tiles at 1 metal per patient. A Bastion provides free healing every 8 seconds.

Armory upgrade • Entrenchment costs 150 metal and 35 oil and takes 20 seconds. It raises the bracing bonus to 5 armor.

### Farwatch • Mark and bombard

Scout cars, marksmen and Kites mark enemies they hit for 6 seconds. A cyan crosshair shows your marks. Your tank destroyers, siege guns, Lancers, Colossus, monitors, rocket barges, siege batteries and strike aircraft do 35% more damage against marked targets before armor.

Press Q to deploy siege guns, Lancers, the Colossus, monitors and rocket barges. They gain 4 tiles of range and a blast radius of at least 1.8 tiles. Siege guns reach 14 tiles. Move or press X to pack up.

Armory upgrade • Target tracking costs 125 metal and 40 oil and takes 18 seconds. Marks last 10 seconds.

### Foundry Guild • Send waves

Select a single producer and press Z to train three units together for 2.5 times the single price and time. Costs round up. Barracks produce infantry, factories light tanks, helipads helicopters, shipyards patrol boats and Turbo forges Arc rovers.

Press N to pay for another batch automatically whenever the queue empties and funds allow. Set a rally point with P. Press N again to stop future orders. Canceling a batch also stops repeat orders and refunds the unspent fraction.

Infantry squads, gunners, skirmishers, light tanks, battle tanks and Arc rovers reload 20% sooner when at least five of these units, including the shooter, are within 5 tiles.

Destroy enemy armor, ships or haulers within 7 tiles of your Riveter or Arc rover to salvage 20% of the wreck’s metal price. Armory upgrade • Recycling raises this to 35% for 100 metal and 25 oil. It takes 15 seconds.
