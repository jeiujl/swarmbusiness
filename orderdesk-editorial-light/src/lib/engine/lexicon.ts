/**
 * What the trade calls things, as data. Our word first, then the other ways
 * people write it, in English and in the Spanish of a job site. The catalog's
 * own descriptions and the contractor's words go through the same table, so it
 * only has to bring both to the same place.
 *
 * "@color=black" on the left means the words state an attribute. A spelling that
 * stands under two entries can mean either: "ss" is set screw or stainless.
 */

export const TRADE_WORDS = `
breaker: breakers, bkr, bkrs, brkr, brkrs, brk, breakr, circuit breaker, circuit breakers, cb, pastilla, pastillas
arcfault: afci, afcis, cafci, cafi, afi, afcn, arc fault, arc flt
gfci: gfi, gfcis, gfis, ground fault, ground flt
dualfunction: dual function, dual purpose, af/gf
tandem: tandems, twin, piggyback, piggy back, slimline
receptacle: receptacles, recept, recepts, recep, receps, recp, recepticle, recepticles, receptical, rcpt, rec, recs, outlet, outlets, tomacorriente, tomacorrientes, contacto, contactos, enchufe, enchufes
duplex: duplx, dplx, doble
switch: switches, swtch, swt, sw, apagador, apagadores
toggle: tog, tgl
decora: decorator, rocker
tamper: tamper resistant, tamper resist, tamper proof, tamperproof, tr
weatherresistant: weather resistant, weather resist, wr, outdoor
weatherproof: weather proof, wp, bell, rainproof, outdoor
raintight: rain tight
spec: spec grade, specification grade, commercial grade, comm, commercial
hospital: hospital grade, hosp grade, hosp, hg
plate: plates, wall plate, wall plates, wallplate, wallplates, cover plate, cover plates, faceplate, face plate, placa, placas
cover: covers, cvr, tapa, tapas
blank: blanks, blnk, ciega
box: boxes, bxs, caja, cajas
jbox: j box, j boxes, jboxes, junction box, junction boxes
square: sq, sqr, cuadrada
octagon: oct, octagonal
handy: utility
deep: hondo, honda, dp, profundo, profunda, profundos, profundas
extension: ext, extn
mudring: mud ring, mud rings, plaster ring, plaster rings, device ring, p ring
ring: rings
oldwork: old work, cut in, remodel, retrofit
newwork: new work
nailon: nail on, nail up, nailons, nail ons
connector: connectors, conn, conns, connectr, conector, conectores, conectors, conecter, conecters, connecter, connecters, connector's, cnctr
coupling: couplings, cplg, cplgs, coup, coups, coupler, couplers, cople, coples, cpling, cplng
strap: straps, strp, abrazadera, abrazaderas
onehole: one hole, single hole, 1 hole, 1h
twohole: two hole, double hole, 2 hole, 2h
elbow: elbows, ell, ells, elb, codo, codos
sweep: sweeps
bushing: bushings, bshg, bushng
locknut: locknuts, lock nut, lock nuts
nipple: nipples, nipl
reducer: reducers, reducing, rdcr
union: unions
tee: tees
conduitbody: conduit body, conduit bodies, condulet, condulets, lb, lbs, ll, lls, lr, lrs, l b, lb conduit body, lb conduit bodies, conduit body lb, conduit body type lb, type lb conduit body, lb body, lb bodies, lb condulet, lb condulets, ll conduit body, ll conduit bodies, conduit body ll, conduit body type ll, type ll conduit body, ll body, ll bodies, ll condulet, ll condulets, lr conduit body, lr conduit bodies, conduit body lr, conduit body type lr, type lr conduit body, lr body, lr bodies, lr condulet, lr condulets, t conduit body, t conduit bodies, conduit body t, conduit body type t, type t conduit body, t body, t bodies, t condulet, t condulets, tee conduit body, tee conduit bodies, conduit body tee, conduit body type tee, type tee conduit body, tee body, tee bodies, tee condulet, tee condulets, c conduit body, c conduit bodies, conduit body c, conduit body type c, type c conduit body, c body, c bodies, c condulet, c condulets, x conduit body, x conduit bodies, conduit body x, conduit body type x, type x conduit body, x body, x bodies, x condulet, x condulets
setscrew: set screw, set screws, setscrews, ss, de tornillo, con tornillo
compression: compr, compress, cmpr, comp
insulated: insul, ins
conduit: cndt, conduits, tubo, tubos, tuberia, cond
pipe: pipes, tuberia
flex: flexible, greenfield, fmc
liquidtight: liquid tight, liqtight, liqtite, liq tite, liq tight, liquidtite, liquid tite, sealtite, seal tite, sealtight, seal tight, lfmc, lfnc, carflex, lt
whip: whips
wire: wires, alambre
cable: cables
thhn: thwn, thhw, thwn 2, building wire
romex: nm b, nmb, nm, nm cable, romx, romax, non metallic cable, nonmetallic cable
mc: metal clad, metalclad, armored cable, bx cable, ac cable
uf: uf b, ufb, direct burial, underground feeder
statwire: stat wire, tstat wire, thermostat wire, thermostat cable, tstat cable, stat cable
socord: so cord, soow, sjoow, sjoo, sjtow, rubber cord, portable cord, soow cord, so cable
ser: seu, service entrance, service cable
bare: desnudo
ground: grd, grnd, gnd, grounding, tierra
fuse: fuses, fusible link, fusibles, fus
timedelay: time delay, slow blow, slo blo, slowblow, slo blow, dual element, td, delay, slow burn
fastacting: fast acting, fast blow, fastblow, quick blow, fast act, non delay, quick acting
lowpeak: low peak
onetime: one time, 1 time
fuseblock: fuse block, fuse blocks, fuse holder, fuse holders, fuseholder, fuseholders
contactor: contactors, contacter, contacters, contctr, cntctr, contator, contators, cntr
definitepurpose: definite purpose, def purpose, dp
starter: starters, strtr, arrancador
overload: overloads, ovld, ol, o l
relay: relays, rly, relevador
icecube: ice cube
timeclock: time clock, time clocks, time switch, time switches
auxiliary: aux
transformer: transformers, xfmr, xformer, xfrmr, transfmr, transformador
primary: pri, primario
secondary: sec, secundario
pushbutton: push button, push buttons, pushbuttons, pb, push btn
estop: e stop, emergency stop
disconnect: disconnects, disco, discos, disc, safety switch, safety switches, disconect, disconects, dissconnect, desconectador, desconectadores
pullout: pull out, pullouts
fused: fusible, fuseable, fusable
nonfused: non fused, unfused, non fusible, nonfusible, not fused, n f, nf, sin fusible, sin fusibles
heavyduty: heavy duty, hd, hvy duty
generalduty: general duty, gd, gen duty
nema3r: nema 3r, type 3r, 3r, n3r, outdoor, exterior
nema1: nema 1, type 1, n1, indoor
nema4x: nema 4x, type 4x, n4x
ac: a c, air conditioner, air conditioning
enclosure: enclosures, encl, gabinete, can
loadcenter: load center, load centers, load centre, loadcenters, panelboard, breaker panel, panel, panels, panelboards
mainbreaker: main breaker, mcb, mb
mainlug: main lug, main lugs, mlo
fixture: fixtures, fxtr, luminaire
troffer: troffers, layin, lay in
flatpanel: flat panel, flat panels, panel light, led panel, led panels, led flat panel, panel, panels
waterpanel: water panel, water panels, evaporator pad, evaporator pads, evaporator panel
highbay: high bay, high bays, highbays, hi bay, hibay
wallpack: wall pack, wall packs, wallpacks
exitsign: exit sign, exit signs, exit light, exit lights, exit, sign, signs, exit and emergency, exit emergency, emergency exit
emergency: emer, egress, exit and emergency, exit emergency, emergency exit
bugeye: bug eye, bug eyes, bugeyes
combo: combination
vaportight: vapor tight, vapour tight, vaportite
strip: strips
wrap: wraparound, wrap around, wraps
lamp: lamps, bulb, bulbs, foco, focos, lampara, lamparas
ballast: ballasts, ballst, balastro
photocell: photo cell, photo cells, photocells, photo eye, photoeye, photocontrol, photo control, dusk to dawn
occupancy: occupancy sensor, occ sensor, motion sensor, motion switch, vacancy sensor, motion, occ
flood: floods, floodlight, floodlights, flood light, flood lights
downlight: downlights, can light, can lights, recessed light, recessed lights, canless, wafer, wafers
dimmer: dimmers
smoke: smoke detector, smoke detectors, smoke alarm, smoke alarms, smokes
wirenut: wire nut, wire nuts, wirenuts, wing nut, wing nuts, wingnut, wingnuts, wire connector, wire connectors, twist on, twist on connector, twist on connectors, twist on wire connector
levernut: lever nut, lever nuts, levernuts, wago, wagos, lever connector, lever connectors, lever wire connector
electricaltape: electrical tape, elec tape, e tape, vinyl tape, vinyl electrical tape, black tape, cinta electrica, cinta aislante
tape: tapes, cinta
foiltape: foil tape, aluminum tape, aluminum foil tape
teflontape: teflon tape, ptfe tape, thread tape, ptfe, thread seal tape, teflon
ducttape: duct tape
cabletie: cable tie, cable ties, zip tie, zip ties, zipties, ziptie, tie wrap, tie wraps, tywrap, tywraps, ty wrap, ty wraps, ty rap, ty raps, cincho, cinchos, wire tie, wire ties
groundrod: ground rod, ground rods, grnd rod
acorn: acorns, acorn clamp, ground rod clamp
strut: unistrut, kindorf, uni strut, superstrut, strut channel, channel strut
springnut: spring nut, spring nuts, strut nut, strut nuts, channel nut, channel nuts
threadedrod: threaded rod, all thread, allthread, thread rod, redi rod, varilla roscada, varilla, rod, rods
beamclamp: beam clamp, beam clamps
capacitor: capacitors, cap, caps, capasitor, capasitors, capacitator, capaciter, capcitor, capacitador, condensador, condensadores, capacitores
endcap: end cap, end caps, pipe cap
run: marcha
start: arranque
hardstart: hard start, kick start, kickstart, hard starts
motor: motors, mtr, mtrs, motr, motores
condenserfan: condenser fan, cond fan, condensor fan, condensing fan, outdoor fan, de condensador, de condensadora, de abanico, abanico, de ventilador
blower: blwr, blowers
inducer: inducers, draft inducer, combustion blower, draft blower
fanblade: fan blade, fan blades
blade: blades, aspa, aspas
thermostat: thermostats, tstat, tstats, t stat, t stats, stat, stats, thermastat, thermostst, termostato, termostatos
programmable: prog, program, programable
nonprogrammable: non programmable, non prog, nonprog, non programable
wifi: wi fi, smart, wireless
heatpump: heat pump, heat pumps, heatpumps
refrigerant: refrigerants, freon, refrig, refrigerante, gas refrigerante
filterdrier: filter drier, filter driers, filter dryer, filter dryers, drier, driers, dryer, dryers, filterdryer, drier filter
lineset: line set, line sets, linesets
tube: tubing, tubes, tubn
soft: annealed
hard: hard drawn
sweat: cxc, solder, soldered, swt, c x c
flare: flared, flr
solder: solders, soldering, soldadura
fitting: fittings, ftg, ftgs
filter: filters, filtr, fltr, filtro, filtros
pleated: pleat, pleats, pleateds
igniter: igniters, ignitor, ignitors, ignitr, hsi, encendedor
flamesensor: flame sensor, flame sensors, flame rod, flame sense rod, sensor de flama
gasvalve: gas valve, gas valves
pressureswitch: pressure switch, pressure switches, press switch
limitswitch: limit switch, limit switches, limit sw, rollout switch, roll out switch, limit control
controlboard: control board, control boards, circuit board, furnace board, control module, defrost board, ignition board
condensatepump: condensate pump, condensate pumps, cond pump
thermocouple: thermocouples, thermo couple, thermo couples, thermocople, thermacouple, termopar, termopares
aquastat: aquastats, aqua stat, aqua stats
circulator: circulators, circulating pump, circulating pumps, circ pump, circ pumps, circulater
multimeter: multimeters, multi meter, multi meters
floatswitch: float switch, float switches, safety float, overflow switch, wet switch
schrader: schraeder, access valve, valve core, valve cores, access fitting
equipmentpad: equipment pad, equipment pads, condenser pad, condenser pads, unit pad
expansionvalve: expansion valve, expansion valves, txv, txvs, tx valve, thermal expansion valve
reversingvalve: reversing valve, reversing valves
crankcase: crank case
sequencer: sequencers
bearing: bearings, brg, brgs, brng, brngs, bearng, balero, baleros, rodamiento, rodamientos, cojinete
sealed: 2rs, 2rs1, 2rsr, 2rsh, ddu, llu, double sealed, rubber seal, rubber seals, rubber sealed
shielded: zz, 2z, double shield, double shielded, metal shield, metal shields
pillowblock: pillow block, pillow blocks, pillowblocks, plummer block
flangebearing: flange bearing, flange bearings, flange block, flanged bearing, flange unit
belt: belts, v belt, v belts, vbelt, vbelts, banda, bandas, correa, correas
cogged: cog, notched
sheave: sheaves, shieve, shieves, sheive, pulley, pulleys, polea, poleas
valve: valves, vlv, vlvs, vavle, valvula, valvulas
plugonneutral: plug on neutral
inuse: in use, while in use, bubble
beamclamp: beam clamp, beam clamps, c clamp, c clamps
leddriver: led driver, led drivers, led power supply, led power supplies
ballvalve: ball valve, ball valves, ballvalves, valvula de bola, shutoff, shut off, shutoff valve, shut off valve, shutoffs
gatevalve: gate valve, gate valves, gatevalves
checkvalve: check valve, check valves, checkvalves, swing check, swing checks, spring check, spring checks
threaded: thrd, thd, npt, fnpt, fip, ips, screwed, threads, roscado, fpt
fullport: full port, full bore, fp
blackiron: black iron, black malleable, blk iron, black malleable iron, malleable
galvanized: galv, galvd, galvanised, hot dipped, hdg, galvanizado
screw: screws, scrw, scrws, tornillo, tornillos
selfdrilling: self drilling, self drill, self drillers, self driller, self tapper, self tappers, self tapping, teks, tek, selftapping, self tap, zip screw, zip screws, autorroscante
hexhead: hex head, hwh, hex washer head, hex washer, hex hd
bolt: bolts, blt, blts, perno, pernos
nut: nuts, tuerca, tuercas
washer: washers, wshr, wshrs, rondana, rondanas, arandela, arandelas
fender: fenders
lag: lags, lag bolt, lag bolts, lag screw, lag screws
anchor: anchors, anch, taquete, taquetes, ancla, anclas
wedge: wedges
dropin: drop in, drop ins, dropins
sleeve: sleeves
concretescrew: tapcon, tapcons, concrete screw, concrete screws, masonry screw, masonry screws
togglebolt: toggle bolt, toggle bolts, toggler, butterfly anchor, molly
lubricant: penetrating oil, penetrant, wd 40, lube
threadlocker: thread locker, thread lock
antiseize: anti seize, never seize, neverseize
pipedope: pipe dope, pipe sealant, thread sealant, pipe joint compound, thread compound
silicone: silicon, caulk, caulking, rtv, silicona
gloves: glove, guantes
glasses: safety glasses, safety glass, lentes, lentes de seguridad
sawblade: saw blade, saw blades, sawzall blade, sawzall blades, recip blade, recip blades, reciprocating saw blade, reciprocating saw blades, reciprocating blade, sawzall
drillbit: drill bit, drill bits, broca, brocas
unibit: step bit, step bits, step drill, uni bit
holesaw: hole saw, hole saws
battery: batteries, batts, batt, pila, pilas, bateria, baterias, 9 volts, nine volts
rags: rag, shop towels, shop towel, wipers, trapos
cleaner: cleaners, clnr, limpiador
brakecleaner: brake cleaner, brake clean, brake parts cleaner, brakleen, brake kleen
coilcleaner: coil cleaner, condenser cleaner, evap cleaner, condenser coil cleaner, limpiador para condensador, limpiador de condensador, limpiador para serpentin, limpiador de serpentin
contactcleaner: contact cleaner, electrical cleaner, electronics cleaner
cuttingoil: cutting oil, threading oil, dark cutting oil
grease: greases, grasa
nitrogen: nitro, dry nitrogen
brazing: silver solder, sil phos, silphos, brazing alloy, brazing rod, brazing rods, silfos
flux: soldering paste
leakdetector: leak detector, leak detect, bubble solution, bubbles
calblue: cal blue plus, cal blue
markingpaint: marking paint, marking spray, inverted paint, upside down paint, inverted marking paint
absorbent: oil dry, floor dry, kitty litter
flashlight: flashlights, flash light
doorcloser: door closer, door closers
doorstop: door stop, door stops, doorstops
doorsweep: door sweep, door sweeps
doorbell: door bell, door bells, doorbells, door chime, door chimes
trashbag: trash bag, trash bags, garbage bag, garbage bags, can liner, can liners, bolsas de basura
worklight: work light, work lights, worklights, shop light, shop lights, drop light, drop lights, string lights, stringer lights
headlamp: head lamp, head lamps, headlamps, head light, head lights
nightlight: night light, night lights
ladder: ladders, step ladder, step ladders, stepladder, stepladders, extension ladder, extension ladders, escalera, escaleras
firstaid: first aid, first aid kit, first aid kits, first aid box
windowunit: window unit, window units, window ac, window air conditioner, window air conditioners, window shaker, window shakers
housewrap: house wrap, tyvek
roofjack: roof jack, roof jacks, roof boot, roof boots, pipe boot, pipe boots, roof flashing
floorregister: floor register, floor registers, wall register, wall registers, ceiling register, ceiling registers
weatherhead: weather head, weather heads, weatherheads, service head, service heads, service entrance head
epoxy: cold weld, jb weld, j b weld, epoxies
tiewire: tie wire, tie wires, rebar wire
pullstring: pull string, pull strings, pull line, jet line, mule tape
compressor: compressors
adapter: adapters, adaptor, adaptors, adptr, adaptador
male: mip, mnpt, mpt, macho
female: hembra
snapin: snap in, snap2it, snap 2 it
stainless: stainless steel, s s, inox
clamp: clamps
hanger: hangers
gasket: gaskets
plug: plugs, clavija
socket: sockets
dpdt: 2pdt
handle: handles
kit: kits
@family=HOM: homeline, home line, hom
@family=QO: qo
@family=Q-LINE: q line, qline, thql
@family=RK5: rk5, rk 5
@family=RK1: rk1, rk 1
@family=CC: class cc
@family=J: class j, j fuse, j fuses, type j
@family=R: class r, type r, r fuse, r fuses, r block, r blocks
@family=MIDGET: midget
@body=LB: lb, lbs, lb conduit body, lb conduit bodies, conduit body lb, conduit body type lb, type lb conduit body, lb body, lb bodies, lb condulet, lb condulets
@body=LL: ll, lls, ll conduit body, ll conduit bodies, conduit body ll, conduit body type ll, type ll conduit body, ll body, ll bodies, ll condulet, ll condulets
@body=LR: lr, lrs, lr conduit body, lr conduit bodies, conduit body lr, conduit body type lr, type lr conduit body, lr body, lr bodies, lr condulet, lr condulets
@body=T: t conduit body, t conduit bodies, conduit body t, conduit body type t, type t conduit body, t body, t bodies, t condulet, t condulets, tee conduit body, tee conduit bodies, conduit body tee, conduit body type tee, type tee conduit body, tee body, tee bodies, tee condulet, tee condulets
@body=C: c conduit body, c conduit bodies, conduit body c, conduit body type c, type c conduit body, c body, c bodies, c condulet, c condulets
@body=X: x conduit body, x conduit bodies, conduit body x, conduit body type x, type x conduit body, x body, x bodies, x condulet, x condulets
@material=copper: copper, cu, cobre
@material=aluminum: aluminum, aluminium, alum, al, aluminio
@material=brass: brass, brs, laton, bronce
@material=stainless: stainless, stainless steel, ss, 304 ss, 316 ss, 18 8, sst
@material=zinc: zinc, zinc plated, plated, zn
@material=steel: steel, stl, acero
@material=EMT: emt, thinwall, thin wall, electrical metallic tubing, e m t
@material=PVC: pvc, plastic conduit
@material=RMC: rmc, rigid, grc, rgd, rgs, galvanized rigid, heavywall, heavy wall, rigido
@material=IMC: imc
@material=nylon: nylon, nyl
@color=black: black, blk, bk, blck, negro, negra, negros
@color=white: white, wht, wh, whte, wite, blanco, blanca, blancos
@color=red: red, rd, rojo, roja, rojos
@color=green: green, grn, gn, gren, verde, verdes
@color=blue: blue, blu, azul, azules
@color=yellow: yellow, yel, ylw, yllw, amarillo, amarilla, amarillos
@color=orange: orange, orn, org, orng, naranja
@color=gray: gray, grey, gry, gris
@color=brown: brown, brn, marron
@color=ivory: ivory, ivry, iv, ivy, marfil
@color=almond: almond, alm, light almond, lt almond
@color=violet: violet, purple, morado
@color=tan: tan
@color=pink: pink
@color=clear: clear
@stranding=stranded: stranded, str, strd, strnd, strnded, stranded wire, trenzado
@stranding=solid: solid, sol, sld, solido
@shape=round: round, rnd, redondo, redonda
@shape=oval: oval, ovl, ovalo, ovalado
@poles=1: sencillo, sencilla, sencillos, sencillas, single pole, one pole, sgl pole, spst, sp, un polo, singlepole, single pull, s p
@poles=2: double pole, two pole, dpst, dp, dpdt, dos polos, doublepole, dbl pole, double pull, d p
@poles=3: three pole, triple pole, tres polos, threepole, 3pst
@phase=1: single phase, one phase, monofasico
@phase=3: three phase, trifasico
@gang=1: single gang, one gang, sgl gang
@gang=2: double gang, dubble gang, dbl gang, two gang, doble gang
@gang=3: three gang, triple gang
@gang=4: four gang
@volts=9: 9 volts, nine volts
@hp=1/2: half horse, half hp, half horsepower
@hp=1/4: quarter horse, quarter hp
@hp=3/4: three quarter horse, three quarter hp
@hp=1/3: third horse, third hp, one third hp, one third horse
@hp=1/6: sixth horse, sixth hp, one sixth hp, one sixth horse
`;

