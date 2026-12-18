/* Compatibility adapter. The maintained source is /data/rag-knowledge-base.json. */
(function () {
  "use strict";

  const lang = document.documentElement.lang;
  const notes = {
  "karaoke-studio": {
    "en": "Audio support depends on your browser. Processing is local.",
    "de": "Die Audioformate hängen vom Browser ab. Die Verarbeitung erfolgt lokal."
  },
  "ia-news-ethique": {
    "en": "External webhooks provide live results. Example items may appear when a source is offline.",
    "de": "Live-Daten kommen von externen Webhooks. Bei einem Ausfall können Beispiele erscheinen."
  },
  "documate": {
    "en": "No linked repository for independent verification.",
    "de": "Kein verlinktes Repository zur unabhängigen Prüfung."
  },
  "petnames": {
    "en": "The repository has no explicit licence. No code was copied into the index.",
    "de": "Das Repository hat keine ausdrückliche Lizenz. Der Index enthält keinen Quellcode."
  },
  "agora-multi": {
    "en": "Designed for groups in a classroom, without a multiplayer server.",
    "de": "Für Gruppen im Klassenzimmer, ohne Mehrspielerserver."
  },
  "agora-solo": {
    "en": "The educational impact of this demo has yet to be assessed.",
    "de": "Die Lernwirkung dieser Demo ist noch offen."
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
    "en": "Deployment status is unconfirmed.",
    "de": "Der Betriebsstatus ist unbestätigt."
  },
  "common-ground": {
    "en": "The matching algorithm simulates a perfect match.",
    "de": "Der Abgleich simuliert eine perfekte Übereinstimmung."
  },
  "micro-mentor": {
    "en": "The prototype uses sample data and a simulated balance.",
    "de": "Der Prototyp nutzt Beispieldaten und einen simulierten Kontostand."
  },
  "frustra": {
    "en": "Reports and votes disappear when the server restarts.",
    "de": "Meldungen und Stimmen gehen beim Neustart verloren."
  },
  "slow-social": {
    "en": "Local demo with simulated data when feeds are unavailable.",
    "de": "Lokale Demo mit simulierten Daten bei fehlenden Feeds."
  },
  "un-algorithm": {
    "en": "The classifier returns random results and uses sample data.",
    "de": "Die Klassifikation liefert zufällige Ergebnisse und nutzt Beispieldaten."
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
