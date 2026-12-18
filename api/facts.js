const SEEDS = {
  fr: [
    { key: 'brain10',   title: 'Mythe des 10 % du cerveau', url: 'https://fr.wikipedia.org/wiki/Mythe_des_10_%25_du_cerveau', claimHint: 'On n’utilise que 10 % de notre cerveau.' },
    { key: 'wallspace', title: 'Grande Muraille', url: 'https://fr.wikipedia.org/wiki/Grande_Muraille', claimHint: 'La Grande Muraille est visible à l’œil nu depuis l’espace.' },
    { key: 'bullsred',  title: 'Taureau', url: 'https://fr.wikipedia.org/wiki/Taureau', claimHint: 'Les taureaux s’énervent à cause du rouge.' },
    { key: 'chameleon', title: 'Caméléon', url: 'https://fr.wikipedia.org/wiki/Cam%C3%A9l%C3%A9on', claimHint: 'Les caméléons changent de couleur uniquement pour se camoufler.' },
    { key: 'catsfeet',  title: 'Chat', url: 'https://fr.wikipedia.org/wiki/Chat', claimHint: 'Un chat retombe toujours sur ses pattes, sans danger.' },
    { key: 'leftright', title: 'Latéralisation cérébrale', url: 'https://fr.wikipedia.org/wiki/Lat%C3%A9ralisation_c%C3%A9r%C3%A9brale', claimHint: 'On est cerveau gauche ou cerveau droit.' },
    { key: 'vikings',   title: 'Vikings', url: 'https://fr.wikipedia.org/wiki/Vikings', claimHint: 'Les Vikings portaient des casques à cornes.' },
    { key: 'seasons',   title: 'Saisons', url: 'https://fr.wikipedia.org/wiki/Saison', claimHint: 'Il fait plus chaud en été car la Terre est plus proche du Soleil.' },
    { key: 'venus',     title: 'Vénus', url: 'https://fr.wikipedia.org/wiki/V%C3%A9nus_(plan%C3%A8te)', claimHint: 'Mercure est la planète la plus chaude.' },
    { key: 'coriolis',  title: 'Force de Coriolis', url: 'https://fr.wikipedia.org/wiki/Force_de_Coriolis', claimHint: 'L’eau tourbillonne en sens inverse selon l’hémisphère.' },
    { key: 'glass',     title: 'Verre', url: 'https://fr.wikipedia.org/wiki/Verre', claimHint: 'Le verre est un liquide très visqueux qui coule.' },
    { key: 'blueblood', title: 'Sang', url: 'https://fr.wikipedia.org/wiki/Sang', claimHint: 'Le sang est bleu dans les veines.' },
    { key: 'goldfish',  title: 'Poisson rouge', url: 'https://fr.wikipedia.org/wiki/Carassius_auratus', claimHint: 'Les poissons rouges n’ont que trois secondes de mémoire.' },
    { key: 'lightning', title: 'Foudre', url: 'https://fr.wikipedia.org/wiki/Foudre', claimHint: 'Les petits objets métalliques attirent la foudre.' },
    { key: 'napoleon',  title: 'Napoléon Ier', url: 'https://fr.wikipedia.org/wiki/Napol%C3%A9on_Ier', claimHint: 'Napoléon était très petit.' },
  ],
  en: [
    { key: 'brain10',   title: 'Ten percent of the brain myth', url: 'https://en.wikipedia.org/wiki/Ten_percent_of_the_brain_myth', claimHint: 'We use only 10% of our brain.' },
    { key: 'wallspace', title: 'Great Wall of China', url: 'https://en.wikipedia.org/wiki/Great_Wall_of_China', claimHint: 'The Great Wall is visible from space with the naked eye.' },
    { key: 'bullsred',  title: 'Bull', url: 'https://en.wikipedia.org/wiki/Bull', claimHint: 'Bulls get angry because of the color red.' },
    { key: 'chameleon', title: 'Chameleon', url: 'https://en.wikipedia.org/wiki/Chameleon', claimHint: 'Chameleons change color only to camouflage.' },
    { key: 'catsfeet',  title: 'Cat', url: 'https://en.wikipedia.org/wiki/Cat', claimHint: 'A cat always lands on its feet without danger.' },
    { key: 'leftright', title: 'Lateralization of brain function', url: 'https://en.wikipedia.org/wiki/Lateralization_of_brain_function', claimHint: 'People are left-brained or right-brained.' },
    { key: 'vikings',   title: 'Viking Age', url: 'https://en.wikipedia.org/wiki/Vikings', claimHint: 'Vikings wore horned helmets.' },
    { key: 'seasons',   title: 'Season', url: 'https://en.wikipedia.org/wiki/Season', claimHint: 'Summer is hotter because Earth is closer to the Sun.' },
    { key: 'venus',     title: 'Venus', url: 'https://en.wikipedia.org/wiki/Venus', claimHint: 'Mercury is the hottest planet.' },
    { key: 'coriolis',  title: 'Coriolis effect', url: 'https://en.wikipedia.org/wiki/Coriolis_effect', claimHint: 'Toilets swirl opposite ways in each hemisphere.' },
    { key: 'glass',     title: 'Glass', url: 'https://en.wikipedia.org/wiki/Glass', claimHint: 'Glass is a supercooled liquid that flows.' },
    { key: 'blueblood', title: 'Blood', url: 'https://en.wikipedia.org/wiki/Blood', claimHint: 'Blood in veins is blue.' },
    { key: 'goldfish',  title: 'Goldfish', url: 'https://en.wikipedia.org/wiki/Goldfish', claimHint: 'Goldfish have a three-second memory.' },
    { key: 'lightning', title: 'Lightning', url: 'https://en.wikipedia.org/wiki/Lightning', claimHint: 'Small metal objects attract lightning.' },
    { key: 'napoleon',  title: 'Napoleon', url: 'https://en.wikipedia.org/wiki/Napoleon', claimHint: 'Napoleon was extremely short.' },
  ],
  de: [
    { key: 'brain10',   title: 'Zehn-Prozent-Mythos', url: 'https://de.wikipedia.org/wiki/Zehn-Prozent-Mythos', claimHint: 'Wir nutzen nur 10 % unseres Gehirns.' },
    { key: 'wallspace', title: 'Chinesische Mauer', url: 'https://de.wikipedia.org/wiki/Chinesische_Mauer', claimHint: 'Die Große Mauer ist mit bloßem Auge aus dem All sichtbar.' },
    { key: 'bullsred',  title: 'Stierkampf', url: 'https://de.wikipedia.org/wiki/Stierkampf', claimHint: 'Stiere reagieren auf die Farbe Rot.' },
    { key: 'chameleon', title: 'Chamäleons', url: 'https://de.wikipedia.org/wiki/Cham%C3%A4leons', claimHint: 'Chamäleons ändern die Farbe nur zur Tarnung.' },
    { key: 'catsfeet',  title: 'Hauskatze', url: 'https://de.wikipedia.org/wiki/Hauskatze', claimHint: 'Eine Katze landet immer ungefährlich auf den Pfoten.' },
    { key: 'leftright', title: 'Hemisphärenlateralisierung', url: 'https://de.wikipedia.org/wiki/Hemisph%C3%A4renlateralisierung', claimHint: 'Menschen sind links- oder rechtshemisphärisch.' },
    { key: 'vikings',   title: 'Wikinger', url: 'https://de.wikipedia.org/wiki/Wikinger', claimHint: 'Wikinger trugen Helme mit Hörnern.' },
    { key: 'seasons',   title: 'Jahreszeit', url: 'https://de.wikipedia.org/wiki/Jahreszeit', claimHint: 'Der Sommer ist wärmer, weil die Erde näher an der Sonne ist.' },
    { key: 'venus',     title: 'Venus (Planet)', url: 'https://de.wikipedia.org/wiki/Venus_(Planet)', claimHint: 'Merkur ist der heißeste Planet.' },
    { key: 'coriolis',  title: 'Corioliskraft', url: 'https://de.wikipedia.org/wiki/Corioliskraft', claimHint: 'Wasser dreht in jedem Hemisphären anders ab.' },
    { key: 'glass',     title: 'Glas', url: 'https://de.wikipedia.org/wiki/Glas', claimHint: 'Glas ist eine sehr zähflüssige Flüssigkeit.' },
    { key: 'blueblood', title: 'Blut', url: 'https://de.wikipedia.org/wiki/Blut', claimHint: 'Venenblut ist blau.' },
    { key: 'goldfish',  title: 'Goldfisch', url: 'https://de.wikipedia.org/wiki/Goldfisch', claimHint: 'Goldfische haben nur drei Sekunden Gedächtnis.' },
    { key: 'lightning', title: 'Blitz', url: 'https://de.wikipedia.org/wiki/Blitz', claimHint: 'Kleine Metallgegenstände ziehen Blitze an.' },
    { key: 'napoleon',  title: 'Napoleon Bonaparte', url: 'https://de.wikipedia.org/wiki/Napoleon_Bonaparte', claimHint: 'Napoleon war sehr klein.' },
  ],
};