/**
 * Nouns people swap freely. An item called one of them also answers to the others.
 * A "~" marks a wider word or a neighbour, for which it is only a guess: a "3/4
 * fitting" may be a coupling, and "galvanized pipe" is no conduit.
 */
export const LOOSE_NOUNS = `
wire: cable cord
fanblade: blade
cable: wire
cord: cable wire
conduit: ~pipe ~tube
disconnect: switch
plate: cover
cover: plate
enclosure: box cabinet jbox
box: enclosure jbox
jbox: enclosure
lamp: light tube
light: fixture
fixture: light
adapter: ~connector ~fitting
connector: ~fitting ~adapter
coupling: ~fitting
elbow: ~fitting
strap: clamp
clamp: strap
nut: ~connector
wirenut: connector
levernut: connector
condensatepump: ~pump
circulator: ~pump
highbay: ~light ~fixture
flatpanel: ~light ~fixture
wallpack: ~light ~fixture
vaportight: ~light ~fixture
emergencylight: ~light ~fixture
tee: ~fitting
union: ~fitting
bushing: ~fitting
`;

/** Brand names, ours and others', with the ways they are shortened. */
export const BRAND_WORDS = `
Square D: square d, sq d, sqd, sqare d, squared, square dee
Schneider Electric: schneider electric, schneider, telemecanique
Eaton: eaton, cutler hammer, cutler, cuttler hammer, culter hammer
Siemens: siemens, seimens, simens, siemans, ite
Murray: murray
GE: ge, general electric
ABB: abb
Bussmann: bussmann, bussman, buss, busman, bussmn
Littelfuse: littelfuse, little fuse, littlefuse, littel fuse, lilttelfuse
Mersen: mersen, ferraz, shawmut, ferraz shawmut, gould shawmut
Leviton: leviton, levitan, livitron, leviten
Hubbell: hubbell, hubbel, hubble
Pass & Seymour: pass and seymour, pass seymour, p and s, p s, legrand
Lutron: lutron
Arlington: arlington
RACO: raco
Steel City: steel city, thomas and betts, thomas betts, t and b
Carlon: carlon
Cantex: cantex
Allied Tube: allied tube, allied
Crouse-Hinds: crouse hinds, crouse
Southwire: southwire, south wire
Encore: encore
Cerro: cerrowire, cerro
AFC Cable: afc cable, afc
Ideal: ideal
3M: 3m, scotch
Klein: klein, kleins, klein tools
Milwaukee: milwaukee, milwakee, milwauke
DeWalt: dewalt, de walt
Greenlee: greenlee
Packard: packard
MARS: mars
Supco: supco
Genteq: genteq
Titan: titan
AmRad: amrad, turbo 200
Fasco: fasco
US Motors: us motors, us motor, nidec
Century: century, a o smith, ao smith
Honeywell: honeywell, resideo, honywell, honeywel
White-Rodgers: white rodgers, white rogers, whiterodgers
ecobee: ecobee, eco bee
Google Nest: nest, google nest
Robertshaw: robertshaw
Trane: trane
Carrier: carrier, bryant
Lennox: lennox
Goodman: goodman, amana
Rheem: rheem, ruud
York: york
ICM: icm
Danfoss: danfoss
Sporlan: sporlan
Emerson: emerson, copeland
Mueller: mueller, streamline
NIBCO: nibco
Watts: watts
Apollo: apollo, conbraco
SKF: skf
Timken: timken, fafnir
FAG: fag, schaeffler
NTN: ntn
NSK: nsk
Dodge: dodge
Browning: browning
Gates: gates
Continental: continental, goodyear
Loctite: loctite
RectorSeal: rectorseal, rector seal
Nu-Calgon: nu calgon, nucalgon
DiversiTech: diversitech
Hilti: hilti
Red Head: red head, redhead
Simpson: simpson
Unistrut: unistrut
B-Line: b line, bline
Superstrut: superstrut
Burndy: burndy
Panduit: panduit
Allen-Bradley: allen bradley, allen bradly, rockwell, a b
IDEC: idec
Baldor: baldor
Leeson: leeson
Marathon: marathon
Lithonia: lithonia, acuity
Philips: philips, signify
Sylvania: sylvania, ledvance, osram
RAB: rab
Cooper: cooper
Keystone: keystone
TCP: tcp
Intermatic: intermatic
Tork: tork
Little Giant: little giant
Diablo: diablo
Lenox: lenox
Fluke: fluke
Flanders: flanders
Reznor: reznor
Wago: wago
Appleton: appleton
Caddy: caddy, erico
Duracell: duracell
Energizer: energizer
Rayovac: rayovac
`;

