// Anything with "null" requires a translation. Contribute to translation via a PR!
const TRANSLATIONS = {
  onboarding: {
    home: {
      title: "Willkommen bei",
      getStarted: "Jetzt starten",
    },
    llm: {
      title: "LLM-Einstellung",
      description:
        "AnythingLLM ist mit vielen LLM-Anbietern kompatibel. Der ausgewählte Dienst wird für die Chats verwendet.",
    },
    userSetup: {
      title: "Benutzer Setup",
      description: "Konfigurieren Sie Ihre Benutzereinstellungen.",
      howManyUsers: "Wie viele Benutzer werden diese Instanz verwenden?",
      justMe: "Nur ich",
      myTeam: "Mein Team",
      instancePassword: "Passwort für diese Instanz",
      setPassword: "Möchten Sie ein Passwort einrichten?",
      passwordReq: "Das Passwort muss mindestens 8 Zeichen enthalten.",
      passwordWarn:
        "Dieses Passwort sollte sicher aufbewahrt werden, da Wiederherstellung nicht möglich ist.",
      adminUsername: "Benutzername des Admin-Accounts",
      adminPassword: "Passwort des Admin-Accounts",
      adminPasswordReq: "Das Passwort muss mindestens 8 Zeichen enthalten.",
      teamHint:
        "Zu Beginn sind Sie der einzige Admin. Nach der Einrichtung können Sie weitere Benutzer oder Admins einladen. Verlieren Sie Ihr Passwort nicht – nur Admins können Passwörter zurücksetzen.",
    },
    data: {
      title: "Datenverarbeitung & Datenschutz",
      description:
        "Wir setzen uns für Transparenz und Kontrolle im Umgang mit Ihren persönlichen Daten ein.",
      settingsHint:
        "Diese Einstellungen können jederzeit in den Einstellungen angepasst werden.",
    },
    survey: {
      title: "Willkommen bei AnythingLLM",
      description:
        "Helfen Sie uns, AnythingLLM an Ihre Bedürfnisse anzupassen. (Optional)",
      email: "Wie lautet Ihre E-Mail-Adresse?",
      useCase: "Wofür möchten Sie AnythingLLM verwenden?",
      useCaseWork: "Beruflich",
      useCasePersonal: "Privat",
      useCaseOther: "Sonstiges",
      comment: "Wie haben Sie von AnythingLLM erfahren?",
      commentPlaceholder:
        "Reddit, Twitter, GitHub, YouTube, etc. – Teilen Sie uns mit, wie Sie uns entdeckt haben!",
      skip: "Umfrage überspringen",
      thankYou: "Vielen Dank für Ihr Feedback!",
    },
    workspace: {
      title: "Ersten Workspace erstellen",
      description:
        "Erstellen Sie Ihren ersten Workspace und starten Sie AnythingLLM.",
    },
  },
  common: {
    "workspaces-name": "Namen der Workspaces",
    error: "Fehler",
    success: "Erfolg",
    user: "Benutzer",
    selection: "Modellauswahl",
    saving: "Speichern...",
    save: "Änderungen speichern",
    previous: "← Zurück",
    next: "Weiter →",
    loading: "Laden...",
    optional: "Optional",
    yes: "Ja",
    no: "Nein",
    search: "Suchen",
    back: "Zurück",
    username_requirements:
      "Der Benutzername muss 2-32 Zeichen lang sein, mit einem Kleinbuchstaben beginnen und darf nur Kleinbuchstaben, Zahlen, Unterstriche, Bindestriche und Punkte enthalten.",
    "save-success": "Einstellungen erfolgreich gespeichert.",
    "save-error": "Fehler beim Speichern der Einstellungen.",
    "hold-to-show-password": "Gedrückt halten, um das Passwort anzuzeigen",
  },
  toast: {
    "workspace-updated": "Workspace aktualisiert!",
    "workspace-update-error": "Fehler: {{message}}",
    "workspace-delete-error": "Workspace konnte nicht gelöscht werden!",
    "users-updated": "Benutzer erfolgreich aktualisiert.",
    "llm-settings-save-error":
      "Fehler beim Speichern der {{name}}-Einstellungen: {{error}}",
    "welcome-messages-update-error":
      "Fehler beim Aktualisieren der Willkommensnachrichten: {{error}}",
    "welcome-messages-updated":
      "Willkommensnachrichten erfolgreich aktualisiert.",
    "welcome-messages-max": "Maximal 4 Nachrichten erlaubt.",
    "pfp-upload-error": "Fehler beim Hochladen des Profilbilds: {{error}}",
    "pfp-uploaded": "Profilbild hochgeladen.",
    "pfp-remove-error": "Fehler beim Entfernen des Profilbilds: {{error}}",
    llm: {
      "save-success": "LLM-Einstellungen erfolgreich gespeichert.",
      "save-error": "Fehler beim Speichern der LLM-Einstellungen: {{error}}",
    },
    api: {
      copied: "API-Schlüssel in die Zwischenablage kopiert",
      deleted: "API-Schlüssel dauerhaft gelöscht",
    },
    audio: {
      "stt-saved": "Sprache-zu-Text-Einstellungen erfolgreich gespeichert.",
      "stt-error":
        "Fehler beim Speichern der Sprache-zu-Text-Einstellungen: {{error}}",
      "tts-saved": "Text-zu-Sprache-Einstellungen erfolgreich gespeichert.",
      "tts-error":
        "Fehler beim Speichern der Text-zu-Sprache-Einstellungen: {{error}}",
    },
    vector: {
      "save-success": "Vektordatenbank-Einstellungen erfolgreich gespeichert.",
      "save-error":
        "Fehler beim Speichern der Vektordatenbank-Einstellungen: {{error}}",
    },
    embedding: {
      "save-success": "Einbettungs-Einstellungen erfolgreich gespeichert.",
      "save-error":
        "Fehler beim Speichern der Einbettungs-Einstellungen: {{error}}",
    },
    transcription: {
      "save-success": "Transkriptions-Einstellungen erfolgreich gespeichert.",
      "save-error":
        "Fehler beim Speichern der Transkriptions-Einstellungen: {{error}}",
    },
    settings: {
      "app-name-success": "App-Name erfolgreich aktualisiert.",
      "app-name-error": "Fehler beim Aktualisieren des App-Namens: {{error}}",
      "welcome-messages-success":
        "Willkommensnachrichten erfolgreich aktualisiert.",
      "welcome-messages-error":
        "Fehler beim Aktualisieren der Willkommensnachrichten: {{error}}",
      "support-email-success": "Support-E-Mail erfolgreich aktualisiert.",
      "support-email-error":
        "Fehler beim Aktualisieren der Support-E-Mail: {{error}}",
      "footer-icons-success": "Footer-Icons erfolgreich aktualisiert.",
      "footer-icons-error":
        "Fehler beim Aktualisieren der Footer-Icons: {{error}}",
      "logo-uploaded": "Bild erfolgreich hochgeladen.",
      "logo-upload-error": "Fehler beim Hochladen des Logos: {{error}}",
      "logo-removed": "Bild erfolgreich entfernt.",
      "logo-remove-error": "Fehler beim Entfernen des Logos: {{error}}",
    },
    security: {
      "multi-user-enabled": "Mehrbenutzermodus erfolgreich aktiviert.",
      "multi-user-error":
        "Fehler beim Aktivieren des Mehrbenutzermodus: {{error}}",
      "page-refresh": "Die Seite wird in wenigen Sekunden aktualisiert.",
      "password-error": "Fehler beim Aktualisieren des Passworts: {{error}}",
      "password-chars":
        "Ihr Passwort enthält unzulässige Zeichen. Erlaubte Symbole sind _,-,!,@,$,%,^,&,*,(,),;",
    },
    community: {
      "key-saved": "API-Schlüssel erfolgreich gespeichert",
      "key-error": "Fehler beim Speichern des API-Schlüssels",
      disconnected: "Vom AnythingLLM Community Hub getrennt",
      "disconnect-error": "Fehler beim Trennen vom Hub",
      "enter-item-id": "Bitte geben Sie eine Element-ID ein",
      "applying-prompt": "Systemprompt wird auf den Workspace angewendet...",
      "apply-prompt-error": "Fehler beim Anwenden des Systemprompts. {{error}}",
      "prompt-applied": "Systemprompt auf Workspace angewendet.",
    },
    "browser-ext": {
      revoked: "Browser-Extension API-Schlüssel dauerhaft widerrufen",
      "revoke-error": "Fehler beim Widerrufen des API-Schlüssels",
      copied: "Verbindungszeichenfolge in die Zwischenablage kopiert",
      connecting: "Verbindung zur Browser-Extension wird hergestellt...",
    },
    mobile: {
      granted: "Gerätezugriff gewährt",
      denied: "Gerätezugriff verweigert",
    },
    "text-splitter": {
      "save-success":
        "Einstellungen für die Text-Chunking-Strategie gespeichert.",
      "save-error":
        "Fehler beim Speichern der Text-Chunking-Strategie-Einstellungen.",
      "overlap-error":
        "Der Chunk-Overlap darf nicht größer oder gleich der Chunk-Größe sein.",
    },
    admin: {
      "agent-flow-load-error": "Verfügbare Flows konnten nicht geladen werden",
      "agent-flow-load-single-error": "Flow konnte nicht geladen werden",
      "agent-flow-saved": "Agenten-Flow erfolgreich gespeichert!",
      "agent-flow-save-error":
        "Agenten-Flow konnte nicht gespeichert werden. {{error}}",
      "agent-flow-name-desc-required":
        "Bitte geben Sie sowohl einen Namen als auch eine Beschreibung für Ihren Flow an",
      "flow-deleted": "Flow erfolgreich gelöscht.",
      "flow-delete-error": "Flow konnte nicht gelöscht werden.",
      "flow-status-updated": "Flow-Status erfolgreich aktualisiert",
      "flow-toggle-error": "Flow konnte nicht umgeschaltet werden",
      "skill-activated": "Skill aktiviert.",
      "skill-deactivated": "Skill deaktiviert.",
      "skill-config-updated": "Skill-Konfiguration erfolgreich aktualisiert.",
      "skill-deleted": "Skill erfolgreich gelöscht.",
      "skill-delete-error": "Skill konnte nicht gelöscht werden.",
      "mcp-server-deleted": "MCP-Server erfolgreich gelöscht.",
      "mcp-server-delete-error": "MCP-Server konnte nicht gelöscht werden.",
      "mcp-server-toggled": "MCP-Server {{name}} erfolgreich {{state}}.",
      "mcp-server-toggle-error": "MCP-Server konnte nicht umgeschaltet werden.",
      "default-prompt-updated":
        "Standard-Systemprompt erfolgreich aktualisiert.",
      "default-prompt-update-error":
        "Fehler beim Aktualisieren des Standard-Systemprompts: {{error}}",
      "variable-updated": "Variable erfolgreich aktualisiert",
      "variable-deleted": "Variable erfolgreich gelöscht",
      "variable-delete-error": "Variable konnte nicht gelöscht werden",
      "variable-created": "Variable erfolgreich erstellt",
      "variables-not-found": "Keine Variablen gefunden",
      "user-deleted": "Benutzer aus dem System gelöscht.",
      "user-suspended": "Benutzer wurde gesperrt.",
      "user-unsuspended": "Benutzer ist nicht mehr gesperrt.",
      "logs-cleared": "Ereignisprotokolle erfolgreich gelöscht.",
      "logs-clear-error": "Fehler beim Löschen der Protokolle: {{error}}",
      "invite-copied": "Einladungslink in die Zwischenablage kopiert",
      "feature-update-error": "Fehler beim Aktualisieren des Feature-Status.",
      "livesync-enabled":
        "Live-Dokumentinhaltssynchronisierung wurde aktiviert.",
      "livesync-disabled":
        "Live-Dokumentinhaltssynchronisierung wurde deaktiviert.",
      back: "Zurück",
      permissions: "Berechtigungen",
      "select-experimental-feature":
        "Wählen Sie ein experimentelles Feature aus",
    },
    components: {
      "password-reset-success": "Passwort erfolgreich zurückgesetzt",
      "invalid-reset-token": "Ungültiger Zurücksetzungs-Token",
      "link-uploaded": "Link erfolgreich hochgeladen",
      "link-upload-error": "Fehler beim Hochladen des Links: {{error}}",
      "workspace-updating": "Workspace wird aktualisiert...",
      "workspace-updated": "Workspace erfolgreich aktualisiert.",
      "workspace-update-error":
        "Workspace-Aktualisierung fehlgeschlagen: {{error}}",
      "workspace-update-msg-error": "Fehler: {{message}}",
      "recovery-codes-copied":
        "Wiederherstellungscodes in die Zwischenablage kopiert",
      "experimental-unlocked":
        "Experimentelle Feature-Vorschauen freigeschaltet!",
      "thread-update-error":
        "Thread konnte nicht aktualisiert werden! {{message}}",
      "thread-delete-error": "Thread konnte nicht gelöscht werden!",
      "thread-deleted": "Thread erfolgreich gelöscht!",
      "workspace-reorder-error": "Workspaces konnten nicht neu sortiert werden",
      "files-embedded": "{{count}} {{fileWord}} erfolgreich eingebettet",
      "files-embed-error": "Dateien konnten nicht eingebettet werden",
      "tts-play-error": "TTS-Audio konnte nicht abgespielt werden",
      "piper-voices-flushed": "Alle Stimmen aus dem Browserspeicher gelöscht",
      "obsidian-importing":
        "Obsidian-Vault wird importiert – dies kann eine Weile dauern.",
      "obsidian-import-success":
        "{{count}} Dateien erfolgreich aus Ihrem Vault importiert!",
      "obsidian-import-partial":
        "{{successCount}} Dateien importiert, {{failCount}} fehlgeschlagen",
      "website-scraping":
        "Website wird gescrapt – dies kann eine Weile dauern.",
      "website-scrape-success": "{{count}} {{pageWord}} erfolgreich gescrapt!",
      "youtube-fetching": "Transkript für YouTube-Video wird abgerufen.",
      "youtube-transcription-complete":
        "{{title}} von {{author}} – Transkription abgeschlossen. Ausgabeordner ist {{destination}}.",
    },
    hooks: {
      "provider-endpoint-discovered": "Provider-Endpunkt automatisch erkannt.",
      "provider-endpoint-manual":
        "Provider-Endpunkt konnte nicht automatisch erkannt werden. Bitte geben Sie ihn manuell ein.",
    },
  },
  settings: {
    title: "Instanzeinstellungen",
    system: "Allgemeine Einstellungen",
    invites: "Einladungen",
    users: "Benutzer",
    workspaces: "Workspaces",
    "workspace-chats": "Workspace-Chats",
    customization: "Personalisierung",
    interface: "UI-Einstellungen",
    branding: "Branding & Whitelabeling",
    chat: "Chat",
    "api-keys": "Entwickler-API",
    llm: "LLM",
    transcription: "Transkription",
    embedder: "Einbettung",
    "text-splitting": "Textsplitting & Chunking",
    "search-retrieval": "Suche & Retrieval",
    "voice-speech": "Sprache & Sprachausgabe",
    "vector-database": "Vektordatenbank",
    embeds: "Chat-Widgets",
    chatbot: "Chatbot",
    "chatbot-widgets": "Widgets",
    "chatbot-status": "Kursbestand",
    "chatbot-conversations": "Konversationen",
    "chatbot-design-center": "Design Center",
    "chatbot-expand": "Chatbot aufklappen",
    "chatbot-collapse": "Chatbot zuklappen",
    "embed-chats": "Chat-Widget-Verlauf",
    security: "Sicherheit",
    "event-logs": "Ereignisprotokolle",
    privacy: "Datenschutz & Datenverarbeitung",
    "ai-providers": "KI-Anbieter",
    "agent-skills": "Agentenfähigkeiten",
    admin: "Administrator",
    tools: "Werkzeuge",
    "experimental-features": "Experimentelle Funktionen",
    contact: "Support kontaktieren",
    "browser-extension": "Browser-Extension",
    "system-prompt-variables": "Systempromptvariablen",
    "mobile-app": "AnythingLLM Mobile",
  },
  login: {
    "multi-user": {
      welcome: "Willkommen bei",
      "placeholder-username": "Benutzername",
      "placeholder-password": "Passwort",
      login: "Anmelden",
      validating: "Überprüfung...",
      "forgot-pass": "Passwort vergessen",
      reset: "Zurücksetzen",
    },
    "sign-in": "Melden Sie sich bei Ihrem {{appName}} Konto an.",
    "password-reset": {
      title: "Passwort zurücksetzen",
      description:
        "Geben Sie die erforderlichen Informationen unten ein, um Ihr Passwort zurückzusetzen.",
      "recovery-codes": "Wiederherstellungscodes",
      "recovery-code": "Wiederherstellungscode {{index}}",
      "back-to-login": "Zurück zur Anmeldung",
    },
  },
  "main-page": {
    noWorkspaceError:
      "Bitte erstellen Sie einen Workspace, bevor Sie einen Chat beginnen.",
    checklist: {
      title: "Erste Schritte",
      tasksLeft: "Aufgaben übrig",
      completed: "Sie sind auf dem Weg, ein AnythingLLM-Experte zu werden!",
      dismiss: "schließen",
      tasks: {
        create_workspace: {
          title: "Einen Workspace erstellen",
          description: "Erstellen Sie Ihren ersten Workspace, um zu beginnen",
          action: "Erstellen",
        },
        send_chat: {
          title: "Einen Chat senden",
          description: "Starten Sie ein Gespräch mit Ihrem KI-Assistenten",
          action: "Chat",
        },
        embed_document: {
          title: "Ein Dokument einbetten",
          description: "Fügen Sie Ihr erstes Dokument zu Ihrem Workspace hinzu",
          action: "Einbetten",
        },
        setup_system_prompt: {
          title: "Ein System-Prompt einrichten",
          description: "Konfigurieren Sie das Verhalten Ihres KI-Assistenten",
          action: "Einrichten",
        },
        define_slash_command: {
          title: "Einen Slash-Befehl definieren",
          description:
            "Erstellen Sie benutzerdefinierte Befehle für Ihren Assistenten",
          action: "Definieren",
        },
        visit_community: {
          title: "Community Hub besuchen",
          description: "Entdecken Sie Community-Ressourcen und Vorlagen",
          action: "Stöbern",
        },
      },
    },
    quickLinks: {
      title: "Schnellzugriffe",
      sendChat: "Chat senden",
      embedDocument: "Dokument einbetten",
      createWorkspace: "Workspace erstellen",
    },
    exploreMore: {
      title: "Weitere Funktionen erkunden",
      features: {
        customAgents: {
          title: "Benutzerdefinierte KI-Agenten",
          description:
            "Erstellen Sie leistungsstarke KI-Agenten und Automatisierungen ohne Code.",
          primaryAction: "Chatten mit @agent",
          secondaryAction: "Einen Agenten-Flow erstellen",
        },
        slashCommands: {
          title: "Slash-Befehle",
          description:
            "Sparen Sie Zeit und fügen Sie Eingabeaufforderungen mit benutzerdefinierten Slash-Befehlen ein.",
          primaryAction: "Einen Slash-Befehl erstellen",
          secondaryAction: "Im Hub erkunden",
        },
        systemPrompts: {
          title: "System-Prompts",
          description:
            "Ändern Sie die System-Eingabeaufforderung, um die KI-Antworten eines Workspaces anzupassen.",
          primaryAction: "Eine System-Eingabeaufforderung ändern",
          secondaryAction: "Eingabevariablen verwalten",
        },
      },
    },
    announcements: {
      title: "Updates & Ankündigungen",
    },
    resources: {
      title: "Ressourcen",
      links: {
        docs: "Dokumentation",
        star: "Auf Github mit Stern versehen",
      },
      keyboardShortcuts: "Tastaturkürzel",
    },
    quickActions: {
      createAgent: "Erstelle einen Agenten",
      editWorkspace: "Arbeitsbereich bearbeiten",
      uploadDocument: "Ein Dokument hochladen",
    },
    greeting: "Wie kann ich Ihnen heute helfen?",
  },
  "new-workspace": {
    title: "Neuer Workspace",
    placeholder: "Mein Workspace",
  },
  "workspaces—settings": {
    general: "Allgemeine Einstellungen",
    chat: "Chat-Einstellungen",
    vector: "Vektordatenbank",
    members: "Mitglieder",
    agent: "Agentenkonfiguration",
  },
  general: {
    vector: {
      title: "Vektoranzahl",
      description: "Gesamtanzahl der Vektoren in Ihrer Vektordatenbank.",
    },
    names: {
      description: "Dies ändert nur den Anzeigenamen Ihres Workspace.",
    },
    message: {
      title: "Vorgeschlagene Chat-Nachrichten",
      description:
        "Passen Sie die Nachrichten an, die Ihren Workspace-Benutzern vorgeschlagen werden.",
      add: "Neue Nachricht hinzufügen",
      save: "Nachrichten speichern",
      heading: "Erkläre mir",
      body: "die Vorteile von AnythingLLM",
    },
    pfp: {
      title: "Assistent-Profilbild",
      description:
        "Passen Sie das Profilbild des Assistenten für diesen Workspace an.",
      image: "Workspace-Bild",
      remove: "Workspace-Bild entfernen",
    },
    delete: {
      title: "Workspace löschen",
      description:
        "Löschen Sie diesen Workspace und alle seine Daten. Dies löscht den Workspace für alle Benutzer.",
      delete: "Workspace löschen",
      deleting: "Workspace wird gelöscht...",
      "confirm-start": "Sie sind dabei, Ihren gesamten",
      "confirm-end":
        "Workspace zu löschen. Dies entfernt alle Vektoreinbettungen in Ihrer Vektordatenbank.\n\nDie ursprünglichen Quelldateien bleiben unberührt. Diese Aktion ist irreversibel.",
    },
  },
  chat: {
    llm: {
      title: "Workspace-LLM-Anbieter",
      description:
        "Der spezifische LLM-Anbieter und das Modell, das für diesen Workspace verwendet wird. Standardmäßig wird der System-LLM-Anbieter und dessen Einstellungen verwendet.",
      search: "Durchsuchen Sie alle LLM-Anbieter",
    },
    model: {
      title: "Workspace-Chat-Modell",
      description:
        "Das spezifische Chat-Modell, das für diesen Workspace verwendet wird. Wenn leer, wird die System-LLM-Präferenz verwendet.",
      wait: "-- warte auf Modelle --",
    },
    mode: {
      title: "Chat-Modus",
      chat: {
        title: "Chat",
        "desc-start": "wird Antworten mit dem allgemeinen Wissen des LLM",
        and: "und",
        "desc-end": "gefundenem Dokumentenkontext liefern.",
      },
      query: {
        title: "Abfrage",
        "desc-start": "wird Antworten",
        only: "nur",
        "desc-end": "liefern, wenn Dokumentenkontext gefunden wird.",
      },
    },
    history: {
      title: "Chat-Verlauf",
      "desc-start":
        "Die Anzahl der vorherigen Chats, die in das Kurzzeitgedächtnis der Antwort einbezogen werden.",
      recommend: "Empfohlen 20. ",
      "desc-end":
        "Alles über 45 führt wahrscheinlich zu kontinuierlichen Chat-Ausfällen, abhängig von der Nachrichtengröße.",
    },
    prompt: {
      title: "Prompt",
      description:
        "Der Prompt, der in diesem Workspace verwendet wird. Definieren Sie den Kontext und die Anweisungen für die KI, um eine Antwort zu generieren. Sie sollten einen sorgfältig formulierten Prompt bereitstellen, damit die KI eine relevante und genaue Antwort generieren kann.",
      history: {
        title: "Systemprompt-Historie",
        clearAll: "Alles löschen",
        noHistory: "Keine Einträge im Verlauf vorhanden",
        restore: "Wiederherstellen",
        delete: "Löschen",
        publish: "Im Community Hub veröffentlichen",
        deleteConfirm: "Möchten Sie diesen Eintrag wirklich löschen?",
        clearAllConfirm:
          "Möchten Sie wirklich alle Einträge löschen? Diese Aktion ist unwiderruflich.",
        expand: "Ausklappen",
      },
    },
    refusal: {
      title: "Abfragemodus-Ablehnungsantwort",
      "desc-start": "Wenn im",
      query: "Abfrage",
      "desc-end":
        "modus, möchten Sie vielleicht eine benutzerdefinierte Ablehnungsantwort zurückgeben, wenn kein Kontext gefunden wird.",
      "tooltip-title": "Warum sehe ich das?",
      "tooltip-description":
        "Sie befinden sich im Abfragemodus, der nur Informationen aus Ihren Dokumenten verwendet. Wechseln Sie in den Chat-Modus für flexiblere Gespräche oder klicken Sie hier, um unsere Dokumentation zu besuchen und mehr über Chat-Modi zu erfahren.",
    },
    temperature: {
      title: "LLM-Temperatur",
      "desc-start":
        'Diese Einstellung steuert, wie "kreativ" Ihre LLM-Antworten sein werden.',
      "desc-end":
        "Je höher die Zahl, desto kreativer. Bei einigen Modellen kann dies zu unverständlichen Antworten führen, wenn sie zu hoch eingestellt ist.",
      hint: "Die meisten LLMs haben verschiedene akzeptable Bereiche gültiger Werte. Konsultieren Sie Ihren LLM-Anbieter für diese Informationen.",
    },
  },
  "vector-workspace": {
    identifier: "Vektordatenbank-Identifikator",
    snippets: {
      title: "Maximale Kontext-Snippets",
      description:
        "Diese Einstellung steuert die maximale Anzahl von Kontext-Snippets, die pro Chat oder Abfrage an das LLM gesendet werden.",
      recommend: "Empfohlen: 4",
    },
    doc: {
      title: "Dokumentähnlichkeitsschwelle",
      description:
        "Der minimale Ähnlichkeitswert, der erforderlich ist, damit eine Quelle als relevant für den Chat betrachtet wird. Je höher die Zahl, desto ähnlicher muss die Quelle dem Chat sein.",
      zero: "Keine Einschränkung",
      low: "Niedrig (Ähnlichkeitswert ≥ .25)",
      medium: "Mittel (Ähnlichkeitswert ≥ .50)",
      high: "Hoch (Ähnlichkeitswert ≥ .75)",
    },
    reset: {
      reset: "Vektordatenbank zurücksetzen",
      resetting: "Vektoren werden gelöscht...",
      confirm:
        "Sie sind dabei, die Vektordatenbank dieses Workspace zurückzusetzen. Dies entfernt alle derzeit eingebetteten Vektoreinbettungen.\n\nDie ursprünglichen Quelldateien bleiben unberührt. Diese Aktion ist irreversibel.",
      error: "Die Workspace-Vektordatenbank konnte nicht zurückgesetzt werden!",
      success: "Die Workspace-Vektordatenbank wurde zurückgesetzt!",
    },
  },
  agent: {
    provider: {
      title: "Workspace-Agent LLM-Anbieter",
      description:
        "Der spezifische LLM-Anbieter und das Modell, das für den @agent-Agenten dieses Workspace verwendet wird.",
    },
    mode: {
      chat: {
        title: "Workspace-Agent Chat-Modell",
        description:
          "Das spezifische Chat-Modell, das für den @agent-Agenten dieses Workspace verwendet wird.",
      },
      title: "Workspace-Agent-Modell",
      description:
        "Das spezifische LLM-Modell, das für den @agent-Agenten dieses Workspace verwendet wird.",
      wait: "-- warte auf Modelle --",
    },
    skill: {
      title: "Standard-Agentenfähigkeiten",
      description:
        "Verbessern Sie die natürlichen Fähigkeiten des Standard-Agenten mit diesen vorgefertigten Fähigkeiten. Diese Einrichtung gilt für alle Workspaces.",
      rag: {
        title: "RAG & Langzeitgedächtnis",
        description:
          'Erlauben Sie dem Agenten, Ihre lokalen Dokumente zu nutzen, um eine Abfrage zu beantworten oder bitten Sie den Agenten, Inhalte für den Langzeitabruf zu "merken".',
      },
      view: {
        title: "Dokumente anzeigen & zusammenfassen",
        description:
          "Erlauben Sie dem Agenten, den Inhalt der aktuell eingebetteten Workspace-Dateien aufzulisten und zusammenzufassen.",
      },
      scrape: {
        title: "Websites durchsuchen",
        description:
          "Erlauben Sie dem Agenten, Websites zu besuchen und deren Inhalt zu extrahieren.",
      },
      generate: {
        title: "Diagramme generieren",
        description:
          "Aktivieren Sie den Standard-Agenten, um verschiedene Arten von Diagrammen aus bereitgestellten oder im Chat gegebenen Daten zu generieren.",
      },
      save: {
        title: "Dateien generieren & im Browser speichern",
        description:
          "Aktivieren Sie den Standard-Agenten, um Dateien zu generieren und zu schreiben, die gespeichert und in Ihrem Browser heruntergeladen werden können.",
      },
      web: {
        title: "Live-Websuche und -Browsing",
        "desc-start":
          "Ermöglichen Sie Ihrem Agenten, das Web zu durchsuchen, um Ihre Fragen zu beantworten, indem Sie eine Verbindung zu einem Websuche-Anbieter (SERP) herstellen.",
        "desc-end":
          "Die Websuche während Agentensitzungen funktioniert erst, wenn dies eingerichtet ist.",
      },
    },
    "performance-warning":
      "Die Leistung von LLMs, die keine explizite Unterstützung für das Aufrufen von Tools bieten, hängt stark von den Fähigkeiten und der Genauigkeit des Modells ab. Einige Fähigkeiten können eingeschränkt oder nicht funktionsfähig sein.",
  },
  recorded: {
    title: "Workspace-Chats",
    description:
      "Dies sind alle aufgezeichneten Chats und Nachrichten, die von Benutzern gesendet wurden, geordnet nach ihrem Erstellungsdatum.",
    export: "Exportieren",
    "clear-chats": "Chats löschen",
    "confirm-clear":
      "Möchten Sie wirklich alle Chats löschen?\n\nDiese Aktion kann nicht rückgängig gemacht werden.",
    "export-success": "Chats erfolgreich als {{format}} exportiert.",
    "export-failed": "Export der Chats fehlgeschlagen.",
    "cleared-all": "Alle Chats wurden gelöscht.",
    "previous-page": "Vorherige Seite",
    "next-page": "Nächste Seite",
    table: {
      id: "Id",
      by: "Gesendet von",
      workspace: "Workspace",
      prompt: "Prompt",
      response: "Antwort",
      at: "Gesendet am",
    },
  },
  customization: {
    interface: {
      title: "UI Einstellungen",
      description: "Passen Sie die Benutzeroberfläche von AnythingLLM an.",
    },
    branding: {
      title: "Branding & Whitelabeling",
      description:
        "Individualisieren Sie Ihre AnythingLLM-Instanz durch eigenes Branding.",
    },
    chat: {
      title: "Chat",
      description: "Passen Sie Ihre Chat-Einstellungen für AnythingLLM an.",
      auto_submit: {
        title: "Spracheingaben automatisch senden",
        description:
          "Automatische Übermittlung der Spracheingabe nach einer Sprechpause.",
      },
      auto_speak: {
        title: "Antworten automatisch vorlesen",
        description: "Antworten der KI automatisch vorlesen lassen",
      },
      spellcheck: {
        title: "Rechtschreibprüfung aktivieren",
        description:
          "Aktivieren oder deaktivieren Sie die Rechtschreibprüfung im Chat-Eingabefeld.",
      },
    },
    items: {
      theme: {
        title: "Farbschema",
        description: "Wählen Sie Ihr bevorzugtes Farbschema für die Anwendung.",
      },
      "show-scrollbar": {
        title: "Scrollbar anzeigen",
        description:
          "Aktivieren oder deaktivieren Sie die Scrollbar im Chat-Fenster.",
      },
      "support-email": {
        title: "Support-E-Mail",
        description: "Legen Sie die E-Mail-Adresse für den Kundensupport fest.",
      },
      "app-name": {
        title: "Name",
        description:
          "Geben Sie einen Anwendungsnamen ein, der auf der Login-Seite erscheint.",
      },
      "chat-message-alignment": {
        title: "Nachrichtenanordnung im Chat",
        description:
          "Bestimmen Sie den Ausrichtungsmodus der Chat-Nachrichten.",
      },
      "display-language": {
        title: "Sprache",
        description:
          "Wählen Sie die bevorzugte Sprache für die Benutzeroberfläche.",
      },
      logo: {
        title: "Eigenes Logo",
        description:
          "Laden Sie Ihr eigenes Logo hoch, das auf allen Seiten angezeigt wird.",
        add: "Eigenes Logo hinzufügen",
        recommended: "Empfohlene Größe: 800 x 200",
        remove: "Löschen",
        replace: "Ersetzen",
      },
      "welcome-messages": {
        title: "Willkommensnachrichten",
        description:
          "Individualisieren Sie die angezeigten Willkommensmitteilungen für Ihre Benutzer. Diese Mitteilungen sehen nur Nicht-Administratoren.",
        new: "Neue Nachricht",
        system: "System",
        user: "Benutzer",
        message: "Nachricht",
        assistant: "AnythingLLM Chat-Assistent",
        "double-click": "Zum Bearbeiten doppelklicken",
        save: "Nachrichten speichern",
      },
      "browser-appearance": {
        title: "Browser-Ansicht",
        description:
          "Individualisieren Sie die Ansicht von Browser-Tab und -Titel, während die App geöffnet ist.",
        tab: {
          title: "Titel",
          description:
            "Bestimmen Sie einen individuellen Tab-Titel, wenn die App im Browser geöffnet ist.",
        },
        favicon: {
          title: "Tab-Icon",
          description: "Nutzen Sie ein eigenes Icon für den Tab im Browser.",
        },
      },
      "sidebar-footer": {
        title: "Fußzeilenelemente der Seitenleiste",
        description:
          "Individualisieren Sie die Elemente in der Fußzeile am unteren Ende der Seitenleiste.",
        icon: "Icon",
        link: "Link",
      },
      "render-html": {
        title: "HTML-Code in einem Chat anzeigen",
        description:
          "HTML-Antworten in den Antworten des Assistenten anzeigen.\nDies kann zu einer viel höheren Qualität der Antwort führen, aber auch zu potenziellen Sicherheitsrisiken führen.",
      },
    },
  },
  api: {
    title: "API-Schlüssel",
    description:
      "API-Schlüssel ermöglichen es dem Besitzer, programmatisch auf diese AnythingLLM-Instanz zuzugreifen und sie zu verwalten.",
    link: "Lesen Sie die API-Dokumentation",
    generate: "Neuen API-Schlüssel generieren",
    table: {
      key: "API-Schlüssel",
      by: "Erstellt von",
      created: "Erstellt",
    },
  },
  llm: {
    title: "LLM-Präferenz",
    description:
      "Dies sind die Anmeldeinformationen und Einstellungen für Ihren bevorzugten LLM-Chat- und Einbettungsanbieter. Es ist wichtig, dass diese Schlüssel aktuell und korrekt sind, sonst wird AnythingLLM nicht richtig funktionieren.",
    provider: "LLM-Anbieter",
    providers: {
      azure_openai: {
        azure_service_endpoint: "Azure-Service-Endpoint",
        api_key: "API-Schlüssel",
        chat_deployment_name: "Name der Chat-Deployment",
        chat_model_token_limit: "Chat-Modell Token-Begrenzung",
        model_type: "Art des Modells",
        default: "Standard",
        reasoning: "Reasoning",
        model_type_tooltip:
          'Wenn Ihre Bereitstellung ein Reasoning-Modell verwendet (z. B. o1, o1-mini, o3-mini usw.), setzen Sie dies auf "Reasoning". Andernfalls können Ihre Chat-Anfragen fehlschlagen.',
      },
    },
  },
  transcription: {
    title: "Transkriptionsmodell-Präferenz",
    description:
      "Dies sind die Anmeldeinformationen und Einstellungen für Ihren bevorzugten Transkriptionsmodellanbieter. Es ist wichtig, dass diese Schlüssel aktuell und korrekt sind, sonst werden Mediendateien und Audio nicht transkribiert.",
    provider: "Transkriptionsanbieter",
    "warn-start":
      "Die Verwendung des lokalen Whisper-Modells auf Maschinen mit begrenztem RAM oder CPU kann AnythingLLM bei der Verarbeitung von Mediendateien zum Stillstand bringen.",
    "warn-recommend":
      "Wir empfehlen mindestens 2 GB RAM und das Hochladen von Dateien <10 MB.",
    "warn-end":
      "Das eingebaute Modell wird bei der ersten Verwendung automatisch heruntergeladen.",
  },
  embedding: {
    title: "Einbettungspräferenz",
    "desc-start":
      "Bei der Verwendung eines LLM, das keine native Unterstützung für eine Einbettungs-Engine bietet, müssen Sie möglicherweise zusätzlich Anmeldeinformationen für die Texteinbettung angeben.",
    "desc-end":
      "Einbettung ist der Prozess, Text in Vektoren umzuwandeln. Diese Anmeldeinformationen sind erforderlich, um Ihre Dateien und Prompts in ein Format umzuwandeln, das AnythingLLM zur Verarbeitung verwenden kann.",
    provider: {
      title: "Einbettungsanbieter",
    },
  },
  text: {
    title: "Textsplitting & Chunking-Präferenzen",
    "desc-start":
      "Manchmal möchten Sie vielleicht die Standardmethode ändern, wie neue Dokumente gesplittet und gechunkt werden, bevor sie in Ihre Vektordatenbank eingefügt werden.",
    "desc-end":
      "Sie sollten diese Einstellung nur ändern, wenn Sie verstehen, wie Textsplitting funktioniert und welche Nebenwirkungen es hat.",
    size: {
      title: "Textchunk-Größe",
      description:
        "Dies ist die maximale Länge der Zeichen, die in einem einzelnen Vektor vorhanden sein können.",
      recommend: "Die maximale Länge des Einbettungsmodells beträgt",
    },
    overlap: {
      title: "Textchunk-Überlappung",
      description:
        "Dies ist die maximale Überlappung von Zeichen, die während des Chunkings zwischen zwei benachbarten Textchunks auftritt.",
    },
  },
  // Suche & Retrieval
  vectorSearchMode: {
    title: "Suchmodus",
    default: {
      label: "Standard",
      description:
        "Reine Vektorsuche — schnellste Antwortzeit. Hinweis: Ist global ein anderer Suchmodus als Standard aktiv, folgt dieser Workspace dem globalen Modus.",
    },
    rerank: {
      label: "Genauigkeit optimiert",
      description:
        "Antworten können etwas länger dauern, sind dafür genauer und relevanter (Reranking der Vektor-Treffer).",
    },
    hybrid: {
      label: "Hybrid (Vektor + Stichwort)",
      description:
        "Kombiniert semantische Vektorsuche mit BM25-Stichwortsuche (gewichtete RRF-Fusion). Verbessert Treffer für exakte Begriffe, Namen und Kursnummern.",
    },
    hybrid_rerank: {
      label: "Hybrid + Reranker",
      description:
        "Hybrid-Suche, danach bestimmt ein Reranker die finale Reihenfolge. Höchste Genauigkeit, Antworten können länger dauern. Benötigt einen konfigurierten Reranker.",
    },
  },
  searchRetrieval: {
    title: "Suche & Retrieval",
    description:
      "Konfigurieren Sie, wie Workspace-Suchen vor der Abfrage der Vektordatenbank verbessert werden.",
    queryRewrite: {
      title: "Query Rewriting",
      description:
        "Wenn aktiviert, werden Folgefragen anhand des Chat-Verlaufs in eigenständige Suchanfragen umgeschrieben, was die RAG-Ergebnisse in mehrstufigen Gesprächen verbessert.",
      on: "An — Folgefragen umschreiben (empfohlen)",
      off: "Aus — Anfragen unverändert senden",
    },
    hybrid: {
      title: "Hybride Suche & Reranking",
      description:
        "Konfigurieren Sie die globale Standard-Suchstrategie und einen optionalen externen Reranker. Dies sind Standardwerte — einzelne Workspaces können den Suchmodus überschreiben.",
      mode: {
        title: "Standard-Suchmodus",
        description:
          "Die Suchstrategie, die für Workspaces gilt, die keinen eigenen Modus festlegen. Hinweis: Auf LanceDB 0.15.0 wird beim Keyword-Arm (BM25) kein deutsches Stemming durchgeführt — hybride Suche hilft vor allem bei exakten Token (Kursnummern, Dozentennamen, Daten), nicht bei Wortvarianten wie Kurs/Kurse.",
        default: "Vektor — reine semantische Suche (Standard)",
        rerank: "Rerank — Vektorsuche, danach Reranking der Ergebnisse",
        hybrid: "Hybrid — Vektor- + Keyword-Suche (BM25) kombinieren",
        hybrid_rerank:
          "Hybrid + Rerank — Vektor + Keyword kombinieren, dann Reranking (empfohlen)",
      },
      provider: {
        title: "Reranker-Anbieter",
        description:
          "Das Wire-Format des externen Reranking-Dienstes. Belassen Sie „Nativ“, um den integrierten On-Device-Reranker zu verwenden.",
        native: "Nativ — integrierter On-Device-Reranker",
        cohere: "Cohere-kompatibel (LiteLLM, vLLM, Jina, Infinity, Voyage)",
        tei: "TEI — HuggingFace Text-Embeddings-Inference",
      },
      basePath: {
        title: "Reranker-Basis-URL",
        description:
          "Die Basis-URL Ihres Reranker-Dienstes (z. B. http://localhost:8080). Verwenden Sie in Docker den Dienstnamen (http://vllm-reranker:8000), nicht localhost. /rerank wird angehängt, falls Sie es weglassen.",
      },
      model: {
        title: "Reranker-Modell",
        description: "Der an den Reranker-Dienst übergebene Modellname.",
      },
      apiKey: {
        title: "Reranker-API-Schlüssel",
        description:
          "Optionales Bearer-Token, das an den Reranker-Dienst gesendet wird. Für einen vertrauenswürdigen In-Cluster- oder gemeinsamen Reranker-Container leer lassen.",
        placeholder: "sk-... (leer lassen, falls nicht erforderlich)",
      },
      candidates: {
        title: "Retrieval-Kandidaten",
        description:
          "Wie viele Kandidaten insgesamt an den Reranker gehen (1-500). Auf der GPU sind 100+ unkritisch; der native CPU-Reranker wird bei hohen Werten sehr langsam.",
      },
      advanced: "Erweiterte Einstellungen",
      timeout: {
        title: "Reranker-Timeout (ms)",
        description:
          "Wartezeit auf den Reranker-Dienst, bevor die Anfrage ohne Reranking fortgesetzt wird (500-60000 ms). Betrifft nur den Ausfall-Fall, nicht den Normalbetrieb.",
      },
      weight: {
        title: "Hybrid-Vektorgewicht (Alpha)",
        description:
          "Gewicht für den Vektor-Arm in der RRF-Fusion (0-1). Höher bevorzugt semantische Suche; niedriger bevorzugt Keyword-Suche. Wirkt als echtes Ranking nur im Hybrid-Modus (ohne Reranker); mit Reranker ordnet es lediglich den Degradations-Fallback.",
      },
      armSplit: {
        title: "Nominierungs-Aufteilung (Vektor-Anteil)",
        description:
          "Wie das Kandidaten-Budget im Hybrid+Rerank-Modus auf die beiden Arme verteilt wird (0.1-0.9). 0.5 = neutrale Hälften; höher bei semantisch geprägten Inhalten, niedriger bei Stichwort-Lastigkeit. Gewichtet keine Ergebnisse — der Reranker bewertet alle Nominierten rein nach Relevanz.",
      },
      instruction: {
        title: "Reranker-Anweisung",
        description:
          "Optionale Anweisung, die der Anfrage für instruktionsgesteuerte Reranker vorangestellt wird. Platzhalter: {date} = heutiges Datum mit Wochentag (z. B. „Dienstag, 22.09.2026“), {datetime} wie im System-Prompt — nötig, damit der Reranker relative Zeitangaben („nächste Woche“, „Ende Oktober“) einordnen kann.",
        placeholder:
          "z. B. Heute ist {date}. Relevant ist nur ein Kurs, der Thema, Ort, Zeitraum und Tageszeit der Anfrage erfüllt.",
      },
    },
    trace: {
      title: "Such-Diagnose (Trace)",
      description:
        "Schreibt pro Suchanfrage vollständige Metriken (beide Such-Arme, RRF-Fusion, Reranker-Latenz und Rang-Verschiebungen) als JSONL nach storage/search-traces/. Dokumente nur als ID/Titel/Scores. „Inkl. Fragetext“ nur auf Test-Containern verwenden.",
      off: "Aus (Standard)",
      on: "An (ohne Fragetext)",
      full: "An, inkl. Fragetext (nur Test!)",
    },
    metadataFilters: {
      title: "Kursdaten-Filter (Zeit, Preis, Status, Format, Ort)",
      description:
        "Wirkt automatisch nur in Workspaces, deren Dokumente Kursmetadaten aus dem Kufer-Kursfeed tragen. Dort erkennt ein kurzer KI-Aufruf (ca. 0,3 s, parallel zur Suche) Bedingungen wie „dieses Quartal“, „unter 50 €“ oder „nur online“ und filtert die Suche vor. In allen anderen Workspaces passiert nichts. Die Ortsliste pflegt die Pipeline automatisch.",
      active: "Aktiv",
      workspace: "Workspace „{{name}}“: {{entries}} Kurseinträge mit Metadaten",
      locations: "Ortsliste: {{count}} Orte",
      stats:
        "Letzte 24 h (seit Neustart): {{count}} Anfragen · Median {{median}} · {{timeouts}} Zeitüberschreitungen · {{errors}} Fehler",
      inactive: "Nicht aktiv — kein Workspace mit Kursmetadaten.",
      disabled: "Vom Betreiber abgeschaltet.",
      unavailable: "Status nicht abrufbar.",
    },
  },

  vector: {
    title: "Vektordatenbank",
    description:
      "Dies sind die Anmeldeinformationen und Einstellungen für die Funktionsweise Ihrer AnythingLLM-Instanz. Es ist wichtig, dass diese Schlüssel aktuell und korrekt sind.",
    provider: {
      title: "Vektordatenbankanbieter",
      description: "Für LanceDB ist keine Konfiguration erforderlich.",
    },
  },
  embeddable: {
    title: "Einbettbare Chat-Widgets",
    description:
      "Einbettbare Chat-Widgets sind öffentlich zugängliche Chat-Schnittstellen, die an einen einzelnen Workspace gebunden sind. Diese ermöglichen es Ihnen, Workspaces zu erstellen, die Sie dann weltweit veröffentlichen können.",
    create: "Einbettung erstellen",
    table: {
      workspace: "Workspace",
      chats: "Gesendete Chats",
      active: "Aktive Domains",
      created: "Erstellt",
    },
  },
  "embed-analytics": {
    title: "Konversationen",
    "load-error": "Fehler beim Laden der Konversationsdaten.",
    loading: "Laden …",
    "no-value": "k. A.",
    "all-time": "Gesamt",
    "statistics-title": "STATISTIKEN",
    stats: {
      "total-chats": "KI Nachrichten",
      conversations: "Konversationen",
      "words-prompt": "Wortanzahl Anfragen",
      "avg-per-conv": "Ø pro Konversation",
      "conversations-label": "Konversationen",
      "conversations-desc": "Gesamtzahl aller Konversationen",
      "messages-label": "Nachrichten",
      "messages-desc": "Gesamtzahl aller Chat-Nachrichten",
      "avg-messages-label": "Ø Nachrichten",
      "avg-messages-desc": "Durchschnittliche Nachrichten pro Konversation",
      "avg-words-prompt-label": "Ø Wörter/Anfrage",
      "avg-words-prompt-desc": "Durchschnittliche Wortanzahl pro User-Anfrage",
      "avg-words-response-label": "Ø Wörter/Antwort",
      "avg-words-response-desc": "Durchschnittliche Wortanzahl pro AI-Antwort",
      "max-words-prompt-label": "Max Wörter (Anfrage)",
      "max-words-prompt-desc": "Längste User-Anfrage (Outlier-Indikator)",
      "show-technical": "Technische Details anzeigen",
      "technical-note":
        "Berechnet aus den noch vorhandenen Konversationsinhalten im gewählten Zeitraum, ohne gelöschte und vom Besucher geleerte Nachrichten. Die Kennzahlen oben zählen dagegen jede Nachricht.",
      "feedback-positive-label": "Positiv",
      "feedback-positive-desc": "Positiv bewertete Antworten",
      "feedback-negative-label": "Negativ",
      "feedback-negative-desc": "Negativ bewertete Antworten",
      "feedback-satisfaction-label": "Zufriedenheit",
      "feedback-satisfaction-desc": "Anteil positiver Bewertungen",
      "feedback-none": "Keine Bewertungen vorhanden",
    },
    "conversations-title": "KONVERSATIONEN",
    "conversation-number": "Konversation #{{id}}",
    messages: "Nachrichten",
    "no-conversations": "Keine Konversationen vorhanden.",
    "session-copied": "Session ID kopiert!",
    "retention-notice":
      "DSGVO-Datenlöschung aktiv: Aufbewahrung {{days}} Tage, Chats verfallen am {{expiryDate}}",
    "select-embed": "Widget wählen",
    "embed-label": {
      unnamed: "Widget {{id}}",
      suffix: "· Widget {{id}}",
    },
    "retention-line_one":
      "Konversationsinhalte werden nach {{count}} Tag gelöscht. Die Zählwerte bleiben erhalten.",
    "retention-line_other":
      "Konversationsinhalte werden nach {{count}} Tagen gelöscht. Die Zählwerte bleiben erhalten.",
    "widget-label": "Widget",
    "widget-not-found":
      "Dieses Widget wurde nicht gefunden, oder Sie haben keinen Zugriff darauf.",
    "no-widget": {
      title: "Noch kein Widget vorhanden",
      description:
        "Sobald unter „Widgets“ ein Widget angelegt und eingebunden ist, erscheinen hier seine Konversationen.",
      link: "Zu den Widgets",
    },
    kpi: {
      "aria-label": "Kennzahlen im gewählten Zeitraum",
      messages: "Nachrichten",
      conversations: "Konversationen",
      "avg-per": {
        hour: "Ø {{value}} pro Stunde",
        day: "Ø {{value}} pro Tag",
        week: "Ø {{value}} pro Woche",
        month: "Ø {{value}} pro Monat",
      },
      "avg-per-conversation": "Ø {{value}} Nachrichten je Konversation",
      "no-ratings": "Keine Bewertungen",
      "show-negative": "Betroffene Konversationen anzeigen",
      "conversations-hint":
        "Im Zeitraum begonnene Konversationen. Die Liste unten zeigt nur Konversationen, deren Inhalte noch vorhanden sind. Die Zahlen können sich deshalb unterscheiden.",
      ratings: "Bewertungen",
      "rated-share": "{{value}} % der Antworten bewertet",
      "positive-count": "{{value}} positiv",
      "negative-count": "{{value}} negativ",
      "negative-action":
        "{{value}} negativ: Betroffene Konversationen anzeigen",
      "positive-action":
        "{{value}} positiv: Betroffene Konversationen anzeigen",
      satisfaction: "Zufriedenheit",
      "satisfaction-value": "{{value}} %",
      "satisfaction-of": "{{positive}} von {{total}} Bewertungen positiv",
      "few-ratings": "Zu wenige Bewertungen ({{count}})",
    },
    compare: {
      toggle: "Vorzeitraum vergleichen",
      legend: {
        label: "Legende",
        current: "Gewählter Zeitraum",
        previous: "Vorzeitraum",
      },
      range: "{{from}}–{{to}}",
      change: "{{change}} % ggü. Vorzeitraum ({{previous}})",
      "change-points_one": "{{change}} Punkt ggü. Vorzeitraum ({{previous}} %)",
      "change-points_other":
        "{{change}} Punkte ggü. Vorzeitraum ({{previous}} %)",
      "previous-value": "Vorzeitraum: {{value}}",
      "previous-bucket": "Vorzeitraum: {{period}} · {{value}}",
      "previous-range": "Vorzeitraum: {{range}}",
      "change-range": "Veränderung gegenüber dem Vorzeitraum {{range}}.",
      running:
        "Der gewählte Zeitraum läuft noch. Die Veränderung ist vorläufig.",
      unavailable: "Kein Vergleich verfügbar",
      "unavailable-since":
        "Kein Vergleich verfügbar: Der Vorzeitraum beginnt vor dem {{date}}, dem ersten Tag mit Zählwerten.",
      "unavailable-no-counts":
        "Kein Vergleich verfügbar: Für den Vorzeitraum liegen keine Zählwerte vor.",
      summary:
        "Vorzeitraum {{range}} als gepunktete Linie: Summe {{total}}, höchster Wert {{max}}.",
      table: {
        messages: "Nachrichten (Vorzeitraum)",
        conversations: "Konversationen (Vorzeitraum)",
        period: "Abschnitt im Vorzeitraum",
      },
    },
    chart: {
      metric: {
        messages: "Nachrichten",
        conversations: "Konversationen",
      },
      "metric-switch": "Dargestellte Größe",
      per: {
        hour: "pro Stunde",
        day: "pro Tag",
        week: "pro Woche",
        month: "pro Monat",
      },
      "as-table": "Als Tabelle",
      "counts-since": "Zählwerte liegen ab {{date}} vor",
      summary:
        "Säulendiagramm: {{metric}} {{per}}, {{from}} bis {{to}}. Summe {{total}}, höchster Wert {{max}}.",
      "keyboard-hint": "Mit den Pfeiltasten wechseln Sie zwischen den Säulen.",
      "filter-hint":
        "Die Eingabetaste zeigt in der Liste nur die Konversationen dieses Abschnitts.",
      tooltip: "{{period}} · {{value}}",
      value: {
        messages_one: "{{formatted}} Nachricht",
        messages_other: "{{formatted}} Nachrichten",
        conversations_one: "{{formatted}} Konversation",
        conversations_other: "{{formatted}} Konversationen",
      },
      period: {
        hour: "{{day}}, {{from}}–{{to}} Uhr",
        week: "KW {{week}}",
        "week-range": "{{period}} ({{start}}–{{end}})",
        "partial-from": "{{period}}, ab {{start}}",
        "partial-until": "{{period}}, bis {{end}}",
        "partial-between": "{{period}}, {{start}} bis {{end}}",
      },
      tick: {
        hour: "{{hour}} Uhr",
      },
      empty: {
        range: "Keine Nachrichten im gewählten Zeitraum",
        conversations:
          "Im gewählten Zeitraum wurde keine Konversation begonnen",
        widget:
          "Für dieses Widget wurden noch keine Nachrichten gezählt. Ob es eingebunden und aktiv ist, sehen Sie unter „Widgets“.",
        "widget-link": "Zu den Widgets",
        error: "Die Zählwerte konnten nicht geladen werden.",
      },
      table: {
        caption: "Nachrichten und Konversationen {{per}}",
        period: "Zeitabschnitt",
        messages: "Nachrichten",
        conversations: "Konversationen",
        total: "Summe",
      },
    },
    "weekday-hour": {
      title: "Wann schreiben Ihre Besucher?",
      subtitle: "Nachrichten nach Wochentag und Uhrzeit, {{from}}–{{to}}",
      summary:
        "Raster mit 7 Wochentagen und 24 Stunden: Nachrichten nach Wochentag und Uhrzeit, {{from}} bis {{to}}. Summe {{total}}, höchster Wert {{max}} ({{peak}}).",
      "keyboard-hint": "Mit den Pfeiltasten wechseln Sie zwischen den Feldern.",
      hours: "{{from}}–{{to}} Uhr",
      "hour-tick": "{{hour}} Uhr",
      slot: "{{weekday}}, {{hours}}",
      tooltip: "{{slot}}: {{value}}",
      peak: {
        label: "Stärkster Zeitabschnitt",
        "tie-slot": "{{value}} · gleichauf mit {{slot}}",
        "tie-count_one":
          "{{value}} · gleichauf mit {{count}} weiteren Zeitabschnitt",
        "tie-count_other":
          "{{value}} · gleichauf mit {{count}} weiteren Zeitabschnitten",
      },
      outside: {
        label: "Außerhalb von {{from}}–{{to}}, {{hours}}",
        value: "{{percent}} % der Nachrichten",
        note: "Feiertage zählen als normale Wochentage.",
      },
      legend: {
        label: "Legende: Nachrichten je Feld",
        less: "weniger",
        more: "mehr",
        range: "{{from}}–{{to}}",
        unused: "k. A.",
      },
      hint: {
        "short-range":
          "Für diese Ansicht bitte mindestens {{days}} Tage wählen",
        "few-messages":
          "Zu wenige Nachrichten für ein verlässliches Muster (mindestens {{messages}})",
      },
      table: {
        caption: "Nachrichten nach Wochentag und Uhrzeit",
        weekday: "Wochentag",
        hours: "Stunde ab … Uhr",
        total: "Summe",
      },
    },
    list: {
      title: "Konversationen",
      jump_one: "{{formatted}} Konversation ansehen",
      jump_other: "{{formatted}} Konversationen ansehen",
      "jump-pending": "Konversationen ansehen",
      "to-overview": "Zur Übersicht",
      "jump-negative_one":
        "{{formatted}} negativ bewertete Konversation ansehen",
      "jump-negative_other":
        "{{formatted}} negativ bewertete Konversationen ansehen",
      "jump-positive_one":
        "{{formatted}} positiv bewertete Konversation ansehen",
      "jump-positive_other":
        "{{formatted}} positiv bewertete Konversationen ansehen",
      "jump-bucket_one": "{{formatted}} Konversation aus „{{period}}“ ansehen",
      "jump-bucket_other":
        "{{formatted}} Konversationen aus „{{period}}“ ansehen",
      "jump-filtered_one": "{{formatted}} gefilterte Konversation ansehen",
      "jump-filtered_other": "{{formatted}} gefilterte Konversationen ansehen",
      viewable_one: "{{formatted}} einsehbar",
      viewable_other: "{{formatted}} einsehbar",
      "viewable-of_one": "{{formatted}} von {{total}} einsehbar",
      "viewable-of_other": "{{formatted}} von {{total}} einsehbar",
      "viewable-hint":
        "Konversationen, deren Inhalte noch vorhanden und nicht vom Besucher geleert sind. Die Kennzahl „Konversationen“ zählt dagegen alle im Zeitraum begonnenen.",
      "only-bucket": "Nur {{period}}",
      "clear-bucket": "Filter „{{period}}“ aufheben",
      "only-feedback": "Filter: {{filter}}",
      "clear-feedback": "Filter „{{filter}}“ aufheben",
      "deleted-hint":
        "Ältere Inhalte wurden gemäß Aufbewahrungsfrist gelöscht.",
      // Fixliste 6, N1: gezählt (Zählerbuch) vs. einsehbar (gespeicherte
      // Inhalte), nur ohne Filter
      "content-gap_one":
        "{{counted}} Konversation gezählt, {{viewable}} davon einsehbar. Inhalte können gelöscht worden sein (Aufbewahrungsfrist, vom Besucher geleert oder hier gelöscht). Die Kennzahlen zählen weiter.",
      "content-gap_other":
        "{{counted}} Konversationen gezählt, {{viewable}} davon einsehbar. Inhalte können gelöscht worden sein (Aufbewahrungsfrist, vom Besucher geleert oder hier gelöscht). Die Kennzahlen zählen weiter.",
    },
    // KIE-538
    export: {
      button: "Exportieren",
      "menu-label": "Exportformat",
      csv: "CSV (für Excel)",
      json: "JSON",
      hint: "Exportiert die Konversationen der aktuellen Auswahl (Widget, Zeitraum und Filter).",
      running: "Export läuft …",
      success: "Export gespeichert: {{filename}}",
      error: "Der Export ist fehlgeschlagen. Bitte versuchen Sie es erneut.",
      "too-many":
        "Zu viele Treffer für den Export: höchstens {{max}} Konversationen. Bitte grenzen Sie Suche, Filter oder Zeitraum ein.",
    },
    delete: {
      conversation: "Konversation löschen",
      visitor: "Alle Konversationen dieses Besuchers löschen",
      "first-question": "Erste Frage",
      "confirm-title": "Konversation löschen?",
      "confirm-count_one":
        "Die Konversation mit {{formatted}} Nachricht wird endgültig gelöscht.",
      "confirm-count_other":
        "Die Konversation mit {{formatted}} Nachrichten wird endgültig gelöscht.",
      "confirm-note":
        "Das lässt sich nicht rückgängig machen. Kennzahlen, Diagramm und Kontingent bleiben unverändert.",
      "confirm-unknown": "Die Konversation wird endgültig gelöscht.",
      "visitor-title": "Alle Konversationen dieses Besuchers löschen?",
      "visitor-count_one":
        "Aus demselben Browser stammt in diesem Widget {{conversations}} Konversation mit {{messages}} Nachrichten. Sie wird endgültig gelöscht.",
      "visitor-count_other":
        "Aus demselben Browser stammen in diesem Widget {{conversations}} Konversationen mit zusammen {{messages}} Nachrichten. Alle werden endgültig gelöscht.",
      "visitor-changed":
        "Der Stand hat sich inzwischen geändert. Es wurde nichts gelöscht. Bitte prüfen Sie die neuen Zahlen und bestätigen Sie erneut.",
      "visitor-note":
        "Dazu gehören auch Konversationen, die der Besucher im Widget selbst geleert hat und die in dieser Liste nicht mehr erscheinen. Konversationen aus anderen Browsern bleiben erhalten.",
      confirm: "Endgültig löschen",
      cancel: "Abbrechen",
      deleting: "Wird gelöscht …",
      success_one: "Konversation gelöscht ({{formatted}} Nachricht).",
      success_other: "Konversation gelöscht ({{formatted}} Nachrichten).",
      "visitor-success_one":
        "{{conversations}} Konversation gelöscht ({{messages}} Nachrichten).",
      "visitor-success_other":
        "{{conversations}} Konversationen gelöscht ({{messages}} Nachrichten).",
      error: "Die Konversation konnte nicht gelöscht werden.",
      gone: "Diese Konversation gibt es nicht mehr. Sie wurde inzwischen gelöscht. Die Liste zeigt jetzt den aktuellen Stand.",
      busy: "Die Datenbank war gerade ausgelastet. Es wurde nichts gelöscht. Bitte bestätigen Sie in einigen Sekunden erneut.",
      timeout:
        "Der Server hat nicht rechtzeitig geantwortet. Bitte prüfen Sie in einigen Sekunden in der Liste, ob die Konversation noch da ist, und löschen Sie sie bei Bedarf erneut.",
    },
    conversations: {
      "only-negative": "Negativ bewertet",
      "only-negative-short": "Negativ",
      "only-negative-hint":
        "Nur Konversationen mit negativ bewerteter Antwort anzeigen",
      "no-negative": "Keine Konversationen mit negativer Bewertung.",
      "negative-count_one": "{{count}} negative Bewertung",
      "negative-count_other": "{{count}} negative Bewertungen",
      "only-positive": "Positiv bewertet",
      "only-positive-short": "Positiv",
      "only-positive-hint":
        "Nur Konversationen mit positiv bewerteter Antwort anzeigen",
      "no-positive": "Keine Konversationen mit positiver Bewertung.",
      "positive-count_one": "{{count}} positive Bewertung",
      "positive-count_other": "{{count}} positive Bewertungen",
      "no-preview": "Keine Vorschau verfügbar",
      "no-messages": "Keine Nachrichten gefunden",
    },
    // Konversationen-Ansicht: kompakte Liste, Seitenpanel, Suche
    rows: {
      today: "Heute · {{date}}",
      yesterday: "Gestern · {{date}}",
      questions_one: "{{formatted}} Frage",
      questions_other: "{{formatted}} Fragen",
      started: "begonnen am {{date}}",
      reason: "Grund: {{reason}}",
      "load-more": "Weitere Konversationen laden",
      "loading-more": "Wird geladen …",
      "load-more-failed":
        "Weitere Konversationen konnten nicht geladen werden.",
      all: "Alle",
      "all-hint": "Alle Konversationen anzeigen",
      "filter-group": "Nach Bewertung filtern",
      new: "Neu",
      "new-hint": "Letzte Nachricht vor weniger als 4 Stunden",
    },
    search: {
      placeholder: "Fragen & Antworten suchen",
      label: "In Fragen, Antworten und Bewertungen suchen",
      mark: "Suche: {{term}}",
      clear: "Suche „{{term}}“ aufheben",
      empty: "Keine Konversationen mit „{{term}}“ im gewählten Zeitraum",
      jump_one: "{{formatted}} Konversation mit „{{term}}“ ansehen",
      jump_other: "{{formatted}} Konversationen mit „{{term}}“ ansehen",
      "link-too-long":
        "Der Suchbegriff aus dem Link war länger als {{max}} Zeichen und wurde gekürzt.",
      "link-invalid":
        "Der Suchbegriff aus dem Link enthielt ungültige Zeichen und wurde verworfen.",
      quoted: "„{{text}}“",
      "empty-filtered":
        "Keine Konversationen mit „{{term}}“ und Filter {{filters}} im gewählten Zeitraum",
      "clear-input": "Suchfeld leeren",
    },
    panel: {
      label: "Ausgewählte Konversation",
      back: "Konversationen",
      previous: "Vorherige Konversation",
      next: "Nächste Konversation",
      more: "Weitere Aktionen",
      close: "Konversation schließen",
      "copy-id": "Kennung kopieren",
      "id-copied": "Kennung kopiert",
      "copy-link": "Link kopieren",
      "link-copied": "Link kopiert",
      id: "ID {{id}}",
      visitor: "Besucher · {{time}}",
      positive: "Positiv bewertet",
      negative: "Negativ bewertet",
      "positive-count_one": "{{formatted}} positiv bewertet",
      "positive-count_other": "{{formatted}} positiv bewertet",
      "negative-count_one": "{{formatted}} negativ bewertet",
      "negative-count_other": "{{formatted}} negativ bewertet",
      time: "{{time}} Uhr",
      span: "{{from}}–{{to}} Uhr",
      "span-days": "{{from}} bis {{to}} Uhr",
      // Tooltip der Zeitangabe im Kopf (Beginn und letzte Nachricht)
      "span-full": "{{from}} bis {{to}}",
      outside: "Diese Konversation liegt außerhalb des gewählten Zeitraums",
      "not-found":
        "Diese Konversation wurde nicht gefunden, oder Sie haben keinen Zugriff darauf.",
      "load-error": "Die Konversation konnte nicht geladen werden.",
      retry: "Erneut versuchen",
      "hidden-hit":
        "„{{term}}“ steht in dieser Konversation nur in Link-Adressen, im Quelltext oder in ausgeblendeten Gedanken einer Antwort.",
      "not-in-list":
        "Diese Konversation steht nicht in der geladenen Liste. Vorherige und nächste sind nicht verfügbar.",
      "not-loaded":
        "Die Liste konnte nicht weiter geladen werden. Vorherige und nächste sind nicht verfügbar.",
      "next-not-loaded":
        "Die nächste Konversation konnte nicht geladen werden. Bitte erneut versuchen.",
      "quote-open": "„",
      "quote-close": "“",
      "jump-negative": "Zur nächsten negativ bewerteten Antwort springen",
      "jump-positive": "Zur nächsten positiv bewerteten Antwort springen",
      empty: "Keine Konversation gewählt",
    },
  },
  "embed-row": {
    code: "Code",
    disable: "Deaktivieren",
    enable: "Aktivieren",
    "clear-chats": "Chats löschen",
    "clear-chats-hint": "Alle Chats dieser Einbettung löschen (DSGVO)",
    delete: "Löschen",
    disabled: "Einbettung wurde deaktiviert.",
    enabled: "Einbettung ist aktiv.",
    deleted: "Einbettung wurde aus dem System gelöscht.",
    "chats-cleared": "{{count}} Chat(s) erfolgreich gelöscht.",
    "no-chats": "Keine Chats zum Löschen vorhanden.",
    "all-domains": "alle",
    "confirm-disable":
      "Möchten Sie diese Einbettung wirklich deaktivieren?\n\nNach der Deaktivierung wird der Chatbot auf Ihrer Webseite ausgeblendet.",
    "confirm-delete":
      "Möchten Sie diese Einbettung wirklich löschen?\n\nNach dem Löschen wird der Chatbot auf Ihrer Webseite nicht mehr funktionieren.\n\nDiese Aktion kann nicht rückgängig gemacht werden.",
    "confirm-clear-chats":
      "Möchten Sie wirklich alle {{count}} Chat(s) dieser Einbettung löschen?\n\nDiese Aktion kann nicht rückgängig gemacht werden.",
  },
  "embed-modal": {
    "update-title": "Einbettung aktualisieren",
    "create-title": "Neue Einbettung für Workspace erstellen",
    "update-success": "Einbettung erfolgreich aktualisiert.",
    "no-chats": "Keine Chats zum Löschen vorhanden.",
    "confirm-clear-chats":
      "Möchten Sie wirklich alle {{count}} Chat(s) dieser Einbettung löschen?\n\nDiese Aktion kann nicht rückgängig gemacht werden.",
    "chats-cleared": "{{count}} Chat(s) erfolgreich gelöscht.",
    "clear-error": "Fehler beim Löschen der Chats.",
    "clear-chats-hint": "Manuelle Löschung aller Chats dieser Einbettung.",
    "clear-chats-button": "{{count}} Chat(s) löschen",
    cancel: "Abbrechen",
    "update-button": "Einbettung aktualisieren",
    "create-button": "Einbettung erstellen",
    workspace: {
      label: "Workspace",
      hint: "Dies ist der Workspace, auf dem Ihr Chatfenster basieren wird. Alle Standardeinstellungen werden vom Workspace übernommen, sofern sie nicht durch diese Konfiguration überschrieben werden.",
    },
    "chat-mode": {
      label: "Erlaubte Chat-Methode",
      hint: "Legen Sie fest, wie Ihr Chatbot arbeiten soll. Query bedeutet, dass er nur antwortet, wenn ein Dokument bei der Beantwortung der Anfrage hilft. Chat öffnet den Chat auch für allgemeine Fragen und kann völlig unabhängige Anfragen zu Ihrem Workspace beantworten.",
      chat: "Chat: Auf alle Fragen antworten, unabhängig vom Kontext",
      query:
        "Query: Nur auf Chats antworten, die sich auf Dokumente im Workspace beziehen",
    },
    domains: {
      label: "Anfragen von Domains einschränken",
      hint: "Dieser Filter blockiert alle Anfragen, die von einer anderen Domain als der unten aufgeführten Liste kommen. Wenn Sie dies leer lassen, kann jeder Ihre Einbettung auf jeder Website verwenden.",
      placeholder: "https://meineseite.de, https://anythingllm.com",
    },
    // widget-grenzen-kontakt (§11 E3): gezählt je Kalendertag, nicht über
    // 24 Stunden; den Nachrichtenverlauf sieht nur ein admin
    "max-chats-day": {
      label: "Fragen aller Besucher je Tag",
      hint: "So viele Fragen beantwortet der Chatbot an einem Kalendertag insgesamt. 0 oder leer: unbegrenzt.",
    },
    "max-chats-session": {
      label: "Fragen je Besucher und Tag",
      hint: "So viele Fragen kann ein Besucher an einem Kalendertag stellen. Empfohlen: mindestens 10. 0 oder leer: unbegrenzt.",
    },
    "message-limit": {
      label: "Nachrichtenverlauf für das Modell",
      hint: "Frühere Nachrichten, die das Modell als Zusammenhang erhält. Standard und getesteter Wert: 2. Höhere Werte führen zu mehr falschen Antworten.",
    },
    "chat-retention": {
      label: "Chat-Aufbewahrungsfrist (DSGVO)",
      hint: "Automatische Löschung nach Ablauf der Frist. Standard ist unbegrenzte Aufbewahrung.",
      never: "Unbegrenzt",
      days: "Tage",
    },
    "model-override": {
      label: "Dynamische Modellnutzung aktivieren",
      hint: "Erlauben Sie die Einstellung des bevorzugten LLM-Modells, um die Workspace-Standardeinstellung zu überschreiben.",
    },
    "temperature-override": {
      label: "Dynamische LLM-Temperatur aktivieren",
      hint: "Erlauben Sie die Einstellung der LLM-Temperatur, um die Workspace-Standardeinstellung zu überschreiben.",
    },
    "prompt-override": {
      label: "Prompt-Überschreibung aktivieren",
      hint: "Erlauben Sie die Einstellung des System-Prompts, um die Workspace-Standardeinstellung zu überschreiben.",
    },
    "script-info":
      // &lt;script&gt; escaped: der Text wird per dangerouslySetInnerHTML gerendert —
      // ein rohes <script> würde als echtes Script-Element geparst und der Rest
      // des Satzes verschluckt.
      "Nach dem Erstellen einer Einbettung erhalten Sie einen Link, den Sie mit einem einfachen &lt;script&gt;-Tag auf Ihrer Website veröffentlichen können.",
  },
  "code-snippet-modal": {
    title: "Einbettungscode kopieren",
    close: "Schließen",
    copied: "Snippet in Zwischenablage kopiert!",
    "script-comment":
      "Fügen Sie dieses Script-Tag in den <head> oder <body> Ihrer Website ein.",
    "copy-failed": "Kopieren nicht möglich. Bitte manuell markieren.",
    "inline-tag": {
      label: "Optional: Darstellung „In der Seite“",
      "label-inline": "Darstellung „In der Seite“",
      hint: "Ist unter „Erscheinungsbild → Aussehen → Darstellung“ „In der Seite“ gewählt, fügen Sie diesen Platzhalter dort in Ihre Seite ein, wo die Eingabeleiste erscheinen soll. Fehlt der Platzhalter auf einer Seite, erscheint dort automatisch das Chatfenster. Das Skript oben bleibt unverändert.",
      copied: "Platzhalter kopiert.",
    },
    "script-tag": {
      label: "HTML Script Tag Einbettungscode",
      hint: "Betten Sie Ihr Chat-Widget als Helpdesk-Chat in der Ecke Ihrer Website ein.",
      "settings-hint":
        "Aussehen und Texte stellen Sie unter „Erscheinungsbild“ ein. Dort zeigt der Reiter „Einbau“ den fertigen Code, weitere data-Attribute sind nicht nötig.",
    },
  },
  // Design Center, Reiter „Einbau“ bei „In der Seite“: Warnblock beim
  // Platzhalter (Fixliste 7.22-rc19 F70, Text vom Nutzer am 21.10.2026
  // freigegeben). {{code}} = der Platzhalter-Schnipsel als Code.
  "embed-appearance": {
    "inline-link-warning": {
      title: "Platzhalter nicht in verlinkte Bereiche setzen",
      placement:
        "Setzen Sie {{code}} in einen normalen Inhaltsbereich Ihrer Seite. Liegt der Platzhalter in einem verlinkten Block, kann die Eingabeleiste nicht zuverlässig geöffnet werden. Ein Klick öffnet dann die verlinkte Seite. Verlinkte Blöcke sind zum Beispiel eine verlinkte Karte, ein Teaser, ein Button oder ein Abschnitt mit Link-Einstellung im Seiten-Builder.",
      check:
        "Prüfen Sie in Ihrem Seiten-Builder, ob der Block oder die Spalte eine Link-Einstellung hat.",
      right: "Richtig:",
      wrong: "Falsch:",
      icon: "Warnung",
    },
  },
  "chat-row": {
    "view-thoughts": "Gedanken anzeigen",
  },
  event: {
    title: "Ereignisprotokolle",
    description:
      "Sehen Sie alle Aktionen und Ereignisse, die auf dieser Instanz zur Überwachung stattfinden.",
    clear: "Ereignisprotokolle löschen",
    table: {
      type: "Ereignistyp",
      user: "Benutzer",
      occurred: "Aufgetreten am",
    },
  },
  privacy: {
    title: "Datenschutz & Datenverarbeitung",
    description:
      "Dies ist Ihre Konfiguration dafür, wie verbundene Drittanbieter und AnythingLLM Ihre Daten behandeln.",
    llm: "LLM-Auswahl",
    embedding: "Einbettungspräferenz",
    vector: "Vektordatenbank",
    anonymous: "Anonyme Telemetrie aktiviert",
  },
  connectors: {
    "search-placeholder": "Datenverbindungen durchsuchen",
    "no-connectors": "Keine Datenverbindungen gefunden.",
    obsidian: {
      name: "Obsidian",
      description: "Mit einem Klick Obsidian-Vault importieren.",
      vault_location: "Ort des Vaults",
      vault_description:
        "Ordner des Obsidian-Vaults auswählen, um sämtliche Notizen inkl. Verknüpfungen zu importieren.",
      selected_files: "{{count}} Markdown-Dateien gefunden",
      importing: "Vault wird importiert...",
      import_vault: "Vault importieren",
      processing_time: "Dies kann je nach Größe Ihres Vaults etwas dauern",
      vault_warning:
        "Bitte schließen Sie Ihr Obsidian-Vault, um mögliche Konflikte zu vermeiden.",
    },
    github: {
      name: "GitHub Repository",
      description:
        "Importieren Sie ein öffentliches oder privates GitHub-Repository mit einem einzigen Klick.",
      URL: "GitHub Repo URL",
      URL_explained: "URL des GitHub-Repositories, das Sie sammeln möchten.",
      token: "GitHub Zugriffstoken",
      optional: "optional",
      token_explained: "Zugriffstoken um Ratenlimits zu vermeiden.",
      token_explained_start: "Ohne einen ",
      token_explained_link1: "persönlichen Zugriffstoken",
      token_explained_middle:
        " kann die GitHub-API aufgrund von Ratenlimits die Anzahl der abrufbaren Dateien einschränken. Sie können ",
      token_explained_link2: "einen temporären Zugriffstoken erstellen",
      token_explained_end: ", um dieses Problem zu vermeiden.",
      ignores: "Datei-Ausschlüsse",
      git_ignore:
        "Liste im .gitignore-Format, um bestimmte Dateien während der Sammlung zu ignorieren. Drücken Sie Enter nach jedem Eintrag, den Sie speichern möchten.",
      task_explained:
        "Sobald der Vorgang abgeschlossen ist, sind alle Dateien im Dokumenten-Picker zur Einbettung in Workspaces verfügbar.",
      branch: "Branch, von dem Sie Dateien sammeln möchten.",
      branch_loading: "-- lade verfügbare Branches --",
      branch_explained: "Branch, von dem Sie Dateien sammeln möchten.",
      token_information:
        "Ohne Angabe des <b>GitHub Zugriffstokens</b> kann dieser Datenkonnektor aufgrund der öffentlichen API-Ratenlimits von GitHub nur die <b>Top-Level</b>-Dateien des Repositories sammeln.",
      token_personal:
        "Holen Sie sich hier einen kostenlosen persönlichen Zugriffstoken mit einem GitHub-Konto.",
    },
    gitlab: {
      name: "GitLab Repository",
      description:
        "Importieren Sie ein öffentliches oder privates GitLab-Repository mit einem einzigen Klick.",
      URL: "GitLab Repo URL",
      URL_explained: "URL des GitLab-Repositories, das Sie sammeln möchten.",
      token: "GitLab Zugriffstoken",
      optional: "optional",
      token_explained: "Zugriffstoken zur Vermeidung von Ratenlimits.",
      token_description:
        "Wählen Sie zusätzliche Entitäten aus, die von der GitLab-API abgerufen werden sollen.",
      token_explained_start: "Ohne einen ",
      token_explained_link1: "persönlichen Zugriffstoken",
      token_explained_middle:
        " kann die GitLab-API aufgrund von Ratenlimits die Anzahl der abrufbaren Dateien einschränken. Sie können ",
      token_explained_link2: "einen temporären Zugriffstoken erstellen",
      token_explained_end: ", um dieses Problem zu vermeiden.",
      fetch_issues: "Issues als Dokumente abrufen",
      ignores: "Datei-Ausschlüsse",
      git_ignore:
        "Liste im .gitignore-Format, um bestimmte Dateien während der Sammlung zu ignorieren. Drücken Sie Enter nach jedem Eintrag, den Sie speichern möchten.",
      task_explained:
        "Sobald der Vorgang abgeschlossen ist, sind alle Dateien im Dokumenten-Picker zur Einbettung in Workspaces verfügbar.",
      branch: "Branch, von dem Sie Dateien sammeln möchten",
      branch_loading: "-- lade verfügbare Branches --",
      branch_explained: "Branch, von dem Sie Dateien sammeln möchten.",
      token_information:
        "Ohne Angabe des <b>GitLab Zugriffstokens</b> kann dieser Datenkonnektor aufgrund der öffentlichen API-Ratenlimits von GitLab nur die <b>Top-Level</b>-Dateien des Repositories sammeln.",
      token_personal:
        "Holen Sie sich hier einen kostenlosen persönlichen Zugriffstoken mit einem GitLab-Konto.",
    },
    youtube: {
      name: "YouTube Transkript",
      description:
        "Importieren Sie die Transkription eines YouTube-Videos über einen Link.",
      URL: "YouTube Video URL",
      URL_explained_start:
        "Geben Sie die URL eines beliebigen YouTube-Videos ein, um dessen Transkript abzurufen. Das Video muss über ",
      URL_explained_link: "Untertitel",
      URL_explained_end: " verfügen.",
      task_explained:
        "Sobald der Vorgang abgeschlossen ist, ist das Transkript im Dokumenten-Picker zur Einbettung in Workspaces verfügbar.",
      language: "Transkriptsprache",
      language_explained:
        "Wählen Sie die Sprache des Transkripts aus, das Sie sammeln möchten.",
      loading_languages: "-- lade verfügbare Sprachen --",
    },
    "website-depth": {
      name: "Massen-Link-Scraper",
      description:
        "Durchsuchen Sie eine Website und ihre Unterlinks bis zu einer bestimmten Tiefe.",
      URL: "Website URL",
      URL_explained:
        "Geben Sie die Start-URL der Website ein, die Sie durchsuchen möchten.",
      depth: "Durchsuchungstiefe",
      depth_explained:
        "Das ist die Menge an Unterseiten, die abhängig der originalen URL durchsucht werden sollen.",
      max_pages: "Maximale Seitenanzahl",
      max_pages_explained: "Maximale Anzahl der zu durchsuchenden Seiten.",
      task_explained:
        "Sobald der Vorgang abgeschlossen ist, sind alle gesammelten Inhalte im Dokumenten-Picker zur Einbettung in Workspaces verfügbar.",
    },
    confluence: {
      name: "Confluence",
      description:
        "Importieren Sie eine komplette Confluence-Seite mit einem einzigen Klick.",
      deployment_type: "Confluence Bereitstellungstyp",
      deployment_type_explained:
        "Bestimmen Sie, ob Ihre Confluence-Instanz in der Atlassian Cloud oder selbst gehostet ist.",
      base_url: "Confluence Basis-URL",
      base_url_explained: "Dies ist die Basis-URL Ihres Confluence-Bereichs.",
      space_key: "Confluence Space-Key",
      space_key_explained:
        "Dies ist der Space-Key Ihrer Confluence-Instanz, der verwendet wird. Beginnt normalerweise mit ~",
      username: "Confluence Benutzername",
      username_explained: "Ihr Confluence Benutzername.",
      auth_type: "Confluence Authentifizierungstyp",
      auth_type_explained:
        "Wählen Sie den Authentifizierungstyp, den Sie verwenden möchten, um auf Ihre Confluence-Seiten zuzugreifen.",
      auth_type_username: "Benutzername und Zugriffstoken",
      auth_type_personal: "Persönliches Zugriffstoken",
      token: "Confluence API-Token",
      token_explained_start:
        "Sie müssen ein Zugriffstoken für die Authentifizierung bereitstellen. Sie können ein Zugriffstoken",
      token_explained_link: "hier",
      token_desc: "Zugriffstoken für die Authentifizierung.",
      pat_token: "Confluence persönliches Zugriffstoken",
      pat_token_explained: "Ihr Confluence persönliches Zugriffstoken.",
      task_explained:
        "Sobald der Vorgang abgeschlossen ist, ist der Seiteninhalt im Dokumenten-Picker zur Einbettung in Workspaces verfügbar.",
      bypass_ssl: "SSL-Zertifikatsvalidierung umgehen",
      bypass_ssl_explained:
        "Aktivieren Sie diese Option, um die SSL-Zertifikatsvalidierung für selbst gehostete Confluence-Instanzen mit selbstsignierten Zertifikaten zu umgehen.",
    },
    manage: {
      documents: "Dokumente",
      "data-connectors": "Datenverbindungen",
      "desktop-only":
        "Diese Einstellungen können nur auf einem Desktop-Gerät bearbeitet werden. Bitte rufen Sie diese Seite auf Ihrem Desktop auf, um fortzufahren.",
      dismiss: "Schließen",
      editing: "Bearbeite",
    },
    directory: {
      "my-documents": "Meine Dokumente",
      "new-folder": "Neuer Ordner",
      "search-document": "Dokument suchen",
      "no-documents": "Keine Dokumente",
      "move-workspace": "In Workspace verschieben",
      name: "Name",
      "delete-confirmation":
        "Sind Sie sicher, dass Sie diese Dateien und Ordner löschen möchten?\nDies wird die Dateien vom System entfernen und sie automatisch aus allen vorhandenen Workspaces entfernen.\nDiese Aktion kann nicht rückgängig gemacht werden.",
      "removing-message":
        "Entferne {{count}} Dokumente und {{folderCount}} Ordner. Bitte warten.",
      "move-success": "{{count}} Dokumente erfolgreich verschoben.",
      date: "Datum",
      type: "Typ",
      select_all: "Alle auswählen",
      deselect_all: "Auswahl abbrechen",
      no_docs: "Keine Dokumente vorhanden.",
      remove_selected: "Ausgewähltes entfernen",
      costs: "*Einmalige Kosten für das Einbetten",
      save_embed: "Speichern und Einbetten",
    },
    upload: {
      "processor-offline": "Dokumentenprozessor nicht verfügbar",
      "processor-offline-desc":
        "Wir können Ihre Dateien momentan nicht hochladen, da der Dokumentenprozessor offline ist. Bitte versuchen Sie es später erneut.",
      "click-upload":
        "Klicken Sie zum Hochladen oder ziehen Sie Dateien per Drag & Drop",
      "file-types":
        "unterstützt Textdateien, CSVs, Tabellenkalkulationen, Audiodateien und mehr!",
      "or-submit-link": "oder einen Link einreichen",
      "placeholder-link": "https://beispiel.de",
      fetching: "Wird abgerufen...",
      "fetch-website": "Website abrufen",
      "privacy-notice":
        "Diese Dateien werden zum Dokumentenprozessor hochgeladen, der auf dieser AnythingLLM-Instanz läuft. Diese Dateien werden nicht an Dritte gesendet oder geteilt.",
    },
    pinning: {
      what_pinning: "Was bedeutet es Dokumente anzuheften?",
      pin_explained_block1:
        "Wenn du ein Dokument <b>anheftest</b>, wird den kompletten Inhalt des Dokuments mit deinem Prompt versendet, wodurch das LLM den vollen Kontext besitzt",
      pin_explained_block2:
        "Das funktioniert am besten bei <b>sehr großen Dokumenten</b> sowie für kleine Dokumenten, dessen Inhalt für die Wissensbasis absolut wichtig sind.",
      pin_explained_block3:
        "Wenn du nicht standardmäßig die erwünschten Ergebnisse bekommst, kann das anheften eine gute Methode sein, um Antworten mit einer besseren Qualität mit nur einem Klick zu erhalten.",
      accept: "Alles klar, ich habe es verstanden.",
    },
    watching: {
      what_watching: "Was bedeutet es ein Dokument zu beobachten?",
      watch_explained_block1:
        "Wenn du ein Dokument <b>beobachtest,</b> werden wir <i>automatisch</i> das Dokument von der Datenquelle in regelmäßigen Abständen aktualisieren. Dadurch wird der Inhalt automatisch in allen Workspaces aktualisiert, wo sich das Dokument befindet.",
      watch_explained_block2:
        "Diese Funktion unterstützt aktuell nur Online-Quellen und ist somit nicht verfügbar für selbst hochgeladene Dokumente",
      watch_explained_block3_start: "Du kannst im ",
      watch_explained_block3_link: "Dateimanager",
      watch_explained_block3_end:
        " entscheiden, welche Dokumente du beobachten möchtest.",
      accept: "Alles klar, ich habe es verstanden.",
    },
  },
  chat_window: {
    welcome: "Willkommen zu deinem Workspace.",
    get_started: "Starte mit ",
    get_started_default: "Starte mit ",
    upload: "dem Upload von Dokumenten",
    or: " oder ",
    attachments_processing: "Anhänge werden verarbeitet. Bitte warten...",
    send_chat: " schreibe im Chat.",
    send_message: "Schreibe eine Nachricht",
    attach_file: "Füge eine Datei zum Chat hinzu",
    slash: "Schau dir alle verfügbaren Slash Befehle für den Chat an.",
    agents: "Schau dir alle verfugbaren Agentenfähigkeiten für den Chat an.",
    text_size: "Ändere die Größe des Textes.",
    microphone: "Spreche deinen Prompt ein.",
    send: "Versende den Prompt an den Workspace.",
    tts_speak_message: "Nachricht vorlesen (TTS)",
    copy: "Kopieren",
    regenerate: "Neu generieren",
    regenerate_response: "Antwort neu generieren",
    good_response: "Gute Antwort",
    more_actions: "Weitere Aktionen",
    hide_citations: "Quellenangaben ausblenden",
    show_citations: "Quellenangaben anzeigen",
    pause_tts_speech_message: "Nachrichtenvorlesung pausieren",
    fork: "Abzweigen",
    delete: "Löschen",
    save_submit: "Speichern und Senden",
    cancel: "Abbrechen",
    edit_prompt: "Prompt bearbeiten",
    edit_response: "Antwort bearbeiten",
    at_agent: "@agent",
    default_agent_description: "– Standardagent für diesen Workspace.",
    custom_agents_coming_soon: "Eigene Agenten bald verfügbar!",
    slash_reset: "/reset",
    preset_reset_description: "Chatverlauf löschen und neuen Chat starten",
    add_new_preset: "Neues Preset anlegen",
    command: "Befehl",
    your_command: "dein-befehl",
    placeholder_prompt: "Dieser Text wird vor deinem Prompt eingefügt.",
    description: "Beschreibung",
    placeholder_description: "Antwortet mit einem Gedicht über LLMs.",
    save: "Speichern",
    small: "Klein",
    normal: "Standard",
    large: "Groß",
    workspace_llm_manager: {
      search: "LLM-Provider durchsuchen",
      loading_workspace_settings: "Workspace-Einstellungen werden geladen",
      available_models: "Verfügbare Modelle von {{provider}}",
      available_models_description:
        "Wählen Sie ein Modell für diesen Workspace",
      save: "Modell verwenden",
      saving: "Standardmodell für Workspace wird eingestellt...",
      missing_credentials: "Für diesen Anbieter fehlen Anmeldedaten!",
      missing_credentials_description: "Klicken, um Zugangsdaten einzurichten",
    },
  },
  profile_settings: {
    edit_account: "Account bearbeiten",
    profile_picture: "Profilbild",
    remove_profile_picture: "Profilbild entfernen",
    username: "Nutzername",
    new_password: "Neues Passwort",
    password_description: "Das Passwort muss mindestens 8 Zeichen haben.",
    cancel: "Abbrechen",
    update_account: "Account updaten",
    theme: "Bevorzugtes Design",
    language: "Bevorzugte Sprache",
    failed_upload: "Profilbild konnte nicht hochgeladen werden: {{error}}",
    upload_success: "Profilbild hochgeladen.",
    failed_remove: "Profilbild konnte nicht entfernt werden: {{error}}",
    profile_updated: "Profil wurde aktualisiert.",
    failed_update_user: "Benutzer konnte nicht aktualisiert werden: {{error}}",
    account: "Account",
    support: "Support",
    signout: "Abmelden",
  },
  "keyboard-shortcuts": {
    title: "Tastaturkürzel",
    shortcuts: {
      settings: "Einstellungen öffnen",
      workspaceSettings: "Workspace Einstellungen öffnen",
      home: "Zur Startseite",
      workspaces: "Workspaces verwalten",
      apiKeys: "API-Schlüssel Einstellungen",
      llmPreferences: "LLM-Einstellungen",
      chatSettings: "Chat Einstellungen",
      help: "Tastenkürzel Hilfe anzeigen",
      showLLMSelector: "LLM-Auswahl für Workspace zeigen",
    },
  },
  community_hub: {
    publish: {
      system_prompt: {
        success_title: "Erfolg!",
        success_description:
          "Ihre System-Anweisung wurde im Community Hub veröffentlicht!",
        success_thank_you: "Vielen Dank für die Weitergabe an die Community!",
        view_on_hub: "Ansicht im Community Hub",
        modal_title:
          "Veröffentlichen Sie das System, um die Benutzer zu informieren, dass das System nicht mehr verfügbar ist.",
        name_label: "Name",
        visibility_label: "Sichtbarkeit",
        public_description: "Öffentliche Anweisungen sind für alle sichtbar.",
        private_description:
          "Private System-Nachrichten sind nur für Sie sichtbar.",
        publish_button: "Veröffentlichen Sie im Community Hub",
        submitting: "Veröffentlichung...",
        submit: "Veröffentlichen Sie im Community Hub",
        prompt_label: "Prompt",
        prompt_description:
          "Dies ist der eigentliche Systemprompt, der verwendet wird, um das LLM zu steuern.",
        prompt_placeholder: "Bitte geben Sie Ihren Systemprompt hier ein...",
        name_description: "Dies ist der Anzeigename für Ihren Systemprompt.",
        name_placeholder: "Mein System-Prompt",
        description_label: "Beschreibung",
        description_description:
          "Dies ist die Beschreibung Ihres System-Prompts. Verwenden Sie dies, um den Zweck Ihres System-Prompts zu beschreiben.",
        tags_label: "Schlüsselwörter",
        tags_description:
          "Die Tags werden verwendet, um Ihre Systemanweisung für eine einfachere Suche zu kennzeichnen. Sie können mehrere Tags hinzufügen. Maximal 5 Tags. Maximal 20 Zeichen pro Tag.",
        tags_placeholder:
          "Geben Sie den Text ein und drücken Sie die Eingabetaste, um Tags hinzuzufügen.",
      },
      agent_flow: {
        public_description: "Öffentliche Datenströme sind für alle sichtbar.",
        private_description: "Private Agent-Daten sind nur für Sie sichtbar.",
        success_title: "Erfolg!",
        success_description:
          "Ihr Agent Flow wurde auf dem Community Hub veröffentlicht!",
        success_thank_you: "Vielen Dank für die Weitergabe an die Community!",
        view_on_hub: "Ansicht im Community Hub",
        modal_title: "Veröffentlichen Sie den Agentenfluss.",
        name_label: "Name",
        name_description: "Dies ist der Anzeigename für Ihren Agentenablauf.",
        name_placeholder: "Mein Agent Flow",
        description_label: "Beschreibung",
        description_description:
          "Dies ist die Beschreibung Ihres Agentenflusses. Verwenden Sie diese, um den Zweck Ihres Agentenflusses zu beschreiben.",
        tags_label: "Schlüsselwörter",
        tags_description:
          "Die Tags werden verwendet, um Ihren Agentenfluss leichter durchsuchbar zu machen. Sie können mehrere Tags hinzufügen. Maximal 5 Tags. Maximal 20 Zeichen pro Tag.",
        tags_placeholder:
          "Geben Sie Tags ein und drücken Sie die Eingabetaste, um sie hinzuzufügen.",
        visibility_label: "Sichtbarkeit",
        publish_button: "Veröffentlichen Sie im Community Hub",
        submitting: "Veröffentlichung...",
        submit: "Veröffentlichen Sie im Community Hub",
        privacy_note:
          "Agent-Prozesse werden immer privat hochgeladen, um sensible Daten zu schützen. Sie können die Sichtbarkeit im Community Hub nach der Veröffentlichung ändern. Bitte überprüfen Sie, ob Ihr Prozess keine sensiblen oder privaten Informationen enthält, bevor Sie ihn veröffentlichen.",
      },
      generic: {
        unauthenticated: {
          title: "Benötigte Authentifizierung",
          description:
            "Sie müssen sich vor der Veröffentlichung von Inhalten über den AnythingLLM Community Hub authentifizieren.",
          button: "Verbinden Sie sich mit dem Community Hub",
        },
      },
      slash_command: {
        success_title: "Erfolg!",
        success_description:
          "Ihre Slash-Befehle wurden im Community Hub veröffentlicht!",
        success_thank_you: "Vielen Dank für die Weitergabe an die Community!",
        view_on_hub: "Ansicht im Community Hub",
        modal_title: "Slash-Befehle veröffentlichen",
        name_label: "Name",
        name_description: "Dies ist der Anzeigename für Ihren Slash-Befehl.",
        name_placeholder: "Meine Slash-Befehle",
        description_label: "Beschreibung",
        description_description:
          "Dies ist die Beschreibung für Ihren Slash-Befehl. Verwenden Sie diese, um den Zweck Ihres Slash-Befehls zu beschreiben.",
        command_label: "Befehl",
        command_description:
          "Dies ist der Slash-Befehl, den Benutzer eingeben, um diese Voreinstellung auszulösen.",
        command_placeholder: "mein-befehl",
        tags_label: "Schlüsselwörter",
        tags_description:
          "Die Tags werden verwendet, um Ihren Slash-Befehl zu kennzeichnen und die Suche zu erleichtern. Sie können mehrere Tags hinzufügen. Maximal 5 Tags. Maximal 20 Zeichen pro Tag.",
        tags_placeholder:
          "Geben Sie Tags ein und drücken Sie die Eingabetaste, um sie hinzuzufügen.",
        visibility_label: "Sichtbarkeit",
        public_description:
          "Öffentliche Slash-Befehle sind für jeden sichtbar.",
        private_description: "Private Slash-Befehle sind nur für Sie sichtbar.",
        publish_button: "Veröffentlichen Sie im Community Hub",
        submitting: "Veröffentlichung...",
        prompt_label:
          "Bitte geben Sie den Namen des Produkts an, das Sie verkaufen möchten.",
        prompt_description:
          "Dies ist der Befehl, der verwendet wird, wenn der Slash-Befehl ausgelöst wird.",
        prompt_placeholder: "Bitte geben Sie Ihre Anfrage hier ein...",
      },
    },
  },
  security: {
    title: "Sicherheit",
    multiuser: {
      title: "Mehrbenutzer-Modus",
      description:
        "Richten Sie Ihre Instanz ein, um Ihr Team zu unterstützen, indem Sie den Mehrbenutzer-Modus aktivieren.",
      enable: {
        "is-enable": "Mehrbenutzer-Modus ist aktiviert",
        enable: "Mehrbenutzer-Modus aktivieren",
        description:
          "Standardmäßig sind Sie der einzige Administrator. Als Administrator müssen Sie Konten für alle neuen Benutzer oder Administratoren erstellen. Verlieren Sie Ihr Passwort nicht, da nur ein Administrator-Benutzer Passwörter zurücksetzen kann.",
        username: "Administrator-Kontoname",
        password: "Administrator-Kontopasswort",
      },
    },
    password: {
      title: "Passwortschutz",
      description:
        "Schützen Sie Ihre AnythingLLM-Instanz mit einem Passwort. Wenn Sie dieses vergessen, gibt es keine Wiederherstellungsmethode, also stellen Sie sicher, dass Sie dieses Passwort speichern.",
      "password-label": "Instanzpasswort",
    },
  },
  "date-picker": {
    today: "Heute",
    yesterday: "Gestern",
    "this-week": "Diese Woche",
    "last-week": "Letzte Woche",
    "this-month": "Dieser Monat",
    "last-month": "Letzter Monat",
    all: "Gesamt",
    apply: "Anwenden",
    "custom-range": "Zeitraum wählen",
    "last-30-days": "Letzte 30 Tage",
    "last-12-months": "Letzte 12 Monate",
  },
  home: {
    welcome: "Willkommen",
    chooseWorkspace: "Wählen Sie ein Arbeitsbereich, um zu beginnen!",
    notAssigned:
      "Sie sind nicht zugewiesen zu einem Arbeitsbereich.\nBitte kontaktieren Sie Ihren Administrator, um Zugriff auf einen Arbeitsbereich zu erhalten.",
    goToWorkspace: 'Zurück zum Arbeitsbereich "{{workspace}}"',
  },
  billing: {
    customer: {
      "load-error": "Nutzungsdaten konnten nicht geladen werden.",
      loading: "Lade Nutzungsdaten...",
      "your-quota": "Ihr Kontingent",
      "quota-description": "Übersicht über Ihre Nutzung in diesem Workspace.",
      "unlimited-quota": "Unbegrenztes Kontingent",
      "unlimited-description":
        "Sie können diesen Workspace ohne Einschränkungen nutzen.",
      consumed: "Verbraucht",
      remaining: "Verbleibend",
      used: "genutzt",
      "billing-cycle": "Abrechnungszyklus",
      "cycle-info-description":
        "Informationen zu Ihrem aktuellen Abrechnungszeitraum.",
      "next-cycle-start": "Nächster Zyklusbeginn",
      day: "Tag",
      days: "Tage",
      "cycle-duration": "Zyklusdauer",
      "current-cycle": "Aktueller Zyklus",
      "quota-exhausted": "Kontingent erschöpft",
      "quota-exhausted-description":
        "Sie haben Ihr Nachrichtenlimit für diesen Zeitraum erreicht. Ihr Kontingent wird am",
      "quota-almost-exhausted": "Kontingent fast erschöpft",
      "quota-almost-description":
        "Sie haben bereits {{percentage}}% Ihres Kontingents verbraucht. Es verbleiben noch {{remaining}} Nachrichten bis zum",
      "messages-until": "erneuert.",
    },
    admin: {
      "current-usage": "Aktueller Verbrauch",
      "usage-description":
        "Live-Ansicht des Kundenverbrauchs für diesen Workspace.",
      "loading-usage": "Lade Verbrauchsdaten...",
      consumed: "Verbraucht",
      remaining: "Verbleibend",
      unlimited: "Unbegrenzt",
      used: "genutzt",
      "next-cycle-start": "Nächster Zyklusbeginn",
      day: "Tag",
      days: "Tage",
      "cycle-duration": "Zyklusdauer",
      "current-cycle": "Aktueller Zyklus",
      "api-adjustments": "Manuelle Abzüge/Gutschriften (API)",
      "no-usage-data": "Keine Verbrauchsdaten verfügbar",
      "messages-limit": "Nachrichtenlimit",
      "messages-limit-description":
        "Maximale Anzahl an Nachrichten pro Abrechnungszyklus. Leer lassen für unbegrenzt.",
      "billing-cycle": "Abrechnungszyklus",
      "cycle-reset-description":
        "Das Nachrichtenkontingent wird automatisch zum konfigurierten Zeitpunkt zurückgesetzt.",
      "cycle-start-date": "Zyklus-Startdatum",
      "cycle-duration-label": "Zyklus-Dauer",
      "select-placeholder": "-- Auswählen --",
      "next-cycle-start-label": "Nächster Zyklusbeginn:",
      "save-success": "Abrechnungseinstellungen aktualisiert!",
      "save-error": "Fehler: {{message}}",
      saving: "Speichern...",
      "update-workspace": "Workspace aktualisieren",
      "info-title": "Hinweis:",
      "info-text":
        "Bei einem Upgrade kann das Startdatum auf das aktuelle Datum gesetzt werden, um den Zyklus sofort zurückzusetzen. Das Kontingent beginnt dann neu zu zählen.",
      "limit-reached": "Limit erreicht",
      "read-only-hint":
        "Limit und Abrechnungszyklus werden zentral verwaltet und können hier nicht geändert werden.",
    },
    cycle: {
      "1-month": "1 Monat",
      "2-months": "2 Monate",
      "3-months": "3 Monate (Quartal)",
      "4-months": "4 Monate",
      "6-months": "6 Monate (Halbjahr)",
      "12-months": "12 Monate (Jahr)",
      months: "Monate",
    },
    "messages-limit": {
      label: "Monatliches Nachrichtenlimit",
      description:
        "Bestimmt die maximale Nachrichtenanzahl pro Monat für diesen Workspace. Das Kontingent erneuert sich monatlich.",
      "default-hint":
        "Standard: Unbegrenzt. Bei Überschreitung des Limits werden bis zum nächsten Monat keine weiteren KI-Anfragen angenommen.",
      "optional-hint": "Optional. Leer lassen für keine Begrenzung.",
      "unlimited-placeholder": "Unbegrenzt",
    },
  },
  // KB-3: Status-Seite des Kursbestands
  "course-status": {
    title: "Kursbestand",
    workspace: "Arbeitsbereich „{{name}}“",
    widget: "Widget: {{name}}",
    widgets: "Widgets: {{names}}",
    principle:
      "Alle aktuellen Kurse aus Ihrem Kursprogramm sind im KI-Berater verfügbar. Der Abgleich läuft tagsüber stündlich und nachts einmal.",
    "last-sync": "Letzter Abgleich: {{time}}",
    notice:
      "Seit {{date}}: Zurzeit wird das Ausschließen vergangener Kurse optimiert.",
    "load-failed":
      "Der Status konnte nicht geladen werden. Bitte versuchen Sie es später erneut.",
    none: "k. A.",
    today: "heute, {{time}} Uhr",
    yesterday: "gestern, {{time}} Uhr",
    tomorrow: "morgen, {{time}} Uhr",
    "on-date": "{{date}}, {{time}} Uhr",
    "since-date": "dem {{date}}, {{time}} Uhr",
    dot: {
      gelb: "Kursbestand: Gelb",
      rot: "Kursbestand: Rot",
    },
    banner: {
      level: {
        gruen: "In Ordnung",
        gelb: "Eingeschränkt",
        rot: "Gestört",
      },
      title: {
        aktuell: "Kursprogramm aktuell",
        unvollstaendig: "Kursprogramm unvollständig",
        nicht_aktualisiert: "Kursprogramm nicht aktualisiert",
        nicht_abrufbar: "Kursprogramm nicht abrufbar",
        nicht_eingerichtet: "Abgleich nicht eingerichtet",
      },
      "not-set-up":
        "Für dieses Kursprogramm ist der Abgleich nicht eingerichtet.",
      "all-available_one": "1 Kurs ist im KI-Berater verfügbar.",
      "all-available_other":
        "Alle {{number}} Kurse sind im KI-Berater verfügbar.",
      available:
        "{{available}} von {{offered}} Kursen sind im KI-Berater verfügbar.",
      pending_one: "1 neuer Kurs wird in Kürze übernommen.",
      pending_other: "{{number}} neue Kurse werden in Kürze übernommen.",
      missing_one:
        "1 von {{offered}} Kursen ist derzeit nicht im KI-Berater verfügbar.",
      missing_other:
        "{{number}} von {{offered}} Kursen sind derzeit nicht im KI-Berater verfügbar.",
      "not-updated":
        "Das Kursprogramm wurde seit {{time}}, nicht aktualisiert.",
      unreachable:
        "Ihr Kursprogramm konnte seit {{time}}, nicht von Ihrer Website abgerufen werden.",
      closing:
        "Wir kümmern uns darum. Bei Fragen kontaktieren Sie uns unter {{email}}.",
      "closing-unreachable":
        "Wir kümmern uns darum. Falls sich die Adresse Ihrer Website oder Ihres Kursprogramms geändert hat, kontaktieren Sie uns bitte unter {{email}}.",
      "list-not-applied":
        "Bis zum nächsten erfolgreichen Abgleich blendet der KI-Berater keine Kurse aus.",
    },
    kpi: {
      offered: "Im Kursprogramm",
      count: "Im KI-Berater",
      missing: "Fehlen",
      hidden: "Ausgeblendet",
      share: "({{value}} %)",
      "share-small": "(unter 1 %)",
    },
    missing: {
      label: "Fehlende Kurse",
      title: "Fehlende Kurse ({{count}})",
    },
    hidden: {
      label: "Ausgeblendete Kurse",
      title: "Ausgeblendete Kurse ({{count}})",
      description:
        "Diese Kurse sind beendet oder stehen nicht mehr im Kursprogramm. Der KI-Berater nennt sie nicht.",
      from: "ab {{date}}",
      "off-website": "Dieser Kurs ist auf der Website nicht mehr verfügbar.",
    },
    list: {
      "show-all": "Alle {{count}} anzeigen",
      "show-less": "Weniger anzeigen",
      truncated: "Angezeigt werden die ersten {{shown}} von {{count}}.",
    },
    // KB-10 Teil 2: Karte „Benachrichtigung per E-Mail“ (Mockup Tafel 2,
    // Version 10, wörtlich)
    notify: {
      title: "Benachrichtigung per E-Mail",
      intro:
        "Wir schreiben Ihnen nur bei einer ernsten Störung und höchstens einmal pro Woche. Kufer wird in jedem Fall informiert und kümmert sich darum.",
      disruption: {
        label: "Störung des Kursbestands",
        description:
          "Wenn mehr als 10\u00a0% Ihrer Kurse mindestens einen Tag lang im KI-Berater fehlen oder Ihr Kursprogramm seit mehr als 3 Tagen nicht aktualisiert werden konnte. Ist der Kursbestand danach 2 Tage lang wieder in Ordnung, erhalten Sie eine Bestätigung.",
      },
      expired: {
        label: "Abgelaufene Kurse auf Ihrer Website",
        description:
          "Wenn mehr als 10\u00a0% der Kurse auf Ihrer Website bereits beendet sind. Verfügbar, sobald wir das Kursende genauer erkennen.",
      },
      recipients: "Empfänger",
      save: "Speichern",
      saving: "Wird gespeichert …",
      hint: "Mehrere Adressen mit Komma trennen. Vorbelegt mit Ihrer Kontaktadresse. Ändern können das Administratoren und Manager.",
      "load-failed":
        "Die Benachrichtigung konnte nicht geladen werden. Bitte versuchen Sie es später erneut.",
      saved: "Benachrichtigung gespeichert.",
      errors: {
        adresse: "„{{address}}“ ist keine gültige E-Mail-Adresse.",
        zu_viele: "Bitte geben Sie höchstens {{max}} Empfänger an.",
        ungueltig: "Die Angaben sind ungültig.",
        fehler: "Die Benachrichtigung konnte nicht gespeichert werden.",
      },
    },
  },
};

export default TRANSLATIONS;
