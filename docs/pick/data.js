// PROTOTYPE data for Pick, on the app shell, Tonight and Library. Illustrative: the group's
// Members, Library and Pick are made up; Game details are approximate box values.
window.DATA = (() => {
  // [name, min, max, time, best, complexity, status, expansions]
  // status: ready = Rulebook accepted, review = outline in review, none = no Rulebook yet
  const rows = [
    ["Azul", 2, 4, "30–45", 2, 1.8, "ready"],
    ["Brass: Birmingham", 2, 4, "60–120", 4, 3.9, "ready"],
    ["Cascadia", 1, 4, "30–45", 3, 1.9, "none"],
    ["Century: Spice Road", 2, 5, "30–45", 3, 1.8, "ready"],
    ["Challengers!", 1, 8, "45", 6, 1.6, "ready"],
    ["Codenames", 2, 8, "15", 6, 1.3, "review"],
    ["Cyclades", 2, 5, "60–90", 5, 3.1, "ready"],
    ["Dixit", 3, 8, "30", 6, 1.2, "none"],
    ["Dune: Imperium", 1, 4, "60–120", 4, 3.0, "ready", [["Rise of Ix", "ready"], ["Immortality", "none"]]],
    ["Everdell", 1, 4, "40–80", 3, 2.8, "ready", [["Pearlbrook", "review"]]],
    ["Flamecraft", 1, 5, "60", 3, 2.0, "none"],
    ["Gloomhaven", 1, 4, "60–120", 3, 3.9, "review"],
    ["Hanabi", 2, 5, "25", 4, 1.7, "ready"],
    ["Heat: Pedal to the Metal", 1, 6, "30–60", 5, 2.2, "ready", [["Heavy Rain", "ready"]]],
    ["Inis", 2, 4, "60–90", 4, 2.9, "none"],
    ["Jaipur", 2, 2, "30", 2, 1.5, "ready"],
    ["Just One", 3, 7, "20", 6, 1.0, "ready"],
    ["King of Tokyo", 2, 6, "30", 4, 1.5, "ready"],
    ["Lost Ruins of Arnak", 1, 4, "30–120", 3, 2.9, "ready"],
    ["Mysterium", 2, 7, "42", 5, 1.9, "review"],
    ["Nemesis", 1, 5, "90–180", 4, 3.4, "none"],
    ["Patchwork", 2, 2, "15–30", 2, 1.6, "ready"],
    ["Quacks of Quedlinburg", 2, 4, "45", 4, 1.9, "ready"],
    ["Root", 2, 4, "60–90", 4, 3.7, "ready", [["Riverfolk", "ready"], ["Underworld", "review"], ["Marauder", "none"]]],
    ["Sagrada", 1, 4, "30–45", 3, 1.9, "ready"],
    ["Scythe", 1, 5, "90–115", 4, 3.4, "review"],
    ["Slay the Spire", 1, 4, "45–90", 2, 2.6, "ready"],
    ["Spirit Island", 1, 4, "90–120", 2, 4.0, "ready"],
    ["Splendor", 2, 4, "30", 3, 1.8, "ready"],
    ["Terraforming Mars", 1, 5, "120", 3, 3.3, "ready"],
    ["The Crew", 2, 5, "20", 4, 2.0, "ready"],
    ["Ticket to Ride", 2, 5, "30–60", 4, 1.8, "ready"],
    ["Twilight Imperium", 3, 6, "240–480", 6, 4.3, "none"],
    ["Viticulture", 1, 6, "45–90", 4, 2.9, "ready"],
    ["Wavelength", 2, 12, "30–45", 8, 1.2, "none"],
    ["Wingspan", 1, 5, "40–70", 3, 2.4, "ready", [["European", "ready"], ["Oceania", "none"]]],
  ];
  const COOP = ["Hanabi", "The Crew", "Spirit Island", "Gloomhaven", "Mysterium", "Just One", "Slay the Spire"];
  const REACH = { Root: { with: "Riverfolk", max: 6 } };
  const HUES = ["cobalt", "plum", "moss", "umber", "sky", "rose"];
  const hash = (s) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
  const monoOf = (name) => {
    const w = name.replace(/^The /, "");
    return w[0].toUpperCase() + w[1].toLowerCase();
  };
  const sortKey = (n) => n.replace(/^The /, "").toLowerCase();
  rows.sort((a, b) => sortKey(a[0]).localeCompare(sortKey(b[0])));
  const games = rows.map(([name, min, max, time, best, cx, status, exp = []], i) => ({
    id: i + 1, name, min, max, time, best, cx, status,
    mono: monoOf(name),
    hue: name === "Root" ? "moss" : HUES[hash(name) % HUES.length],
    maxMin: +time.split("–").pop(),
    letter: name.replace(/^The /, "")[0].toUpperCase(),
    expansions: exp.map(([n, s]) => ({ name: n, status: s })),
    // Modes, as Game details name them: co-op Games are co-op only; a Game from 1 player has a solo mode
    modes: [...(COOP.includes(name) ? ["co-op"] : ["competitive"]), ...(min === 1 ? ["solo"] : [])],
    // The Expansion a Game needs for more players (a Pick plays it "with" that Expansion)
    reach: REACH[name] || null,
  }));

  // Members: picked by name on their own phone; present = picked tonight
  const members = [
    { name: "Avi", present: true },
    { name: "Dana", present: true },
    { name: "Lior", present: true },
    { name: "Maya", present: false },
    { name: "Noa", present: true },
    { name: "Tamar", present: true },
    { name: "Yoni", present: false },
  ];

  // The open Pick (illustrative): nominations, then a Vote
  const pick = { stage: "vote", nominated: ["Cascadia", "Heat: Pedal to the Metal", "Just One", "Wingspan"], voted: 3 };

  return { games, members, pick, night: "Friday 12 December" };
})();