/** Words that say nothing about the item. They never count against a match. */
export const FILLER_WORDS = `
a an the of for with w and or in on at to by from as is are be it its it's that that's this these those them they em
replace replacing swap my our your his their some any all each every per one ones same such so just also plus then not
please pls plz need needs needed want wants get got give send ship quote quotes quoting price prices pricing order ordering looking look like add
whichever whoever either type style kind brand make model new regular standard std normal plain basic good cheap decent usual typical whatever
part parts item items number no num material product mfr mfg cat catalog class grade series
x thx thanks ok okay yes yeah hey hi hello um uh oh well maybe probably think know
de del la el los las un una unos unas para por con y o necesito quiero ocupo favor porfa gracias que
total qty quantity amount count approx about around roughly
rated rating size sized long length lg wide width high height tall thick diameter dia od id up off
equal equivalent similar eq equiv approved match matching existing assorted misc
`;

/**
 * Trade words that describe an item and never name it. Any other trade word is
 * the thing itself, so an item that is not one cannot be what they want.
 */
export const DESCRIBING_WORDS = `
duplex toggle decora tamper weatherresistant weatherproof raintight spec hospital blank square octagon handy deep extension
oldwork newwork nailon onehole twohole setscrew compression insulated flex liquidtight ground timedelay fastacting lowpeak
onetime definitepurpose icecube auxiliary pullout fused nonfused heavyduty generalduty nema3r nema1 nema4x ac mainbreaker
mainlug emergency run start condenserfan blower programmable nonprogrammable wifi heatpump soft hard sweat pleated sealed
shielded cogged threaded fullport blackiron galvanized selfdrilling hexhead fender wedge male female snapin stainless dpdt
crankcase arcfault gfci dualfunction tandem flood combo gasket bare plugonneutral inuse solder flare primary secondary
`;

