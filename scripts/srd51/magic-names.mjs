// Nomes dos itens mágicos do SRD 5.1 (B-100, fase 4): chave | português | espanhol. O inglês é o título do documento.
// Magia, monstro e arma citados no nome são os mesmos do resto do app. Nomes das versões: magic-source.mjs.
const TABLE = `
adamantine-armor|Armadura de Adamante|Armadura de adamantina
ammunition-plus|Munição +1, +2 ou +3|Munición +1, +2 o +3
amulet-of-health|Amuleto da Saúde|Amuleto de la salud
amulet-of-proof-against-detection-and-location|Amuleto contra Detecção e Localização|Amuleto contra detección y localización
amulet-of-the-planes|Amuleto dos Planos|Amuleto de los planos
animated-shield|Escudo Animado|Escudo animado
apparatus-of-the-crab|Aparato do Caranguejo|Aparato del cangrejo
armor-plus|Armadura +1, +2 ou +3|Armadura +1, +2 o +3
armor-of-invulnerability|Armadura da Invulnerabilidade|Armadura de invulnerabilidad
armor-of-resistance|Armadura de Resistência|Armadura de resistencia
armor-of-vulnerability|Armadura da Vulnerabilidade|Armadura de vulnerabilidad
arrow-catching-shield|Escudo Apanhador de Flechas|Escudo atrapaflechas
arrow-of-slaying|Flecha Assassina|Flecha asesina
bag-of-beans|Bolsa de Feijões|Bolsa de habichuelas
bag-of-devouring|Bolsa Devoradora|Bolsa devoradora
bag-of-holding|Bolsa de Armazenamento|Bolsa de contención
bag-of-tricks|Bolsa de Truques|Bolsa de trucos
bead-of-force|Conta de Energia|Cuenta de fuerza
belt-of-dwarvenkind|Cinturão dos Anões|Cinturón de los enanos
belt-of-giant-strength|Cinturão de Força do Gigante|Cinturón de fuerza de gigante
berserker-axe|Machado do Berserker|Hacha del berserker
boots-of-elvenkind|Botas Élficas|Botas élficas
boots-of-levitation|Botas de Levitação|Botas de levitación
boots-of-speed|Botas da Velocidade|Botas de velocidad
boots-of-striding-and-springing|Botas de Caminhar e Saltar|Botas de zancadas y brincos
boots-of-the-winterlands|Botas das Terras Invernais|Botas de las tierras invernales
bowl-of-commanding-water-elementals|Tigela de Comandar Elementais da Água|Cuenco de control de elementales de agua
bracers-of-archery|Braçadeiras de Arquearia|Brazales de arquería
bracers-of-defense|Braçadeiras de Defesa|Brazales de defensa
brazier-of-commanding-fire-elementals|Braseiro de Comandar Elementais do Fogo|Brasero de control de elementales de fuego
brooch-of-shielding|Broche do Escudo|Broche escudo
broom-of-flying|Vassoura Voadora|Escoba voladora
candle-of-invocation|Vela de Invocação|Vela de invocación
cape-of-the-mountebank|Capa do Charlatão|Capa del charlatán
carpet-of-flying|Tapete Voador|Alfombra voladora
censer-of-controlling-air-elementals|Incensário de Controlar Elementais do Ar|Incensario de control de elementales de aire
chime-of-opening|Sino de Abertura|Carillón de apertura
circlet-of-blasting|Diadema de Rajada|Diadema de estallido
cloak-of-arachnida|Manto do Aracnídeo|Capa arácnida
cloak-of-displacement|Manto do Deslocamento|Capa de desplazamiento
cloak-of-elvenkind|Manto Élfico|Capa élfica
cloak-of-protection|Manto de Proteção|Capa de protección
cloak-of-the-bat|Manto do Morcego|Capa del murciélago
cloak-of-the-manta-ray|Manto da Arraia|Capa de la mantarraya
crystal-ball|Bola de Cristal|Bola de cristal
cube-of-force|Cubo de Energia|Cubo de fuerza
cubic-gate|Portal Cúbico|Portal cúbico
dagger-of-venom|Adaga Venenosa|Daga ponzoñosa
dancing-sword|Espada Dançante|Espada danzante
decanter-of-endless-water|Garrafa da Água Infinita|Decantador de agua interminable
deck-of-illusions|Baralho de Ilusões|Baraja de ilusiones
deck-of-many-things|Baralho das Muitas Coisas|Baraja de las muchas cosas
defender|Defensora|Defensora
demon-armor|Armadura Demoníaca|Armadura demoníaca
dimensional-shackles|Algemas Dimensionais|Grilletes dimensionales
dragon-scale-mail|Cota de Escamas de Dragão|Cota de escamas de dragón
dragon-slayer|Matadora de Dragões|Matadragones
dust-of-disappearance|Pó do Desaparecimento|Polvo de desaparición
dust-of-dryness|Pó da Secura|Polvo de sequedad
dust-of-sneezing-and-choking|Pó de Espirrar e Sufocar|Polvo de estornudos y asfixia
dwarven-plate|Armadura de Placas dos Anões|Armadura de placas enana
dwarven-thrower|Martelo de Arremesso dos Anões|Martillo arrojadizo enano
efficient-quiver|Aljava Eficiente|Carcaj eficiente
efreeti-bottle|Garrafa do Efreeti|Botella del efreeti
elemental-gem|Gema Elemental|Gema elemental
elven-chain|Cota de Malha Élfica|Cota de malla élfica
eversmoking-bottle|Garrafa Sempre Fumegante|Botella siempre humeante
eyes-of-charming|Olhos do Encanto|Ojos de hechizar
eyes-of-minute-seeing|Olhos da Visão Minuciosa|Ojos de visión minuciosa
eyes-of-the-eagle|Olhos da Águia|Ojos del águila
feather-token|Pena Mágica|Ficha de pluma
figurine-of-wondrous-power|Estatueta de Poder Maravilhoso|Figurilla de poder maravilloso
flame-tongue|Língua de Fogo|Lengua de fuego
folding-boat|Barco Dobrável|Barca plegable
frost-brand|Marca Gélida|Marca de escarcha
gauntlets-of-ogre-power|Manoplas da Força do Ogro|Guanteletes de fuerza de ogro
gem-of-brightness|Gema do Brilho|Gema de luminosidad
gem-of-seeing|Gema da Visão|Gema de la visión
giant-slayer|Matadora de Gigantes|Matagigantes
glamoured-studded-leather|Couro Batido Encantado|Cuero tachonado encantado
gloves-of-missile-snaring|Luvas de Apanhar Projéteis|Guantes atrapaproyectiles
gloves-of-swimming-and-climbing|Luvas de Nadar e Escalar|Guantes de nadar y trepar
goggles-of-night|Óculos da Noite|Gafas de la noche
hammer-of-thunderbolts|Martelo dos Trovões|Martillo de los rayos
handy-haversack|Mochila Prática|Morral práctico
hat-of-disguise|Chapéu do Disfarce|Sombrero de disfraz
headband-of-intellect|Tiara do Intelecto|Diadema del intelecto
helm-of-brilliance|Elmo do Resplendor|Yelmo de la brillantez
helm-of-comprehending-languages|Elmo de Compreender Idiomas|Yelmo de entender idiomas
helm-of-telepathy|Elmo da Telepatia|Yelmo de telepatía
helm-of-teleportation|Elmo do Teletransporte|Yelmo de teletransporte
holy-avenger|Vingadora Sagrada|Vengadora sagrada
horn-of-blasting|Trompa da Explosão|Cuerno del estallido
horn-of-valhalla|Trompa de Valhalla|Cuerno del Valhalla
horseshoes-of-a-zephyr|Ferraduras do Zéfiro|Herraduras del céfiro
horseshoes-of-speed|Ferraduras da Velocidade|Herraduras de velocidad
immovable-rod|Bastão Imóvel|Vara inamovible
instant-fortress|Fortaleza Instantânea|Fortaleza instantánea
ioun-stone|Pedra Ioun|Piedra ioun
iron-bands-of-binding|Faixas de Ferro da Prisão|Bandas de hierro de atadura
iron-flask|Frasco de Ferro|Frasco de hierro
javelin-of-lightning|Azagaia do Relâmpago|Jabalina del relámpago
lantern-of-revealing|Lanterna da Revelação|Linterna de revelación
luck-blade|Lâmina da Sorte|Hoja de la suerte
mace-of-disruption|Maça da Ruptura|Maza de disrupción
mace-of-smiting|Maça da Destruição|Maza del castigo
mace-of-terror|Maça do Terror|Maza del terror
mantle-of-spell-resistance|Manto da Resistência à Magia|Manto de resistencia a conjuros
manual-of-bodily-health|Manual da Saúde Corporal|Manual de salud corporal
manual-of-gainful-exercise|Manual do Exercício Proveitoso|Manual de ejercicio provechoso
manual-of-golems|Manual dos Golens|Manual de los gólems
manual-of-quickness-of-action|Manual da Rapidez de Ação|Manual de rapidez de acción
marvelous-pigments|Pigmentos Maravilhosos|Pigmentos maravillosos
medallion-of-thoughts|Medalhão dos Pensamentos|Medallón de los pensamientos
mirror-of-life-trapping|Espelho de Aprisionar Vidas|Espejo atrapavidas
mithral-armor|Armadura de Mitral|Armadura de mithral
necklace-of-adaptation|Colar da Adaptação|Collar de adaptación
necklace-of-fireballs|Colar de Bolas de Fogo|Collar de bolas de fuego
necklace-of-prayer-beads|Colar de Contas de Oração|Collar de cuentas de oración
nine-lives-stealer|Ladra de Nove Vidas|Ladrona de nueve vidas
oathbow|Arco do Juramento|Arco del juramento
oil-of-etherealness|Óleo da Forma Etérea|Aceite de excursión etérea
oil-of-sharpness|Óleo do Fio Cortante|Aceite de afilado
oil-of-slipperiness|Óleo Escorregadio|Aceite escurridizo
pearl-of-power|Pérola do Poder|Perla de poder
periapt-of-health|Periapto da Saúde|Periapto de salud
periapt-of-proof-against-poison|Periapto contra Veneno|Periapto contra veneno
periapt-of-wound-closure|Periapto de Fechar Feridas|Periapto de cierre de heridas
philter-of-love|Filtro do Amor|Filtro de amor
pipes-of-haunting|Flauta Assombrosa|Flauta espectral
pipes-of-the-sewers|Flauta dos Esgotos|Flauta de las cloacas
plate-armor-of-etherealness|Armadura de Placas da Forma Etérea|Armadura de placas de excursión etérea
portable-hole|Buraco Portátil|Agujero portátil
potion-of-animal-friendship|Poção de Amizade Animal|Poción de amistad animal
potion-of-clairvoyance|Poção de Clarividência|Poción de clarividencia
potion-of-climbing|Poção de Escalada|Poción de trepar
potion-of-diminution|Poção de Diminuição|Poción de disminución
potion-of-flying|Poção de Voo|Poción de vuelo
potion-of-gaseous-form|Poção de Forma Gasosa|Poción de forma gaseosa
potion-of-giant-strength|Poção de Força do Gigante|Poción de fuerza de gigante
potion-of-growth|Poção de Crescimento|Poción de crecimiento
potion-of-healing|Poção de Cura|Poción de curación
potion-of-heroism|Poção de Heroísmo|Poción de heroísmo
potion-of-invisibility|Poção de Invisibilidade|Poción de invisibilidad
potion-of-mind-reading|Poção de Leitura Mental|Poción de lectura mental
potion-of-poison|Poção de Veneno|Poción de veneno
potion-of-resistance|Poção de Resistência|Poción de resistencia
potion-of-speed|Poção de Velocidade|Poción de velocidad
potion-of-water-breathing|Poção de Respirar na Água|Poción de respirar bajo el agua
restorative-ointment|Unguento Restaurador|Ungüento reconstituyente
ring-of-animal-influence|Anel de Influência Animal|Anillo de influencia animal
ring-of-djinni-summoning|Anel de Invocar Djinni|Anillo de invocación de djinni
ring-of-elemental-command|Anel de Comando Elemental|Anillo de control elemental
ring-of-evasion|Anel da Evasão|Anillo de evasión
ring-of-feather-falling|Anel da Queda Suave|Anillo de caída de pluma
ring-of-free-action|Anel da Ação Livre|Anillo de acción libre
ring-of-invisibility|Anel da Invisibilidade|Anillo de invisibilidad
ring-of-jumping|Anel do Salto|Anillo de salto
ring-of-mind-shielding|Anel do Escudo Mental|Anillo de escudo mental
ring-of-protection|Anel de Proteção|Anillo de protección
ring-of-regeneration|Anel da Regeneração|Anillo de regeneración
ring-of-resistance|Anel de Resistência|Anillo de resistencia
ring-of-shooting-stars|Anel das Estrelas Cadentes|Anillo de estrellas fugaces
ring-of-spell-storing|Anel de Armazenar Magias|Anillo de almacenamiento de conjuros
ring-of-spell-turning|Anel de Refletir Magias|Anillo de retorno de conjuros
ring-of-swimming|Anel da Natação|Anillo de natación
ring-of-telekinesis|Anel da Telecinese|Anillo de telequinesis
ring-of-the-ram|Anel do Carneiro|Anillo del carnero
ring-of-three-wishes|Anel dos Três Desejos|Anillo de tres deseos
ring-of-warmth|Anel do Calor|Anillo de calidez
ring-of-water-walking|Anel de Andar sobre a Água|Anillo de caminar sobre el agua
ring-of-x-ray-vision|Anel da Visão de Raio X|Anillo de visión de rayos X
robe-of-eyes|Robe dos Olhos|Túnica de ojos
robe-of-scintillating-colors|Robe das Cores Cintilantes|Túnica de colores centelleantes
robe-of-stars|Robe das Estrelas|Túnica de estrellas
robe-of-the-archmagi|Robe do Arquimago|Túnica del archimago
robe-of-useful-items|Robe dos Itens Úteis|Túnica de objetos útiles
rod-of-absorption|Bastão da Absorção|Vara de absorción
rod-of-alertness|Bastão da Prontidão|Vara de alerta
rod-of-lordly-might|Bastão do Poder Senhorial|Vara de poderío señorial
rod-of-rulership|Bastão do Domínio|Vara de gobierno
rod-of-security|Bastão da Segurança|Vara de seguridad
rope-of-climbing|Corda de Escalada|Cuerda de trepar
rope-of-entanglement|Corda do Enredamento|Cuerda de enredar
scarab-of-protection|Escaravelho de Proteção|Escarabajo de protección
scimitar-of-speed|Cimitarra da Velocidade|Cimitarra de velocidad
shield-plus|Escudo +1, +2 ou +3|Escudo +1, +2 o +3
shield-of-missile-attraction|Escudo de Atrair Projéteis|Escudo de atracción de proyectiles
slippers-of-spider-climbing|Sapatilhas de Patas de Aranha|Zapatillas de trepar cual arácnido
sovereign-glue|Cola Soberana|Pegamento soberano
spell-scroll|Pergaminho de Magia|Pergamino de conjuro
spellguard-shield|Escudo da Guarda Mágica|Escudo guardaconjuros
sphere-of-annihilation|Esfera da Aniquilação|Esfera de aniquilación
staff-of-charming|Cajado do Encanto|Bastón de hechizar
staff-of-fire|Cajado do Fogo|Bastón de fuego
staff-of-frost|Cajado do Gelo|Bastón de escarcha
staff-of-healing|Cajado da Cura|Bastón de curación
staff-of-power|Cajado do Poder|Bastón de poder
staff-of-striking|Cajado do Golpe|Bastón de golpear
staff-of-swarming-insects|Cajado do Enxame de Insetos|Bastón de enjambre de insectos
staff-of-the-magi|Cajado dos Magos|Bastón de los magos
staff-of-the-python|Cajado da Píton|Bastón de la pitón
staff-of-the-woodlands|Cajado da Floresta|Bastón de los bosques
staff-of-thunder-and-lightning|Cajado do Trovão e do Relâmpago|Bastón del trueno y el relámpago
staff-of-withering|Cajado do Definhamento|Bastón de marchitamiento
stone-of-controlling-earth-elementals|Pedra de Controlar Elementais da Terra|Piedra de control de elementales de tierra
stone-of-good-luck|Pedra da Boa Sorte|Piedra de la buena suerte
sun-blade|Lâmina Solar|Hoja solar
sword-of-life-stealing|Espada Ladra de Vida|Espada ladrona de vida
sword-of-sharpness|Espada Afiada|Espada afilada
sword-of-wounding|Espada das Feridas|Espada hiriente
talisman-of-pure-good|Talismã do Bem Puro|Talismán del bien puro
talisman-of-the-sphere|Talismã da Esfera|Talismán de la esfera
talisman-of-ultimate-evil|Talismã do Mal Supremo|Talismán del mal supremo
tome-of-clear-thought|Tomo do Pensamento Claro|Tomo de pensamiento claro
tome-of-leadership-and-influence|Tomo da Liderança e da Influência|Tomo de liderazgo e influencia
tome-of-understanding|Tomo da Compreensão|Tomo de entendimiento
trident-of-fish-command|Tridente de Comandar Peixes|Tridente de control de peces
universal-solvent|Solvente Universal|Disolvente universal
vicious-weapon|Arma Cruel|Arma cruel
vorpal-sword|Espada Vorpal|Espada vorpal
wand-of-binding|Varinha da Imobilização|Varita de atadura
wand-of-enemy-detection|Varinha de Detectar Inimigos|Varita de detección de enemigos
wand-of-fear|Varinha do Medo|Varita de miedo
wand-of-fireballs|Varinha de Bolas de Fogo|Varita de bolas de fuego
wand-of-lightning-bolts|Varinha de Relâmpagos|Varita de relámpagos
wand-of-magic-detection|Varinha de Detectar Magia|Varita de detectar magia
wand-of-magic-missiles|Varinha de Mísseis Mágicos|Varita de proyectiles mágicos
wand-of-paralysis|Varinha da Paralisia|Varita de parálisis
wand-of-polymorph|Varinha da Metamorfose|Varita de polimorfar
wand-of-secrets|Varinha dos Segredos|Varita de secretos
wand-of-the-war-mage|Varinha do Mago de Guerra +1, +2 ou +3|Varita del mago de guerra +1, +2 o +3
wand-of-web|Varinha da Teia|Varita de telaraña
wand-of-wonder|Varinha Maravilhosa|Varita maravillosa
weapon-plus|Arma +1, +2 ou +3|Arma +1, +2 o +3
well-of-many-worlds|Poço dos Muitos Mundos|Pozo de los muchos mundos
wind-fan|Leque do Vento|Abanico de viento
winged-boots|Botas Aladas|Botas aladas
wings-of-flying|Asas de Voo|Alas voladoras
orb-of-dragonkind|Orbe dos Dragões|Orbe de los dragones
`;

/** { chave: [português, espanhol] } */
export const MAGIC_NAMES = Object.fromEntries(
  TABLE.trim()
    .split("\n")
    .map((line) => line.split("|"))
    .map(([key, pt, es]) => [key, [pt, es]]),
);
