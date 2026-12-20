/* Compatibility adapter. The maintained source is /data/rag-knowledge-base.json. */
(function () {
  "use strict";

  const lang = document.documentElement.lang;
  const notes = {
  "karaoke-studio": {
    "en": "Processing stays in the browser. Share the exported HTML alongside the original audio file, keeping its name.",
    "de": "Die Bearbeitung läuft im Browser. Gib den HTML-Player zusammen mit der unverändert benannten Audiodatei weiter."
  },
  "ia-news-ethique": {
    "en": "The feed and lesson generator use external services. Fictional cases and local guides are clearly marked.",
    "de": "Nachrichten und generierte Lektionen benötigen externe Dienste. Fiktive Fälle und lokale Leitfäden sind gekennzeichnet."
  },
  "documate": {
    "en": "This demo uses fictional examples with prewritten explanations. Use the samples without entering personal documents.",
    "de": "Die Demo verwendet fiktive Beispiele mit vorbereiteten Erklärungen. Verwende die Beispiele ohne eigene Dokumente."
  },
  "petnames": {
    "en": "Shared links contain the selected options. Photos and favourites stay in your browser.",
    "de": "Der Link enthält die gewählten Kriterien. Fotos und Favoriten bleiben im Browser."
  },
  "agora-multi": {
    "en": "Class totals are entered manually. They cannot show how individual pupils voted. Generated dialogue needs an external service.",
    "de": "Die Klasse trägt die Summen von Hand ein. Einzelne Stimmen bleiben anonym. Generierte Dialoge benötigen einen externen Dienst."
  },
  "agora-solo": {
    "en": "The main adventure saves progress in the browser. Action mode is experimental. Learning outcomes have yet to be evaluated.",
    "de": "Das Hauptspiel speichert den Fortschritt im Browser. Der Action-Modus ist experimentell. Die Lernwirkung ist noch offen."
  },
  "robotarm": {
    "en": "No linked code repository.",
    "de": "Kein verlinktes Repository."
  },
  "bm800": {
    "en": "No published measurements or test protocol.",
    "de": "Keine veröffentlichten Messungen oder Prüfprotokolle."
  },
  "telescope": {
    "en": "No assembly log or measurements to confirm performance.",
    "de": "Kein Montageprotokoll und keine Messwerte zur Überprüfung der Leistung."
  },
  "3d-printing": {
    "en": "The images show a fabrication example.",
    "de": "Die Bilder zeigen ein Fertigungsbeispiel."
  },
  "vocal-walls": {
    "en": "Six tracks and private pins work on the website. Public posting, shared votes and live audio require the HTTPS backend.",
    "de": "Sechs Hörbeispiele und private Marker funktionieren im Browser. Öffentliches Teilen, gemeinsame Abstimmungen und Live-Audio benötigen den HTTPS-Server."
  },
  "common-ground": {
    "en": "Sample tasks are ranked using your skills and available time slots. Your choices stay in this browser.",
    "de": "Der Abgleich der Beispielaufgaben berücksichtigt Fähigkeiten und freie Zeitfenster. Die Auswahl bleibt im Browser."
  },
  "micro-mentor": {
    "en": "The calendar reminder is private. No invitation is sent. The demo includes sample posts and credits.",
    "de": "Der Kalendereintrag ist privat. Es wird keine Einladung verschickt. Beiträge und Guthaben enthalten Beispieldaten."
  },
  "frustra": {
    "en": "Entries and votes survive a reload when session storage is available. Export the JSON file before closing this tab.",
    "de": "Mit Sitzungsspeicher bleiben Eingaben und Stimmen beim Neuladen erhalten. Exportiere die JSON-Datei vor dem Schliessen des Tabs."
  },
  "slow-social": {
    "en": "Notebook and favourites stay on this device. The sample feed accepts local posts from 18:00 UTC on Sundays.",
    "de": "Notizen und Favoriten bleiben auf dem Gerät. Der Beispielfeed nimmt sonntags ab 18 Uhr UTC lokale Beiträge auf."
  },
  "un-algorithm": {
    "en": "The same settings reproduce the same ranking on sample articles. There is no live social feed or AI classifier.",
    "de": "Die gleichen Einstellungen ergeben dieselbe Reihenfolge der Beispielartikel. Es gibt weder Live-Daten noch eine aktive KI-Klassifikation."
  }
};
  function toPortfolioItem(project) {
    const display = project.display || {};
    const localNote = notes[project.id]?.[lang];
    if (project.id === "ia-news-ethique")
      for (const entry of Object.values(display.i18n || {})) entry.title = "Philo News";
    return {
      id: project.id,
      status: project.status,
      category: ["concept", "mockup"].includes(project.status) ? "maquette/idées" : project.category,
      image: display.image,
      tags: display.tags || [],
      url: project.liveDemoUrl || "",
      extraLinks: display.extraLinks || [],
      extraImages: display.extraImages || [],
      video: display.video || null,
      implementationSummary: localNote ? "" : project.summary,
      currentLimitations: localNote ? [localNote] : project.currentLimitations || [],
      repositoryUrls: project.repositoryUrls || [],
      i18n: display.i18n || {}
    };
  }

  window.portfolioData = [];
  window.portfolioDataReady = fetch("/data/rag-knowledge-base.json", { cache: "no-store" })
    .then((response) => {
      if (!response.ok) throw new Error(`Unable to load portfolio knowledge base (${response.status})`);
      return response.json();
    })
    .then((knowledgeBase) => {
      const items = (knowledgeBase.projects || [])
        .filter((project) => project.portfolioVisible !== false)
        .map(toPortfolioItem);
      window.portfolioData = items;
      window.PORTFOLIO = { items };
      window.PORTFOLIO_ITEMS = items;
      return items;
    })
    .catch((error) => {
      console.error("Portfolio data loading error", error);
      return [];
    });
})();