/**
 * Counted every day and sold by nobody: "2 of the guys", "within 14 days", "8 to
 * 12 points". In the plural, because a floor box is goods and three floors are not.
 */
export const NOT_FOR_SALE = `
guy guys men people persons workers helpers techs drivers crews customers day days week weeks month months year years hour hours hrs
minute minutes mins second seconds weekends drops releases deliveries trips stops visits calls shifts phases pages copies cards tickets
emails photos pictures drawings sheets questions items things times samples examples quotes orders bids points percent dollar dollars
bucks mile miles doors docks gates floors buildings sites jobs houses apartments rooms stores locations dia dias semana semanas mes meses
hora horas minuto minutos personas viajes paginas vez veces pisos
`;

/** What a number behind them names, instead of counting: "Van 3", "phase 2", "gate 4". */
export const NUMBERED = `
van truck unit plant warehouse whse wing tower hall terminal pier dist district branch phase page rev revision gate dock door suite ste apt apartment room rm building bldg floor lot site step section line cooler
freezer rooftop rtu ahu release store shop route zone area bay level bid job ticket invoice po account acct highway hwy mile station number code lockbox combo pin lic license licence permit dot
`;

/**
 * What a buyer who wants it would say. An item with one of these that nobody
 * mentioned is probably not the one they mean.
 */
