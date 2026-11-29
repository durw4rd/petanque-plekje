/**
 * All user-facing strings in one place, so the app can be translated later.
 * The voice: English UI with a French accent and a Dutch shrug.
 *
 * French words are `Term`s: the French is what people see, the English shows when they tap it
 * (see `components/ui/fr.tsx`), and every Term also lands in the Lexique on À propos.
 * Words that read the same in English (Liste, Score, Photos, Privé, Moi…) stay plain strings.
 */

/** A French word or phrase with its English meaning; `note` explains pétanque jargon. */
export type Term = { fr: string; en: string; note?: string };

/** Plain object on purpose: Terms are passed from server to client components. */
export const term = (fr: string, en: string, note?: string): Term => (note ? { fr, en, note } : { fr, en });

export const isTerm = (v: unknown): v is Term =>
  typeof v === "object" && v !== null && typeof (v as Term).fr === "string" && typeof (v as Term).en === "string";

/** For places that only take a string (aria-label, placeholder): "Carnet (logbook)". */
export const textOf = (t: Term | string): string => (typeof t === "string" ? t : `${t.fr} (${t.en})`);

const letsPlay = term("Allez, on joue ?", "come on, shall we play?");

export const copy = {
  appName: "Plekje",
  tagline: "pétanque à Amsterdam",
  description:
    "Every public pétanque pitch in Amsterdam on one map, plus a carnet to log your games. Allez, on joue ?",
  letsPlay,

  nav: {
    map: term("Carte", "map"),
    list: "Liste",
    log: term("Partie", "log a game"),
    carnet: term("Carnet", "logbook"),
    about: term("À propos", "about"),
  },

  map: {
    nearMe: "Near me",
    locating: "Finding you…",
    locationDenied: "Location is off. Turn it on in your browser to see distances.",
    you: "You are here",
    loading: "Unfolding the map…",
  },

  list: {
    title: term("Les terrains", "the pitches"),
    subtitle: (n: number) => `${n} pitches across the city`,
    sortBy: "Sort by",
    sort: { distance: "Nearest first", rating: "Best rated", name: "Name" },
    filters: { gravel: "Gravel", rated: "Rated 4+", multi: "2+ pitches", played: "Played" },
    empty: "No pitch matches these filters.",
    clear: "Clear filters",
    enableLocation: "Share your location to sort by distance",
    clubs: "Les clubs",
    clubsHelp: "Clubs that play jeu de boules in and around the city.",
  },

  spot: {
    pitches: (n: number) => (n === 1 ? "1 pitch" : `${n} pitches`),
    surface: "Surface",
    area: "Area",
    built: "Built",
    directions: term("Itinéraire", "directions"),
    playHere: term("Jouer ici", "play here"),
    details: term("Voir le terrain", "see the pitch"),
    share: term("Partager", "share"),
    linkCopied: "Link copied",
    lastGame: "Last game",
    noGamesYet: "No games logged yet",
    noReviews: term("Pas encore d'avis", "no reviews yet"),
    tabs: { info: "Infos", reviews: term("Avis", "reviews"), games: term("Parties", "games") },
    sportpark: "Sport park",
    public: "Public pitch",
    community: "Community pitch",
    source: "Source: Gemeente Amsterdam open data",
    addedBy: (who: string) => `Added by ${who}`,
    nearby: "Nearby pitches",
    about: "About this pitch",
    noDescription: "No description yet. Shade? Benches? A café nearby?",
    writeDescription: "Write one",
    editDescription: "Edit",
    descriptionPlaceholder: "What's it like? Gravel, shade, benches, lights, a café or a toilet nearby…",
    editedBy: (who: string, when: string) => `Edited by ${who} · ${when}`,
    signInToDescribe: "Sign in to describe this pitch",
    photos: "Photos",
    noPhotos: "No photos of this pitch yet.",
    addPhotos: "Add photos",
    photosHelp: "Photos of the pitch, please, not close-ups of people. They're public.",
    photoBy: (who: string) => `Photo by ${who}`,
    signInToAddPhotos: "Sign in to add photos",
    contributionsPaused: "Adding to pitches is paused for the moment.",
  },

  addSpot: {
    title: term("Nouveau terrain", "new pitch"),
    cta: "Add a missing pitch",
    notListed: "Pitch not on the list?",
    addIt: "Add it",
    photosStayBehind: "The photos you picked won't come along; add them again when you're back.",
    intro: "Move the map until the pin sits on the pitch.",
    useLocation: "I'm standing at it",
    nearby: (name: string, metres: number) => `Already on the map? ${name} is ${metres} m away.`,
    name: "Name",
    namePlaceholder: "e.g. Westerpark, by the playground",
    pitchCount: "Number of pitches",
    surface: "Surface",
    surfaceUnknown: "Don't know",
    description: "Description (optional)",
    submit: "Add the pitch",
    saving: "Adding…",
    signIn: "Sign in to add a pitch",
    paused: "Adding pitches is paused for the moment.",
  },

  reviews: {
    title: term("Les avis", "the reviews"),
    count: (n: number) => (n === 1 ? term("1 avis", "1 review") : term(`${n} avis`, `${n} reviews`)),
    yours: "Your review",
    write: "Write a review",
    edit: "Edit",
    delete: "Delete",
    save: term("Enregistrer", "save"),
    placeholder: "How's the gravel? Shade, benches, a café nearby?",
    signInToReview: "Sign in to leave a review",
    disabled: "Reviews are paused for the moment.",
    ratingLabel: (n: number) => `${n} out of 5 boules`,
  },

  log: {
    title: term("Noter une partie", "log a game"),
    editTitle: term("Modifier la partie", "edit the game"),
    steps: { where: term("Où & quand", "where & when"), who: term("Qui", "who"), score: "Score", notes: "Notes" },
    next: term("Suivant", "next"),
    back: term("Retour", "back"),
    save: term("Enregistrer la partie", "save the game"),
    saving: "Saving…",
    pickSpot: "Which pitch?",
    nearest: "Nearest to you",
    searchSpots: "Search pitches",
    when: "When",
    me: "Moi",
    addName: "+ name",
    addPlayerPlaceholder: "Name",
    linkUser: "Link to a Plekje player",
    linkUserHelp: "Type their @username. The game then shows up in their carnet too.",
    teamA: term("Équipe A", "team A"),
    teamB: term("Équipe B", "team B"),
    unassigned: "Tap a player to put them in a team",
    addGame: term("+ Partie", "add a game"),
    removeGame: "Remove",
    game: (n: number) => term(`Partie ${n}`, `game ${n}`),
    comment: "Comment",
    commentPlaceholder: "Gezellig gespeeld? Who pointed, who shot?",
    photos: "Photos",
    addPhotos: "Add photos",
    visibility: "Who can see this",
    public: "Public",
    publicHelp: "Shows on the pitch page",
    private: "Privé",
    privateHelp: "Only you and tagged players",
    draftRestored: "We kept your unsaved game.",
    discardDraft: "Start over",
    disabled: "Logging games is paused for the moment.",
  },

  carnet: {
    title: term("Carnet de jeu", "game logbook"),
    empty: term("Pas encore de partie", "no games yet"),
    emptyHelp: "Log your first game after you play.",
    stats: {
      games: "Games",
      winRate: "Win rate",
      streak: "Streak",
      favouriteSpot: "Favourite pitch",
      bestPartner: "Best partner",
      fannies: "Fannies",
    },
    signedOut: "Your carnet keeps every game you play: scores, partners, pitches.",
  },

  session: {
    won: term("Gagné", "won"),
    lost: term("Perdu", "lost"),
    draw: term("Égalité", "draw"),
    fanny: term("Fanny !", "lost 13–0", "a whitewash: by tradition, the losers kiss Fanny's bottom"),
    edit: "Edit",
    delete: "Delete",
    deleteConfirm: "Delete this session and its photos?",
    removeMe: "Remove me from this game",
    private: "Privé",
  },

  formats: {
    "tete-a-tete": term("Tête-à-tête", "one against one", "three boules each"),
    doublette: term("Doublette", "two against two", "three boules each"),
    triplette: term("Triplette", "three against three", "two boules each"),
    libre: term("Partie libre", "free game", "teams of different sizes"),
  },

  auth: {
    signIn: term("Se connecter", "sign in"),
    signOut: "Sign out",
    welcome: term("Bienvenue", "welcome"),
    signInHelp: "Sign in to rate pitches and keep a carnet of your games.",
    google: "Continue with Google",
    email: "Email",
    emailPlaceholder: "you@example.com",
    sendLink: "Email me a sign-in link",
    linkSent: "Check your inbox: the link is valid for 10 minutes.",
    chooseUsername: "Choose a username",
    usernameHelp: "Friends use it to tag you in their games. Letters, numbers and underscores.",
    continue: "Continuer",
  },

  about: {
    title: term("À propos", "about"),
    data: "Pitch data: Gemeente Amsterdam (open data, api.data.amsterdam.nl)",
    map: "Map: © OpenStreetMap contributors, OpenFreeMap",
    notOfficial: "Plekje is an independent project and is not affiliated with the Gemeente Amsterdam.",
    lexicon: term("Lexique", "glossary"),
    lexiconHelp: "Every French word in Plekje, and a few you'll hear on the gravel.",
  },

  privacy: {
    title: term("Confidentialité", "privacy"),
    link: "Privacy",
    updated: "29 November 2026",
    contact: "misa.fasa@gmail.com",
  },

  notFound: term("À côté !", "missed!", "said when a boule lands wide of the cochonnet"),

  gloss: {
    hello: term("Bonjour !", "hello!"),
    tip: "Dotted words are French: every few seconds one turns into English. Hover or tap one to see it sooner.",
    dismiss: "Got it",
  },

  /** Jargon that appears in prose but not as a label; listed in the Lexique. */
  jargon: [
    term("Cochonnet", "the jack", "the small wooden ball everyone aims for"),
    term("Mène", "an end", "one round: both teams throw all their boules, then count points"),
    term("Pointer", "to point", "roll your boule as close to the cochonnet as you can"),
    term("Tirer", "to shoot", "throw at an opponent's boule to knock it away"),
    term("Carreau", "a perfect shot", "your boule knocks theirs away and stops in its place"),
  ],
} as const;
