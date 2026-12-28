// Nomes das magias do SRD 5.1: chave da Open5e | português | espanhol. Nome curto segue o que as mesas conhecem;
// o SRD tira os nomes próprios dos magos ("Mão Arcana", e não a do mago famoso).
const TABLE = `
acid-arrow|Flecha Ácida|Flecha ácida
acid-splash|Respingo Ácido|Salpicadura ácida
aid|Auxílio|Auxilio
alarm|Alarme|Alarma
alter-self|Alterar-se|Alterar el propio aspecto
animal-friendship|Amizade Animal|Amistad animal
animal-messenger|Mensageiro Animal|Mensajero animal
animal-shapes|Formas Animais|Formas animales
animate-dead|Animar Mortos|Animar a los muertos
animate-objects|Animar Objetos|Animar objetos
antilife-shell|Concha Antivida|Caparazón antivida
antimagic-field|Campo Antimagia|Campo antimagia
antipathysympathy|Antipatia/Simpatia|Antipatía/Simpatía
arcane-eye|Olho Arcano|Ojo arcano
arcane-hand|Mão Arcana|Mano arcana
arcane-lock|Tranca Arcana|Cerradura arcana
arcane-sword|Espada Arcana|Espada arcana
arcanists-magic-aura|Aura Mágica do Arcanista|Aura mágica del arcanista
astral-projection|Projeção Astral|Proyección astral
augury|Augúrio|Augurio
awaken|Despertar|Despertar
bane|Perdição|Perdición
banishment|Banimento|Destierro
barkskin|Pele de Árvore|Piel de corteza
beacon-of-hope|Sinal de Esperança|Faro de esperanza
bestow-curse|Rogar Maldição|Lanzar maldición
black-tentacles|Tentáculos Negros|Tentáculos negros
blade-barrier|Barreira de Lâminas|Barrera de cuchillas
bless|Bênção|Bendición
blight|Praga|Marchitar
blindnessdeafness|Cegueira/Surdez|Ceguera/Sordera
blink|Piscar|Intermitencia
blur|Nublar|Contorno borroso
branding-smite|Destruição Marcante|Castigo marcador
burning-hands|Mãos Flamejantes|Manos ardientes
call-lightning|Convocar Relâmpagos|Llamar al relámpago
calm-emotions|Acalmar Emoções|Calmar emociones
chain-lightning|Corrente de Relâmpagos|Cadena de relámpagos
charm-person|Enfeitiçar Pessoa|Hechizar persona
chill-touch|Toque Arrepiante|Toque helado
circle-of-death|Círculo da Morte|Círculo de muerte
clairvoyance|Clarividência|Clarividencia
clone|Clone|Clon
cloudkill|Névoa Mortal|Nube aniquiladora
color-spray|Leque Cromático|Rociada de color
command|Comando|Orden imperiosa
commune|Comunhão|Comunión
commune-with-nature|Comunhão com a Natureza|Comunión con la naturaleza
comprehend-languages|Compreender Idiomas|Entender idiomas
compulsion|Compulsão|Compulsión
cone-of-cold|Cone de Frio|Cono de frío
confusion|Confusão|Confusión
conjure-animals|Conjurar Animais|Conjurar animales
conjure-celestial|Conjurar Celestial|Conjurar celestial
conjure-elemental|Conjurar Elemental|Conjurar elemental
conjure-fey|Conjurar Fada|Conjurar feérico
conjure-minor-elementals|Conjurar Elementais Menores|Conjurar elementales menores
conjure-woodland-beings|Conjurar Seres da Floresta|Conjurar seres del bosque
contact-other-plane|Contatar Outro Plano|Contactar con otro plano
contagion|Contágio|Contagio
contingency|Contingência|Contingencia
continual-flame|Chama Contínua|Llama continua
control-water|Controlar Água|Controlar agua
control-weather|Controlar o Clima|Controlar el clima
counterspell|Contramágica|Contrahechizo
create-food-and-water|Criar Alimentos e Água|Crear comida y agua
create-or-destroy-water|Criar ou Destruir Água|Crear o destruir agua
create-undead|Criar Mortos-vivos|Crear muertos vivientes
creation|Criação|Creación
cure-wounds|Curar Ferimentos|Curar heridas
dancing-lights|Globos de Luz|Luces danzantes
darkness|Escuridão|Oscuridad
darkvision|Visão no Escuro|Visión en la oscuridad
daylight|Luz do Dia|Luz del día
death-ward|Proteção contra a Morte|Guarda contra la muerte
delayed-blast-fireball|Bola de Fogo Adiada|Bola de fuego de explosión retardada
demiplane|Semiplano|Semiplano
detect-evil-and-good|Detectar o Bem e o Mal|Detectar el bien y el mal
detect-magic|Detectar Magia|Detectar magia
detect-poison-and-disease|Detectar Veneno e Doença|Detectar venenos y enfermedades
detect-thoughts|Detectar Pensamentos|Detectar pensamientos
dimension-door|Porta Dimensional|Puerta dimensional
disguise-self|Disfarçar-se|Disfrazarse
disintegrate|Desintegrar|Desintegrar
dispel-evil-and-good|Dissipar o Bem e o Mal|Disipar el bien y el mal
dispel-magic|Dissipar Magia|Disipar magia
divination|Adivinhação|Adivinación
divine-favor|Favor Divino|Favor divino
divine-word|Palavra Divina|Palabra divina
dominate-beast|Dominar Fera|Dominar bestia
dominate-monster|Dominar Monstro|Dominar monstruo
dominate-person|Dominar Pessoa|Dominar persona
dream|Sonho|Sueño
druidcraft|Arte Druídica|Saber druídico
earthquake|Terremoto|Terremoto
eldritch-blast|Rajada Mística|Estallido sobrenatural
enhance-ability|Aprimorar Habilidade|Mejorar característica
enlargereduce|Aumentar/Reduzir|Agrandar/Reducir
entangle|Constrição|Enmarañar
enthrall|Cativar|Cautivar
etherealness|Forma Etérea|Excursión etérea
expeditious-retreat|Retirada Acelerada|Retirada expeditiva
eyebite|Ataque Visual|Mirada penetrante
fabricate|Fabricar|Fabricar
faerie-fire|Fogo das Fadas|Fuego feérico
faithful-hound|Cão Fiel|Sabueso fiel
false-life|Vida Falsa|Falsa vida
fear|Medo|Miedo
feather-fall|Queda Suave|Caída de pluma
feeblemind|Enfraquecer o Intelecto|Debilidad mental
find-familiar|Encontrar Familiar|Encontrar familiar
find-steed|Encontrar Montaria|Encontrar corcel
find-the-path|Encontrar o Caminho|Encontrar el camino
find-traps|Encontrar Armadilhas|Encontrar trampas
finger-of-death|Dedo da Morte|Dedo de la muerte
fire-bolt|Raio de Fogo|Descarga de fuego
fire-shield|Escudo de Fogo|Escudo de fuego
fire-storm|Tempestade de Fogo|Tormenta de fuego
fireball|Bola de Fogo|Bola de fuego
flame-blade|Lâmina Flamejante|Hoja de fuego
flame-strike|Coluna de Chamas|Golpe flamígero
flaming-sphere|Esfera Flamejante|Esfera flamígera
flesh-to-stone|Carne para Pedra|De la carne a la piedra
floating-disk|Disco Flutuante|Disco flotante
fly|Voo|Volar
fog-cloud|Névoa Obscurecente|Nube de niebla
forbiddance|Proibição|Prohibición
forcecage|Prisão de Energia|Jaula de fuerza
foresight|Previsão|Presciencia
freedom-of-movement|Movimento Livre|Libertad de movimiento
freezing-sphere|Esfera Congelante|Esfera congelante
gaseous-form|Forma Gasosa|Forma gaseosa
gate|Portal|Portal
geas|Missão|Geas
gentle-repose|Repouso Tranquilo|Descanso apacible
giant-insect|Inseto Gigante|Insecto gigante
glibness|Lábia|Labia
globe-of-invulnerability|Globo de Invulnerabilidade|Globo de invulnerabilidad
glyph-of-warding|Glifo de Proteção|Glifo custodio
goodberry|Bom Fruto|Buenas bayas
grease|Graxa|Grasa
greater-invisibility|Invisibilidade Maior|Invisibilidad mayor
greater-restoration|Restauração Maior|Restablecimiento mayor
guardian-of-faith|Guardião da Fé|Guardián de la fe
guards-and-wards|Proteger Fortaleza|Guardas y custodias
guidance|Orientação|Orientación
guiding-bolt|Raio Guia|Saeta guía
gust-of-wind|Lufada de Vento|Ráfaga de viento
hallow|Consagrar|Consagrar
hallucinatory-terrain|Terreno Alucinatório|Terreno alucinatorio
harm|Doença Plena|Dañar
haste|Velocidade|Acelerar
heal|Cura Completa|Sanar
healing-word|Palavra Curativa|Palabra de curación
heat-metal|Esquentar Metal|Calentar metal
hellish-rebuke|Repreensão Infernal|Reprensión infernal
heroes-feast|Banquete de Heróis|Festín de héroes
heroism|Heroísmo|Heroísmo
hideous-laughter|Riso Histérico|Risa horrible
hold-monster|Imobilizar Monstro|Inmovilizar monstruo
hold-person|Imobilizar Pessoa|Inmovilizar persona
holy-aura|Aura Sagrada|Aura sagrada
hunters-mark|Marca do Caçador|Marca del cazador
hypnotic-pattern|Padrão Hipnótico|Patrón hipnótico
ice-storm|Tempestade de Gelo|Tormenta de hielo
identify|Identificar|Identificar
illusory-script|Escrita Ilusória|Escritura ilusoria
imprisonment|Aprisionamento|Encarcelamiento
incendiary-cloud|Nuvem Incendiária|Nube incendiaria
inflict-wounds|Infligir Ferimentos|Infligir heridas
insect-plague|Praga de Insetos|Plaga de insectos
instant-summons|Convocação Instantânea|Invocación instantánea
invisibility|Invisibilidade|Invisibilidad
irresistible-dance|Dança Irresistível|Danza irresistible
jump|Salto|Salto
knock|Arrombar|Abrir
legend-lore|Conhecimento Lendário|Conocer las leyendas
lesser-restoration|Restauração Menor|Restablecimiento menor
levitate|Levitação|Levitar
light|Luz|Luz
lightning-bolt|Relâmpago|Relámpago
locate-animals-or-plants|Localizar Animais ou Plantas|Localizar animales o plantas
locate-creature|Localizar Criatura|Localizar criatura
locate-object|Localizar Objeto|Localizar objeto
longstrider|Passos Longos|Zancada prodigiosa
mage-armor|Armadura Arcana|Armadura de mago
mage-hand|Mãos Mágicas|Mano de mago
magic-circle|Círculo Mágico|Círculo mágico
magic-jar|Recipiente Arcano|Recipiente mágico
magic-missile|Mísseis Mágicos|Proyectil mágico
magic-mouth|Boca Encantada|Boca mágica
magic-weapon|Arma Mágica|Arma mágica
magnificent-mansion|Mansão Magnífica|Mansión magnífica
major-image|Imagem Maior|Imagen mayor
mass-cure-wounds|Curar Ferimentos em Massa|Curar heridas en masa
mass-heal|Cura Completa em Massa|Sanar en masa
mass-healing-word|Palavra Curativa em Massa|Palabra de curación en masa
mass-suggestion|Sugestão em Massa|Sugestión en masa
maze|Labirinto|Laberinto
meld-into-stone|Mesclar-se às Rochas|Fundirse con la piedra
mending|Consertar|Remendar
message|Mensagem|Mensaje
meteor-swarm|Chuva de Meteoros|Enjambre de meteoros
mind-blank|Limpar a Mente|Mente en blanco
minor-illusion|Ilusão Menor|Ilusión menor
mirage-arcane|Miragem|Espejismo arcano
mirror-image|Reflexos|Imagen múltiple
mislead|Despistar|Engañar
misty-step|Passo Nebuloso|Paso brumoso
modify-memory|Modificar Memória|Modificar memoria
moonbeam|Raio Lunar|Rayo de luna
move-earth|Mover Terra|Mover tierra
nondetection|Indetectável|Indetectable
pass-without-trace|Passos sem Pegadas|Pasar sin rastro
passwall|Criar Passagem|Pasamuros
phantasmal-killer|Assassino Fantasmagórico|Asesino fantasmal
phantom-steed|Montaria Fantasmagórica|Corcel fantasmal
planar-ally|Aliado Planar|Aliado de los planos
planar-binding|Vínculo Planar|Atadura de los planos
plane-shift|Viagem Planar|Desplazamiento entre planos
plant-growth|Crescimento de Plantas|Crecimiento vegetal
poison-spray|Rajada de Veneno|Rociada venenosa
polymorph|Metamorfose|Polimorfar
power-word-kill|Palavra de Poder: Matar|Palabra de poder: matar
power-word-stun|Palavra de Poder: Atordoar|Palabra de poder: aturdir
prayer-of-healing|Oração Curativa|Plegaria de curación
prestidigitation|Prestidigitação|Prestidigitación
prismatic-spray|Rajada Prismática|Rociada prismática
prismatic-wall|Muralha Prismática|Muro prismático
private-sanctum|Santuário Particular|Santuario privado
produce-flame|Criar Chamas|Producir llama
programmed-illusion|Ilusão Programada|Ilusión programada
project-image|Projetar Imagem|Proyectar imagen
protection-from-energy|Proteção contra Energia|Protección contra energía
protection-from-evil-and-good|Proteção contra o Bem e o Mal|Protección contra el bien y el mal
protection-from-poison|Proteção contra Veneno|Protección contra veneno
purify-food-and-drink|Purificar Alimentos|Purificar comida y bebida
raise-dead|Reviver os Mortos|Alzar a los muertos
ray-of-enfeeblement|Raio do Enfraquecimento|Rayo debilitador
ray-of-frost|Raio de Gelo|Rayo de escarcha
regenerate|Regeneração|Regenerar
reincarnate|Reencarnação|Reencarnar
remove-curse|Remover Maldição|Levantar maldición
resilient-sphere|Esfera Resiliente|Esfera resistente
resistance|Resistência|Resistencia
resurrection|Ressurreição|Resurrección
reverse-gravity|Inverter a Gravidade|Invertir la gravedad
revivify|Revivificar|Revivificar
rope-trick|Truque de Corda|Truco de la cuerda
sacred-flame|Chama Sagrada|Llama sagrada
sanctuary|Santuário|Santuario
scorching-ray|Raio Ardente|Rayo abrasador
scrying|Vidência|Escudriñar
secret-chest|Arca Secreta|Cofre secreto
see-invisibility|Ver o Invisível|Ver invisibilidad
seeming|Similaridade|Apariencia
sending|Enviar Mensagem|Recado
sequester|Isolamento|Ocultar
shapechange|Alterar Forma|Cambio de forma
shatter|Despedaçar|Hacer añicos
shield|Escudo Arcano|Escudo
shield-of-faith|Escudo da Fé|Escudo de la fe
shillelagh|Bordão Místico|Garrote
shocking-grasp|Toque Chocante|Agarre electrizante
silence|Silêncio|Silencio
silent-image|Imagem Silenciosa|Imagen silenciosa
simulacrum|Simulacro|Simulacro
sleep|Sono|Dormir
sleet-storm|Nevasca|Tormenta de aguanieve
slow|Lentidão|Ralentizar
spare-the-dying|Poupar os Moribundos|Piedad con los moribundos
speak-with-animals|Falar com Animais|Hablar con los animales
speak-with-dead|Falar com os Mortos|Hablar con los muertos
speak-with-plants|Falar com Plantas|Hablar con las plantas
spider-climb|Patas de Aranha|Trepar cual arácnido
spike-growth|Crescer Espinhos|Crecimiento espinoso
spirit-guardians|Espíritos Guardiões|Espíritus guardianes
spiritual-weapon|Arma Espiritual|Arma espiritual
stinking-cloud|Nuvem Fétida|Nube apestosa
stone-shape|Moldar Rochas|Moldear la piedra
stoneskin|Pele de Pedra|Piel pétrea
storm-of-vengeance|Tempestade da Vingança|Tormenta de la venganza
suggestion|Sugestão|Sugestión
sunbeam|Raio Solar|Rayo solar
sunburst|Explosão Solar|Explosión solar
symbol|Símbolo|Símbolo
telekinesis|Telecinese|Telequinesis
telepathic-bond|Vínculo Telepático|Vínculo telepático
teleport|Teletransporte|Teletransporte
teleportation-circle|Círculo de Teletransporte|Círculo de teletransporte
thaumaturgy|Taumaturgia|Taumaturgia
thunderwave|Onda Trovejante|Ola atronadora
time-stop|Parar o Tempo|Detener el tiempo
tiny-hut|Pequena Cabana|Choza diminuta
tongues|Idiomas|Don de lenguas
transport-via-plants|Transporte via Plantas|Transporte mediante plantas
tree-stride|Caminhar em Árvores|Zancada arbórea
true-polymorph|Metamorfose Verdadeira|Polimorfar verdadero
true-resurrection|Ressurreição Verdadeira|Resurrección verdadera
true-seeing|Visão da Verdade|Visión veraz
true-strike|Golpe Certeiro|Golpe certero
unseen-servant|Servo Invisível|Sirviente invisible
vampiric-touch|Toque Vampírico|Toque vampírico
vicious-mockery|Zombaria Viciosa|Burla cruel
wall-of-fire|Muralha de Fogo|Muro de fuego
wall-of-force|Muralha de Energia|Muro de fuerza
wall-of-ice|Muralha de Gelo|Muro de hielo
wall-of-stone|Muralha de Pedra|Muro de piedra
wall-of-thorns|Muralha de Espinhos|Muro de espinas
warding-bond|Vínculo Protetor|Vínculo protector
water-breathing|Respirar na Água|Respirar bajo el agua
water-walk|Andar sobre a Água|Caminar sobre el agua
web|Teia|Telaraña
weird|Encarnação Fantasmagórica|Extravagancia mortal
wind-walk|Caminhar no Vento|Caminar con el viento
wind-wall|Muralha de Vento|Muro de viento
wish|Desejo|Deseo
word-of-recall|Palavra de Recordação|Palabra de regreso
zone-of-truth|Zona da Verdade|Zona de la verdad
`;

/** { chave: [português, espanhol] } */
export const SPELL_NAMES = Object.fromEntries(
  TABLE.trim()
    .split("\n")
    .map((line) => line.split("|"))
    .map(([key, pt, es]) => [key, [pt, es]]),
);