export const SPECIAL_WORDS = `
arcfault gfci dualfunction tandem usb hospital decora dryer range industrial weatherresistant occupancy extension oldwork
nailon weatherproof compression raintight liquidtight locking iec icecube overload start rescue ecm wifi heatpump cogged
sweat fullport solenoid strut glass blade emergency flex deep fender gas winged reclaimed selectable media rigid iron combo
`;

/** More that has to be there when they ask for it, and is no surprise when they do not. */
export const WANTED_WORDS = `
tamper photocell dimmable fused nonfused flare
`;

/**
 * Everyday words that say which kind when they stand right in front of the
 * goods: "press tee", "repair coupling", "left hand motor". An item that says
 * nothing of the sort is asked about.
 */
export const KIND_WORDS = `
used small big long short tall wide narrow thick thin high low left right hand fast slow cold triple open closed spring press repair
residential transfer
`;

/** The same, but only in front of the name itself: "door 36 inch" is no kind of anything. */
export const PLACE_WORDS = `
street stop weather drop tie trash track mail phone data foot head door window floor roof yard bed
`;

/**
 * Of the words in one row goods can only be one, so what ours is answers for
 * the one they wrote: "They wrote flare, this is sweat". Behind each stands how
 * people say it.
 */
export const EITHER_OR = `
sweat: sweat, flare: flare, threaded: threaded
setscrew: set screw, compression: compression
fused: fused, nonfused: non-fused
male: male, female: female
onehole: one hole, twohole: two hole
timedelay: time delay, fastacting: fast acting
mainbreaker: main breaker, mainlug: main lug
nema1: indoor, nema3r: outdoor, nema4x: NEMA 4X
programmable: programmable, nonprogrammable: non-programmable
oldwork: old work, newwork: new work
run: a run capacitor, start: a start capacitor
hard: hard, soft: soft
`;

/** An attribute that names the thing by itself: "3/4 EMT" is conduit unless they say otherwise. */
export const NAMED_BY = `
conduit: @material=EMT @material=PVC @material=RMC flex liquidtight
breaker: @family=QO @family=HOM @family=BR @family=CH @family=QP @family=Q-LINE
fuse: @family=RK5 @family=RK1 @family=J @family=CC @family=MIDGET @family=K5
capacitor: @mfd
refrigerant: @refrigerant
filter: @merv pleated
bearing: sealed shielded
romex: @cable
thhn: @awg
`;