const FALLBACKS = {
  brain10: {
    fr: { claim: 'On n’utilise que 10 % de notre cerveau.', explain: 'Les imageries montrent une activité répartie ; le cerveau est largement sollicité selon les tâches.', },
    en: { claim: 'We use only 10% of our brain.', explain: 'Neuroimaging shows widespread activity; the brain is broadly engaged depending on tasks.', },
    de: { claim: 'Wir nutzen nur 10 % unseres Gehirns.', explain: 'Bildgebung zeigt weit verbreitete Aktivität; Nutzung hängt von Aufgaben ab.', },
  },
  wallspace: {
    fr: { claim: 'La Grande Muraille est visible à l’œil nu depuis l’espace.', explain: 'Trop étroite et couleur du sol ; visible seulement avec optiques et conditions idéales.', },
    en: { claim: 'The Great Wall is visible from space with the naked eye.', explain: 'Too narrow and earth-colored; needs optics and ideal conditions.', },
    de: { claim: 'Die Große Mauer ist mit bloßem Auge aus dem All sichtbar.', explain: 'Zu schmal und erdfarben; nur mit Optik/Idealbedingungen.', },
  },
  bullsred: {
    fr: { claim: 'Les taureaux s’énervent à cause du rouge.', explain: 'Ils distinguent mal le rouge-vert ; le mouvement excite, pas la couleur.', },
    en: { claim: 'Bulls get angry because of red.', explain: 'They are red-green color-blind; movement, not color, triggers attack.', },
    de: { claim: 'Stiere reagieren wegen Rot.', explain: 'Rot-Grün-Sehschwäche; Auslöser ist Bewegung, nicht die Farbe.', },
  },
  // (on garde assez de fallbacks implicites via claimHint + explications courtes)
};


export default function handler(req,res) {
  const q = new URL(req.url,"https://www.nicolastuor.ch").searchParams;
  const lang = ["en","de"].includes(q.get("lang")) ? q.get("lang") : "fr";
  const n = Math.max(1, Math.min(12, Number(q.get("n")) || 9));
  const items = SEEDS[lang].slice(0,n).map(s => ({
    lang, ...(FALLBACKS[s.key]?.[lang] || FALLBACKS[s.key]?.fr || {claim:s.claimHint, explain:""}), source:s.url
  }));
  return res.status(200).json({ok:true,items});
}
