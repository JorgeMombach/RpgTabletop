// Nomes dos itens comuns do SRD 5.1 (B-100): chave da Open5e | português | espanhol | inglês (só quando o da fonte não
// serve: nome invertido, "Clothes, Fine", ou item que ela não tem). Armas com o mesmo nome que têm nos monstros
// (translations.mjs).
const TABLE = `
abacus|Ábaco|Ábaco
acid-vial|Ácido (frasco)|Ácido (vial)
alchemists-fire-flask|Fogo de Alquimista (frasco)|Fuego de alquimista (frasco)|Alchemist's Fire (flask)
alchemists-supplies|Suprimentos de Alquimista|Suministros de alquimista
amulet|Amuleto|Amuleto
animal-feed-1-day|Ração Animal (1 dia)|Pienso (1 día)|Animal Feed (1 day)
antitoxin-vial|Antitoxina (frasco)|Antitoxina (vial)|Antitoxin (vial)
arrow-bow|Flecha|Flecha|Arrow
assassins-blood|Sangue de Assassino|Sangre de asesino
backpack|Mochila|Mochila
bagpipes|Gaita de Foles|Gaita
ball-bearings-bag-of-1000|Esferas de Metal (saco com 1.000)|Bolas de rodamiento (bolsa de 1000)|Ball Bearings (bag of 1,000)
barrel|Barril|Barril
basket|Cesto|Cesta
battleaxe|Machado de Batalha|Hacha de batalla
bedroll|Saco de Dormir|Saco de dormir
bell|Sino|Campana
bit-and-bridle|Freio e Rédeas|Bocado y brida|Bit and Bridle
blanket|Cobertor|Manta
block-and-tackle|Roldanas e Cordas|Polipasto
blowgun|Zarabatana|Cerbatana
blowgun-needles|Agulha de Zarabatana|Aguja de cerbatana|Blowgun Needle
book|Livro|Libro
bottle-glass|Garrafa de Vidro|Botella de cristal|Glass Bottle
breastplate|Peitoral|Coraza
brewers-supplies|Suprimentos de Cervejeiro|Suministros de cervecero
bucket|Balde|Cubo
burglars-pack|Pacote de Ladrão|Equipo de ladrón|Burglar's Pack
burnt-othur-fumes|Fumaça de Othur Queimado|Humo de othur quemado
calligraphers-supplies|Suprimentos de Calígrafo|Suministros de calígrafo
caltrops-bag-of-20|Estrepes (saco com 20)|Abrojos (bolsa de 20)
candle|Vela|Vela
canvas|Lona|Lona
carpenters-tools|Ferramentas de Carpinteiro|Herramientas de carpintero
carriage|Carruagem|Carruaje
cart|Carroça de Duas Rodas|Carro
cartographers-tools|Ferramentas de Cartógrafo|Herramientas de cartógrafo
case-crossbow-bolt|Estojo de Virotes|Estuche para virotes|Crossbow Bolt Case
case-map-or-scroll|Estojo de Mapas ou Pergaminhos|Estuche para mapas o pergaminos|Map or Scroll Case
chain-10-feet|Corrente (10 ft)|Cadena (10 ft)
chain-mail|Cota de Malha|Cota de malla
chain-shirt|Camisão de Malha|Camisa de malla
chalk-1-piece|Giz (1 pedaço)|Tiza (1 trozo)
chariot|Biga|Cuadriga
chest|Baú|Cofre
chicken|Galinha|Gallina
cinnamon|Canela|Canela
climbers-kit|Kit de Escalada|Equipo de escalada
clothes-common|Roupas Comuns|Ropas comunes|Common Clothes
clothes-costume|Fantasia|Disfraz|Costume
clothes-fine|Roupas Finas|Ropas elegantes|Fine Clothes
clothes-travelers|Roupas de Viajante|Ropas de viajero|Traveler's Clothes
cloves|Cravo-da-Índia|Clavo de olor
club|Clava|Garrote
cobblers-tools|Ferramentas de Sapateiro|Herramientas de zapatero
component-pouch|Bolsa de Componentes|Bolsa de componentes
cooks-utensils|Utensílios de Cozinheiro|Utensilios de cocinero
copper|Cobre|Cobre
cotton-cloth|Tecido de Algodão|Tela de algodón
cow|Vaca|Vaca
crawler-mucus|Muco de Rastejador|Mucosidad de reptador
crossbow-bolt|Virote|Virote
crossbow-hand|Besta de Mão|Ballesta de mano|Hand Crossbow
crossbow-heavy|Besta Pesada|Ballesta pesada|Heavy Crossbow
crossbow-light|Besta Leve|Ballesta ligera|Light Crossbow
crowbar|Pé de Cabra|Palanca
crystal|Cristal|Cristal
dagger|Adaga|Daga
dart|Dardo|Dardo
dice-set|Conjunto de Dados|Juego de dados
diplomats-pack|Pacote de Diplomata|Equipo de diplomático|Diplomat's Pack
disguise-kit|Kit de Disfarce|Útiles para disfrazarse
drow-poison|Veneno Drow|Veneno drow
drum|Tambor|Tambor
dulcimer|Dulcimer|Dulcémele
dungeoneers-pack|Pacote de Explorador de Masmorras|Equipo de mazmorras|Dungeoneer's Pack
emblem|Emblema|Emblema
entertainers-pack|Pacote de Artista|Equipo de artista|Entertainer's Pack
essence-of-ether|Essência de Éter|Esencia de éter
explorers-pack|Pacote de Aventureiro|Equipo de explorador|Explorer's Pack
fishing-tackle|Equipamento de Pesca|Aparejos de pesca
flail|Mangual|Mangual
flask-or-tankard|Cantil ou Caneca|Frasco o jarra
flour|Farinha|Harina
flute|Flauta|Flauta
forgery-kit|Kit de Falsificação|Útiles para falsificar
galley|Galé|Galera
ginger|Gengibre|Jengibre
glaive|Glaive|Guja
glassblowers-tools|Ferramentas de Vidreiro|Herramientas de soplador de vidrio
goat|Cabra|Cabra
gold|Ouro|Oro
grappling-hook|Gancho de Escalada|Garfio de escalada
greataxe|Machado Grande|Gran hacha
greatclub|Clava Grande|Gran clava
greatsword|Espada Grande|Mandoble
halberd|Alabarda|Alabarda
half-plate|Meia Armadura|Media armadura
hammer|Martelo|Martillo
hammer-sledge|Marreta|Almádena|Sledgehammer
handaxe|Machadinha|Hacha de mano
healers-kit|Kit de Curandeiro|Útiles de sanador
herbalism-kit|Kit de Herbalismo|Útiles de herborista
hide-armor|Armadura de Peles|Armadura de pieles
holy-water-flask|Água Benta (frasco)|Agua bendita (frasco)
horn|Trompa|Cuerno
hourglass|Ampulheta|Reloj de arena
hunting-trap|Armadilha de Caça|Trampa de caza
ink-1-ounce-bottle|Tinta (frasco de 1 onça)|Tinta (botella de 1 onza)
ink-pen|Pena de Escrever|Pluma de escribir
iron|Ferro|Hierro
javelin|Azagaia|Jabalina
jewelers-tools|Ferramentas de Joalheiro|Herramientas de joyero
jug-or-pitcher|Jarra ou Jarro|Jarro o cántaro
keelboat|Barco de Quilha|Barcaza
ladder-10-foot|Escada de Mão (10 ft)|Escalera de mano (10 ft)
lamp|Lamparina|Lámpara
lamp-oil-flask|Óleo de Lamparina (frasco)|Aceite de lámpara (frasco)
lance|Lança de Montaria|Lanza de caballería
lantern-bullseye|Lanterna Direcional|Linterna de ojo de buey|Bullseye Lantern
lantern-hooded|Lanterna Coberta|Linterna sorda|Hooded Lantern
leather-armor|Armadura de Couro|Armadura de cuero
leatherworkers-tools|Ferramentas de Coureiro|Herramientas de peletero
light-hammer|Martelo Leve|Martillo ligero
linen|Linho|Lino
lock|Cadeado|Candado
longbow|Arco Longo|Arco largo
longship|Dracar|Drakkar
longsword|Espada Longa|Espada larga
lute|Alaúde|Laúd
lyre|Lira|Lira
mace|Maça|Maza
magnifying-glass|Lupa|Lupa
malice|Malícia|Malicia
manacles|Algemas|Grilletes
masons-tools|Ferramentas de Pedreiro|Herramientas de albañil
maul|Malho|Mazo
mess-kit|Kit de Refeição|Utensilios de comida
midnight-tears|Lágrimas da Meia-Noite|Lágrimas de medianoche
mirror-steel|Espelho de Aço|Espejo de acero|Steel Mirror
morningstar|Maça-Estrela|Lucero del alba
navigators-tools|Ferramentas de Navegador|Herramientas de navegante
net|Rede|Red
oil-of-taggit|Óleo de Taggit|Aceite de taggit
orb|Orbe|Orbe
ox|Boi|Buey
padded-armor|Armadura Acolchoada|Armadura acolchada
painters-supplies|Suprimentos de Pintor|Suministros de pintor
pale-tincture|Tintura Pálida|Tintura pálida
pan-flute|Flauta de Pã|Flauta de pan
paper-one-sheet|Papel (uma folha)|Papel (una hoja)
parchment-one-sheet|Pergaminho (uma folha)|Pergamino (una hoja)
pepper|Pimenta-do-Reino|Pimienta
perfume-vial|Perfume (frasco)|Perfume (vial)
pick-miners|Picareta de Minerador|Pico de minero|Miner's Pick
pig|Porco|Cerdo
pike|Pique|Pica
piton|Píton de Escalada|Pitón de escalada
plate-armor|Armadura de Placas|Armadura de placas
platinum|Platina|Platino
playing-card-set|Baralho|Baraja
poison-basic|Veneno Básico (frasco)|Veneno básico (vial)|Basic Poison (vial)
poisoners-kit|Kit de Envenenador|Útiles de envenenador
pole-10-foot|Vara (10 ft)|Pértiga (10 ft)
pot-iron|Panela de Ferro|Olla de hierro|Iron Pot
potters-tools|Ferramentas de Oleiro|Herramientas de alfarero
pouch|Algibeira|Bolsa
priests-pack|Pacote de Sacerdote|Equipo de sacerdote|Priest's Pack
purple-worm-poison|Veneno de Verme Púrpura|Veneno de gusano púrpura
quarterstaff|Bordão|Bastón
quiver|Aljava|Carcaj
ram-portable|Aríete Portátil|Ariete portátil|Portable Ram
rapier|Rapieira|Estoque
rations-1-day|Rações de Viagem (1 dia)|Raciones (1 día)
reliquary|Relicário|Relicario
ring-mail|Cota de Anéis|Cota de anillas
robes|Vestes|Túnica
rod|Bastão|Vara
rope-hempen-50-feet|Corda de Cânhamo (50 ft)|Cuerda de cáñamo (50 ft)|Hempen Rope (50 feet)
rope-silk-50-feet|Corda de Seda (50 ft)|Cuerda de seda (50 ft)|Silk Rope (50 feet)
rowboat|Bote a Remo|Bote de remos
sack|Saco|Saco
saddle-exotic|Sela Exótica|Silla de montar exótica|Exotic Saddle
saddle-military|Sela Militar|Silla de montar militar|Military Saddle
saddle-pack|Sela de Carga|Silla de carga|Pack Saddle
saddle-riding|Sela de Montaria|Silla de montar|Riding Saddle
saddlebags|Alforjes|Alforjas|Saddlebags
saffron|Açafrão|Azafrán
sailing-ship|Veleiro|Velero
salt|Sal|Sal
scale-mail|Cota de Escamas|Cota de escamas
scale-merchants|Balança de Mercador|Balanza de mercader|Merchant's Scale
scholars-pack|Pacote de Estudioso|Equipo de erudito|Scholar's Pack
scimitar|Cimitarra|Cimitarra
sealing-wax|Cera para Lacre|Lacre
serpent-venom|Peçonha de Serpente|Veneno de serpiente
shawm|Charamela|Chirimía
sheep|Ovelha|Oveja
shield|Escudo|Escudo
shortbow|Arco Curto|Arco corto
shortsword|Espada Curta|Espada corta
shovel|Pá|Pala
sickle|Foice Curta|Hoz
signal-whistle|Apito de Sinalização|Silbato
signet-ring|Anel de Sinete|Anillo de sello
silk|Seda|Seda
silver|Prata|Plata
sled|Trenó|Trineo
sling|Funda|Honda
sling-bullets|Balas de Funda (20)|Balas de honda (20)|Sling Bullets (20)
smiths-tools|Ferramentas de Ferreiro|Herramientas de herrero
soap|Sabão|Jabón
spear|Lança|Lanza
spellbook|Grimório|Libro de conjuros
spike-iron|Cravo de Ferro|Clavo de hierro|Iron Spike
splint-armor|Cota de Talas|Armadura de bandas
sprig-of-mistletoe|Ramo de Visco|Ramita de muérdago
spyglass|Luneta|Catalejo
staff|Cajado|Báculo
studded-leather-armor|Armadura de Couro Batido|Armadura de cuero tachonado
tent|Tenda|Tienda de campaña
thieves-tools|Ferramentas de Ladrão|Herramientas de ladrón
tinderbox|Isqueiro de Pederneira|Yesquero
tinkers-tools|Ferramentas de Funileiro|Herramientas de manitas
torch|Tocha|Antorcha
torpor|Torpor|Letargo
totem|Totem|Tótem
trident|Tridente|Tridente
truth-serum|Soro da Verdade|Suero de la verdad
vial|Frasco|Vial
viol|Viola de Arco|Viola
wagon|Carroça|Carreta
wand|Varinha|Varita
war-pick|Picareta de Guerra|Pico de guerra
warhammer|Martelo de Guerra|Martillo de guerra
warship|Navio de Guerra|Buque de guerra
waterskin|Odre|Odre
weavers-tools|Ferramentas de Tecelão|Herramientas de tejedor
wheat|Trigo|Trigo
whetstone|Pedra de Amolar|Piedra de afilar
whip|Chicote|Látigo
woodcarvers-tools|Ferramentas de Entalhador|Herramientas de tallista
wooden-staff|Cajado de Madeira|Bastón de madera
wyvern-poison|Veneno de Serpe|Veneno de guiverno
yew-wand|Varinha de Teixo|Varita de tejo
`;

/** { chave: [português, espanhol, inglês?] } */
export const ITEM_NAMES = Object.fromEntries(
  TABLE.trim()
    .split("\n")
    .map((line) => line.split("|"))
    .map(([key, ...names]) => [key, names]),
);
