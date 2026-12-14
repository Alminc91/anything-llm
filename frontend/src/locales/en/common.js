const TRANSLATIONS = {
  onboarding: {
    home: {
      title: "Welcome to",
      getStarted: "Get Started",
    },
    llm: {
      title: "LLM Preference",
      description:
        "AnythingLLM can work with many LLM providers. This will be the service which handles chatting.",
    },
    userSetup: {
      title: "User Setup",
      description: "Configure your user settings.",
      howManyUsers: "How many users will be using this instance?",
      justMe: "Just me",
      myTeam: "My team",
      instancePassword: "Instance Password",
      setPassword: "Would you like to set up a password?",
      passwordReq: "Passwords must be at least 8 characters.",
      passwordWarn:
        "It's important to save this password because there is no recovery method.",

      adminUsername: "Admin account username",
      adminPassword: "Admin account password",
      adminPasswordReq: "Passwords must be at least 8 characters.",
      teamHint:
        "By default, you will be the only admin. Once onboarding is completed you can create and invite others to be users or admins. Do not lose your password as only admins can reset passwords.",
    },
    data: {
      title: "Data Handling & Privacy",
      description:
        "We are committed to transparency and control when it comes to your personal data.",
      settingsHint:
        "These settings can be reconfigured at any time in the settings.",
    },
    survey: {
      title: "Welcome to AnythingLLM",
      description: "Help us make AnythingLLM built for your needs. Optional.",

      email: "What's your email?",
      useCase: "What will you use AnythingLLM for?",
      useCaseWork: "For work",
      useCasePersonal: "For personal use",
      useCaseOther: "Other",
      comment: "How did you hear about AnythingLLM?",
      commentPlaceholder:
        "Reddit, Twitter, GitHub, YouTube, etc. - Let us know how you found us!",
      skip: "Skip Survey",
      thankYou: "Thank you for your feedback!",
    },
    workspace: {
      title: "Create your first workspace",
      description:
        "Create your first workspace and get started with AnythingLLM.",
    },
  },
  common: {
    "workspaces-name": "Workspace Name",
    error: "error",
    success: "success",
    user: "User",
    selection: "Model Selection",
    saving: "Saving...",
    save: "Save changes",
    previous: "← Previous",
    next: "Next →",
    loading: "Loading...",
    optional: "Optional",
    yes: "Yes",
    no: "No",
    search: "Search",
    username_requirements:
      "Username must be 2-32 characters, start with a lowercase letter, and only contain lowercase letters, numbers, underscores, hyphens, and periods.",
    "save-success": "Settings saved successfully.",
    "save-error": "Failed to save settings.",
    back: "Back",
    "hold-to-show-password": "Hold to show password",
  },
  toast: {
    "workspace-updated": "Workspace updated!",
    "workspace-update-error": "Error: {{message}}",
    "workspace-delete-error": "Workspace could not be deleted!",
    "users-updated": "Users updated successfully.",
    "llm-settings-save-error": "Failed to save {{name}} settings: {{error}}",
    "welcome-messages-update-error":
      "Failed to update welcome messages: {{error}}",
    "welcome-messages-updated": "Successfully updated welcome messages.",
    "welcome-messages-max": "Maximum of 4 messages allowed.",
    "pfp-upload-error": "Failed to upload profile picture: {{error}}",
    "pfp-uploaded": "Profile picture uploaded.",
    "pfp-remove-error": "Failed to remove profile picture: {{error}}",
    llm: {
      "save-success": "LLM preferences saved successfully.",
      "save-error": "Failed to save LLM settings: {{error}}",
    },
    api: {
      copied: "API key copied to clipboard",
      deleted: "API Key permanently deleted",
    },
    audio: {
      "stt-saved": "Speech-to-text preferences saved successfully.",
      "stt-error": "Failed to save STT preferences: {{error}}",
      "tts-saved": "Text-to-speech preferences saved successfully.",
      "tts-error": "Failed to save TTS preferences: {{error}}",
    },
    vector: {
      "save-success": "Vector database preferences saved successfully.",
      "save-error": "Failed to save vector database settings: {{error}}",
    },
    embedding: {
      "save-success": "Embedding preferences saved successfully.",
      "save-error": "Failed to save embedding settings: {{error}}",
    },
    transcription: {
      "save-success": "Transcription preferences saved successfully.",
      "save-error": "Failed to save transcription preferences: {{error}}",
    },
    settings: {
      "app-name-success": "Successfully updated custom app name.",
      "app-name-error": "Failed to update custom app name: {{error}}",
      "welcome-messages-success": "Successfully updated welcome messages.",
      "welcome-messages-error": "Failed to update welcome messages: {{error}}",
      "support-email-success": "Successfully updated support email.",
      "support-email-error": "Failed to update support email: {{error}}",
      "footer-icons-success": "Successfully updated footer icons.",
      "footer-icons-error": "Failed to update footer icons: {{error}}",
      "logo-uploaded": "Image uploaded successfully.",
      "logo-upload-error": "Failed to upload logo: {{error}}",
      "logo-removed": "Image successfully removed.",
      "logo-remove-error": "Failed to remove logo: {{error}}",
    },
    security: {
      "multi-user-enabled": "Multi-User mode enabled successfully.",
      "multi-user-error": "Failed to enable Multi-User mode: {{error}}",
      "page-refresh": "Your page will refresh in a few seconds.",
      "password-error": "Failed to update password: {{error}}",
      "password-chars":
        "Your password has restricted characters in it. Allowed symbols are _,-,!,@,$,%,^,&,*,(,),;",
    },
    community: {
      "key-saved": "API key saved successfully",
      "key-error": "Failed to save API key",
      disconnected: "Disconnected from AnythingLLM Community Hub",
      "disconnect-error": "Failed to disconnect from hub",
      "enter-item-id": "Please enter an item ID",
      "applying-prompt": "Applying system prompt to workspace...",
      "apply-prompt-error": "Failed to apply system prompt. {{error}}",
      "prompt-applied": "System prompt applied to workspace.",
    },
    "browser-ext": {
      revoked: "Browser Extension API Key permanently revoked",
      "revoke-error": "Failed to revoke API Key",
      copied: "Connection string copied to clipboard",
      connecting: "Attempting to connect to browser extension...",
    },
    mobile: {
      granted: "Device access granted",
      denied: "Device access denied",
    },
    "text-splitter": {
      "save-success": "Text chunking strategy settings saved.",
      "save-error": "Failed to save text chunking strategy settings.",
      "overlap-error": "Chunk overlap cannot be larger or equal to chunk size.",
    },
    admin: {
      "agent-flow-load-error": "Failed to load available flows",
      "agent-flow-load-single-error": "Failed to load flow",
      "agent-flow-saved": "Agent flow saved successfully!",
      "agent-flow-save-error": "Failed to save agent flow. {{error}}",
      "agent-flow-name-desc-required":
        "Please provide both a name and description for your flow",
      "flow-deleted": "Flow deleted successfully.",
      "flow-delete-error": "Failed to delete flow.",
      "flow-status-updated": "Flow status updated successfully",
      "flow-toggle-error": "Failed to toggle flow",
      "skill-activated": "Skill activated.",
      "skill-deactivated": "Skill deactivated.",
      "skill-config-updated": "Skill config updated successfully.",
      "skill-deleted": "Skill deleted successfully.",
      "skill-delete-error": "Failed to delete skill.",
      "mcp-server-deleted": "MCP server deleted successfully.",
      "mcp-server-delete-error": "Failed to delete MCP server.",
      "mcp-server-toggled": "MCP server {{name}} {{state}} successfully.",
      "mcp-server-toggle-error": "Failed to toggle MCP server.",
      "default-prompt-updated": "Default system prompt updated successfully.",
      "default-prompt-update-error":
        "Failed to update default system prompt: {{error}}",
      "variable-updated": "Variable updated successfully",
      "variable-deleted": "Variable deleted successfully",
      "variable-delete-error": "Failed to delete variable",
      "variable-created": "Variable created successfully",
      "variables-not-found": "No variables found",
      "user-deleted": "User deleted from system.",
      "user-suspended": "User has been suspended.",
      "user-unsuspended": "User is no longer suspended.",
      "logs-cleared": "Event logs cleared successfully.",
      "logs-clear-error": "Failed to clear logs: {{error}}",
      "invite-copied": "Invite link copied to clipboard",
      "feature-update-error": "Failed to update status of feature.",
      "livesync-enabled": "Live document content sync has been enabled.",
      "livesync-disabled": "Live document content sync has been disabled.",
      back: "Back",
      permissions: "Permissions",
      "select-experimental-feature": "Select an experimental feature",
    },
    components: {
      "password-reset-success": "Password reset successful",
      "invalid-reset-token": "Invalid reset token",
      "link-uploaded": "Link uploaded successfully",
      "link-upload-error": "Error uploading link: {{error}}",
      "workspace-updating": "Updating workspace...",
      "workspace-updated": "Workspace updated successfully.",
      "workspace-update-error": "Workspace update failed: {{error}}",
      "workspace-update-msg-error": "Error: {{message}}",
      "recovery-codes-copied": "Recovery codes copied to clipboard",
      "experimental-unlocked": "Experimental feature previews unlocked!",
      "thread-update-error": "Thread could not be updated! {{message}}",
      "thread-delete-error": "Thread could not be deleted!",
      "thread-deleted": "Thread deleted successfully!",
      "workspace-reorder-error": "Failed to reorder workspaces",
      "files-embedded": "{{count}} {{fileWord}} embedded successfully",
      "files-embed-error": "Failed to embed files",
      "tts-play-error": "Failed to play TTS audio",
      "piper-voices-flushed": "All voices flushed from browser storage",
      "obsidian-importing": "Importing Obsidian vault - this may take a while.",
      "obsidian-import-success":
        "Successfully imported {{count}} files from your vault!",
      "obsidian-import-partial":
        "Imported {{successCount}} files, {{failCount}} failed",
      "website-scraping": "Scraping website - this may take a while.",
      "website-scrape-success": "Successfully scraped {{count}} {{pageWord}}!",
      "youtube-fetching": "Fetching transcript for YouTube video.",
      "youtube-transcription-complete":
        "{{title}} by {{author}} transcription completed. Output folder is {{destination}}.",
    },
    hooks: {
      "provider-endpoint-discovered":
        "Provider endpoint discovered automatically.",
      "provider-endpoint-manual":
        "Couldn't automatically discover the provider endpoint. Please enter it manually.",
    },
  },
  home: {
    welcome: "Welcome",
    chooseWorkspace: "Choose a workspace to start chatting!",
    notAssigned:
      "You currently aren't assigned to any workspaces.\nPlease contact your administrator to request access to a workspace.",
    goToWorkspace: 'Go to "{{workspace}}"',
  },

  // Setting Sidebar menu items.
  settings: {
    title: "Instance Settings",
    system: "General Settings",
    invites: "Invites",
    users: "Users",
    workspaces: "Workspaces",
    "workspace-chats": "Workspace Chats",
    customization: "Customization",
    interface: "UI Preferences",
    branding: "Branding & Whitelabeling",
    chat: "Chat",
    "api-keys": "Developer API",
    llm: "LLM",
    transcription: "Transcription",
    embedder: "Embedder",
    "text-splitting": "Text Splitter & Chunking",
    "search-retrieval": "Search & Retrieval",
    "voice-speech": "Voice & Speech",
    "vector-database": "Vector Database",
    embeds: "Chat Embed",
    chatbot: "Chatbot",
    "chatbot-widgets": "Widgets",
    "chatbot-status": "Course inventory",
    "chatbot-conversations": "Conversations",
    "chatbot-design-center": "Design Center",
    "chatbot-expand": "Expand Chatbot",
    "chatbot-collapse": "Collapse Chatbot",
    "embed-chats": "Chat Embed History",
    security: "Security",
    "event-logs": "Event Logs",
    privacy: "Privacy & Data",
    "ai-providers": "AI Providers",
    "agent-skills": "Agent Skills",
    admin: "Admin",
    tools: "Tools",
    "system-prompt-variables": "System Prompt Variables",
    "experimental-features": "Experimental Features",
    contact: "Contact Support",
    "browser-extension": "Browser Extension",
    "mobile-app": "AnythingLLM Mobile",
  },

  // Page Definitions
  login: {
    "multi-user": {
      welcome: "Welcome",
      "placeholder-username": "Username",
      "placeholder-password": "Password",
      login: "Login",
      validating: "Validating...",
      "forgot-pass": "Forgot password",
      reset: "Reset",
    },
    "sign-in":
      "Enter your username and password to access your {{appName}} instance.",
    "password-reset": {
      title: "Password Reset",
      description:
        "Provide the necessary information below to reset your password.",
      "recovery-codes": "Recovery Codes",
      "recovery-code": "Recovery Code {{index}}",
      "back-to-login": "Back to Login",
    },
  },

  "main-page": {
    greeting: "How can I help you today?",
    noWorkspaceError: "Please create a workspace before starting a chat.",
    checklist: {
      title: "Getting Started",
      tasksLeft: "tasks left",
      completed: "You're on your way to becoming an AnythingLLM expert!",
      dismiss: "close",
      tasks: {
        create_workspace: {
          title: "Create a workspace",
          description: "Create your first workspace to get started",
          action: "Create",
        },
        send_chat: {
          title: "Send a chat",
          description: "Start a conversation with your AI assistant",
          action: "Chat",
        },
        embed_document: {
          title: "Embed a document",
          description: "Add your first document to your workspace",
          action: "Embed",
        },
        setup_system_prompt: {
          title: "Set up a system prompt",
          description: "Configure your AI assistant's behavior",
          action: "Set Up",
        },
        define_slash_command: {
          title: "Define a slash command",
          description: "Create custom commands for your assistant",
          action: "Define",
        },
        visit_community: {
          title: "Visit Community Hub",
          description: "Explore community resources and templates",
          action: "Browse",
        },
      },
    },
    quickActions: {
      createAgent: "Create an Agent",
      editWorkspace: "Edit Workspace",
      uploadDocument: "Upload a Document",
    },
    quickLinks: {
      title: "Quick Links",
      sendChat: "Send Chat",
      embedDocument: "Embed a Document",
      createWorkspace: "Create Workspace",
    },
    exploreMore: {
      title: "Explore more features",
      features: {
        customAgents: {
          title: "Custom AI Agents",
          description: "Build powerful AI Agents and automations with no code.",
          primaryAction: "Chat using @agent",
          secondaryAction: "Build an agent flow",
        },
        slashCommands: {
          title: "Slash Commands",
          description:
            "Save time and inject prompts using custom slash commands.",
          primaryAction: "Create a Slash Command",
          secondaryAction: "Explore on Hub",
        },
        systemPrompts: {
          title: "System Prompts",
          description:
            "Modify the system prompt to customize the AI replies of a workspace.",
          primaryAction: "Modify a System Prompt",
          secondaryAction: "Manage prompt variables",
        },
      },
    },
    announcements: {
      title: "Updates & Announcements",
    },
    resources: {
      title: "Resources",
      links: {
        docs: "Docs",
        star: "Star on Github",
      },
      keyboardShortcuts: "Keyboard Shortcuts",
    },
  },

  "new-workspace": {
    title: "New Workspace",
    placeholder: "My Workspace",
  },

  // Workspace Settings menu items
  "workspaces—settings": {
    general: "General Settings",
    chat: "Chat Settings",
    vector: "Vector Database",
    members: "Members",
    agent: "Agent Configuration",
  },

  // General Appearance
  general: {
    vector: {
      title: "Vector Count",
      description: "Total number of vectors in your vector database.",
    },
    names: {
      description: "This will only change the display name of your workspace.",
    },
    message: {
      title: "Suggested Chat Messages",
      description:
        "Customize the messages that will be suggested to your workspace users.",
      add: "Add new message",
      save: "Save Messages",
      heading: "Explain to me",
      body: "the benefits of AnythingLLM",
    },
    pfp: {
      title: "Assistant Profile Image",
      description:
        "Customize the profile image of the assistant for this workspace.",
      image: "Workspace Image",
      remove: "Remove Workspace Image",
    },
    delete: {
      title: "Delete Workspace",
      description:
        "Delete this workspace and all of its data. This will delete the workspace for all users.",
      delete: "Delete Workspace",
      deleting: "Deleting Workspace...",
      "confirm-start": "You are about to delete your entire",
      "confirm-end":
        "workspace. This will remove all vector embeddings in your vector database.\n\nThe original source files will remain untouched. This action is irreversible.",
    },
  },

  // Chat Settings
  chat: {
    llm: {
      title: "Workspace LLM Provider",
      description:
        "The specific LLM provider & model that will be used for this workspace. By default, it uses the system LLM provider and settings.",
      search: "Search all LLM providers",
    },
    model: {
      title: "Workspace Chat model",
      description:
        "The specific chat model that will be used for this workspace. If empty, will use the system LLM preference.",
      wait: "-- waiting for models --",
    },
    mode: {
      title: "Chat mode",
      chat: {
        title: "Chat",
        "desc-start": "will provide answers with the LLM's general knowledge",
        and: "and",
        "desc-end": "document context that is found.",
      },
      query: {
        title: "Query",
        "desc-start": "will provide answers",
        only: "only",
        "desc-end": "if document context is found.",
      },
    },
    history: {
      title: "Chat History",
      "desc-start":
        "The number of previous chats that will be included in the response's short-term memory.",
      recommend: "Recommend 20. ",
      "desc-end":
        "Anything more than 45 is likely to lead to continuous chat failures depending on message size.",
    },
    prompt: {
      title: "System Prompt",
      description:
        "The prompt that will be used on this workspace. Define the context and instructions for the AI to generate a response. You should provide a carefully crafted prompt so the AI can generate a relevant and accurate response.",
      history: {
        title: "System Prompt History",
        clearAll: "Clear All",
        noHistory: "No system prompt history available",
        restore: "Restore",
        delete: "Delete",
        publish: "Publish to Community Hub",
        deleteConfirm: "Are you sure you want to delete this history item?",
        clearAllConfirm:
          "Are you sure you want to clear all history? This action cannot be undone.",
        expand: "Expand",
      },
    },
    refusal: {
      title: "Query mode refusal response",
      "desc-start": "When in",
      query: "query",
      "desc-end":
        "mode, you may want to return a custom refusal response when no context is found.",
      "tooltip-title": "Why am I seeing this?",
      "tooltip-description":
        "You are in query mode, which only uses information from your documents. Switch to chat mode for more flexible conversations, or click here to visit our documentation to learn more about chat modes.",
    },
    temperature: {
      title: "LLM Temperature",
      "desc-start":
        'This setting controls how "creative" your LLM responses will be.',
      "desc-end":
        "The higher the number the more creative. For some models this can lead to incoherent responses when set too high.",
      hint: "Most LLMs have various acceptable ranges of valid values. Consult your LLM provider for that information.",
    },
  },

  // Vector Database
  "vector-workspace": {
    identifier: "Vector database identifier",
    snippets: {
      title: "Max Context Snippets",
      description:
        "This setting controls the maximum amount of context snippets that will be sent to the LLM for per chat or query.",
      recommend: "Recommended: 4",
    },
    doc: {
      title: "Document similarity threshold",
      description:
        "The minimum similarity score required for a source to be considered related to the chat. The higher the number, the more similar the source must be to the chat.",
      zero: "No restriction",
      low: "Low (similarity score ≥ .25)",
      medium: "Medium (similarity score ≥ .50)",
      high: "High (similarity score ≥ .75)",
    },
    reset: {
      reset: "Reset Vector Database",
      resetting: "Clearing vectors...",
      confirm:
        "You are about to reset this workspace's vector database. This will remove all vector embeddings currently embedded.\n\nThe original source files will remain untouched. This action is irreversible.",
      error: "Workspace vector database could not be reset!",
      success: "Workspace vector database was reset!",
    },
  },

  // Agent Configuration
  agent: {
    "performance-warning":
      "Performance of LLMs that do not explicitly support tool-calling is highly dependent on the model's capabilities and accuracy. Some abilities may be limited or non-functional.",
    provider: {
      title: "Workspace Agent LLM Provider",
      description:
        "The specific LLM provider & model that will be used for this workspace's @agent agent.",
    },
    mode: {
      chat: {
        title: "Workspace Agent Chat model",
        description:
          "The specific chat model that will be used for this workspace's @agent agent.",
      },
      title: "Workspace Agent model",
      description:
        "The specific LLM model that will be used for this workspace's @agent agent.",
      wait: "-- waiting for models --",
    },

    skill: {
      title: "Default agent skills",
      description:
        "Improve the natural abilities of the default agent with these pre-built skills. This set up applies to all workspaces.",
      rag: {
        title: "RAG & long-term memory",
        description:
          'Allow the agent to leverage your local documents to answer a query or ask the agent to "remember" pieces of content for long-term memory retrieval.',
      },
      view: {
        title: "View & summarize documents",
        description:
          "Allow the agent to list and summarize the content of workspace files currently embedded.",
      },
      scrape: {
        title: "Scrape websites",
        description:
          "Allow the agent to visit and scrape the content of websites.",
      },
      generate: {
        title: "Generate charts",
        description:
          "Enable the default agent to generate various types of charts from data provided or given in chat.",
      },
      save: {
        title: "Generate & save files",
        description:
          "Enable the default agent to generate and write to files that can be saved to your computer.",
      },
      web: {
        title: "Live web search and browsing",
        "desc-start":
          "Enable your agent to search the web to answer your questions by connecting to a web-search (SERP) provider.",
        "desc-end":
          "Web search during agent sessions will not work until this is set up.",
      },
    },
  },

  // Workspace Chats
  recorded: {
    title: "Workspace Chats",
    description:
      "These are all the recorded chats and messages that have been sent by users ordered by their creation date.",
    export: "Export",
    "clear-chats": "Clear Chats",
    "confirm-clear":
      "Are you sure you want to clear all chats?\n\nThis action cannot be undone.",
    "export-success": "Chats successfully exported as {{format}}.",
    "export-failed": "Failed to export chats.",
    "cleared-all": "All chats have been cleared.",
    "previous-page": "Previous Page",
    "next-page": "Next Page",
    table: {
      id: "ID",
      by: "Sent By",
      workspace: "Workspace",
      prompt: "Prompt",
      response: "Response",
      at: "Sent At",
    },
  },

  customization: {
    interface: {
      title: "UI Preferences",
      description: "Set your UI preferences for AnythingLLM.",
    },
    branding: {
      title: "Branding & Whitelabeling",
      description:
        "White-label your AnythingLLM instance with custom branding.",
    },
    chat: {
      title: "Chat",
      description: "Set your chat preferences for AnythingLLM.",
      auto_submit: {
        title: "Auto-Submit Speech Input",
        description:
          "Automatically submit speech input after a period of silence",
      },
      auto_speak: {
        title: "Auto-Speak Responses",
        description: "Automatically speak responses from the AI",
      },
      spellcheck: {
        title: "Enable Spellcheck",
        description: "Enable or disable spellcheck in the chat input field",
      },
    },
    items: {
      theme: {
        title: "Theme",
        description: "Select your preferred color theme for the application.",
      },
      "show-scrollbar": {
        title: "Show Scrollbar",
        description: "Enable or disable the scrollbar in the chat window.",
      },
      "support-email": {
        title: "Support Email",
        description:
          "Set the support email address that should be accessible by users when they need help.",
      },
      "app-name": {
        title: "Name",
        description:
          "Set a name that is displayed on the login page to all users.",
      },
      "chat-message-alignment": {
        title: "Chat Message Alignment",
        description:
          "Select the message alignment mode when using the chat interface.",
      },
      "display-language": {
        title: "Display Language",
        description:
          "Select the preferred language to render AnythingLLM's UI in - when translations are available.",
      },
      logo: {
        title: "Brand Logo",
        description: "Upload your custom logo to showcase on all pages.",
        add: "Add a custom logo",
        recommended: "Recommended size: 800 x 200",
        remove: "Remove",
        replace: "Replace",
      },
      "welcome-messages": {
        title: "Welcome Messages",
        description:
          "Customize the welcome messages displayed to your users. Only non-admin users will see these messages.",
        new: "New",
        system: "system",
        user: "user",
        message: "message",
        assistant: "AnythingLLM Chat Assistant",
        "double-click": "Double click to edit...",
        save: "Save Messages",
      },
      "browser-appearance": {
        title: "Browser Appearance",
        description:
          "Customize the appearance of the browser tab and title when the app is open.",
        tab: {
          title: "Title",
          description:
            "Set a custom tab title when the app is open in a browser.",
        },
        favicon: {
          title: "Favicon",
          description: "Use a custom favicon for the browser tab.",
        },
      },
      "sidebar-footer": {
        title: "Sidebar Footer Items",
        description:
          "Customize the footer items displayed on the bottom of the sidebar.",
        icon: "Icon",
        link: "Link",
      },
      "render-html": {
        title: "Render HTML in chat",
        description:
          "Render HTML responses in assistant responses.\nThis can result in a much higher fidelity of response quality, but can also lead to potential security risks.",
      },
    },
  },

  // API Keys
  api: {
    title: "API Keys",
    description:
      "API keys allow the holder to programmatically access and manage this AnythingLLM instance.",
    link: "Read the API documentation",
    generate: "Generate New API Key",
    table: {
      key: "API Key",
      by: "Created By",
      created: "Created",
    },
  },

  llm: {
    title: "LLM Preference",
    description:
      "These are the credentials and settings for your preferred LLM chat & embedding provider. It is important that these keys are current and correct, or else AnythingLLM will not function properly.",
    provider: "LLM Provider",
    providers: {
      azure_openai: {
        azure_service_endpoint: "Azure Service Endpoint",
        api_key: "API Key",
        chat_deployment_name: "Chat Deployment Name",
        chat_model_token_limit: "Chat Model Token Limit",
        model_type: "Model Type",
        model_type_tooltip:
          "If your deployment uses a reasoning model (o1, o1-mini, o3-mini, etc.), set this to “Reasoning”. Otherwise, your chat requests may fail.",
        default: "Default",
        reasoning: "Reasoning",
      },
    },
  },

  transcription: {
    title: "Transcription Model Preference",
    description:
      "These are the credentials and settings for your preferred transcription model provider. Its important these keys are current and correct or else media files and audio will not transcribe.",
    provider: "Transcription Provider",
    "warn-start":
      "Using the local whisper model on machines with limited RAM or CPU can stall AnythingLLM when processing media files.",
    "warn-recommend":
      "We recommend at least 2GB of RAM and upload files <10Mb.",
    "warn-end":
      "The built-in model will automatically download on the first use.",
  },

  embedding: {
    title: "Embedding Preference",
    "desc-start":
      "When using an LLM that does not natively support an embedding engine - you may need to additionally specify credentials for embedding text.",
    "desc-end":
      "Embedding is the process of turning text into vectors. These credentials are required to turn your files and prompts into a format which AnythingLLM can use to process.",
    provider: {
      title: "Embedding Provider",
    },
  },

  text: {
    title: "Text splitting & Chunking Preferences",
    "desc-start":
      "Sometimes, you may want to change the default way that new documents are split and chunked before being inserted into your vector database.",
    "desc-end":
      "You should only modify this setting if you understand how text splitting works and it's side effects.",
    size: {
      title: "Text Chunk Size",
      description:
        "This is the maximum length of characters that can be present in a single vector.",
      recommend: "Embed model maximum length is",
    },

    overlap: {
      title: "Text Chunk Overlap",
      description:
        "This is the maximum overlap of characters that occurs during chunking between two adjacent text chunks.",
    },
  },

  // Search & Retrieval
  vectorSearchMode: {
    title: "Search Preference",
    default: {
      label: "Default",
      description:
        "Pure vector search — fastest response time. Note: if a non-default search mode is active globally, this workspace follows the global mode.",
    },
    rerank: {
      label: "Accuracy Optimized",
      description:
        "Responses may take longer to generate, but will be more accurate and relevant (vector results are reranked).",
    },
    hybrid: {
      label: "Hybrid (Vector + Keyword)",
      description:
        "Combines semantic vector search with BM25 keyword matching (weighted RRF fusion). Improves recall for exact terms, names, and course codes.",
    },
    hybrid_rerank: {
      label: "Hybrid + Reranker",
      description:
        "Runs hybrid retrieval, then a reranker decides the final ordering. Highest accuracy, but responses may take longer. Requires a configured reranker.",
    },
  },
  searchRetrieval: {
    title: "Search & Retrieval",
    description:
      "Configure how workspace searches are enhanced before querying the vector database.",
    queryRewrite: {
      title: "Query Rewriting",
      description:
        "When enabled, follow-up questions are rewritten into standalone search queries using chat history, improving RAG results in multi-turn conversations.",
      on: "On — rewrite follow-up queries (recommended)",
      off: "Off — send queries as-is",
    },
    hybrid: {
      title: "Hybrid Search & Reranking",
      description:
        "Configure the global default search strategy and an optional external reranker. These are defaults — individual workspaces can override the search mode.",
      mode: {
        title: "Default Search Mode",
        description:
          "The search strategy applied to workspaces that do not set their own mode. Note: on LanceDB 0.15.0 the keyword (BM25) arm does not stem German — hybrid helps most for exact tokens (course numbers, instructor names, dates), not for word variants like Kurs/Kurse.",
        default: "Vector — pure semantic search (default)",
        rerank: "Rerank — vector search, then rerank results",
        hybrid: "Hybrid — fuse vector + keyword (BM25) search",
        hybrid_rerank:
          "Hybrid + Rerank — fuse vector + keyword, then rerank (recommended)",
      },
      provider: {
        title: "Reranker Provider",
        description:
          "The external reranking service wire format. Leave as Native to use the built-in on-device reranker.",
        native: "Native — built-in on-device reranker",
        cohere: "Cohere-compatible (LiteLLM, vLLM, Jina, Infinity, Voyage)",
        tei: "TEI — HuggingFace Text-Embeddings-Inference",
      },
      basePath: {
        title: "Reranker Base URL",
        description:
          "The base URL of your reranker service (e.g. http://localhost:8080). In Docker, use the service name (http://vllm-reranker:8000), not localhost. /rerank is appended if you omit it.",
      },
      model: {
        title: "Reranker Model",
        description: "The model name passed to the reranker service.",
      },
      apiKey: {
        title: "Reranker API Key",
        description:
          "Optional bearer token sent to the reranker service. Leave blank for a trusted in-cluster or shared reranker container.",
        placeholder: "sk-... (leave blank if not required)",
      },
      candidates: {
        title: "Retrieval Candidates",
        description:
          "Total number of candidates sent to the reranker (1-500). 100+ is fine on a GPU; the native CPU reranker becomes very slow at high values.",
      },
      advanced: "Advanced settings",
      timeout: {
        title: "Reranker Timeout (ms)",
        description:
          "How long to wait for the reranker service before continuing without reranking (500-60000 ms). Only affects the failure case, not normal operation.",
      },
      weight: {
        title: "Hybrid Vector Weight (alpha)",
        description:
          "Weight for the vector arm in RRF fusion (0-1). Higher favors semantic; lower favors keyword. Ranks for real only in hybrid mode (without reranker); with a reranker it merely orders the degradation fallback.",
      },
      armSplit: {
        title: "Nomination Split (vector share)",
        description:
          "How the retrieval-candidate budget is split between the arms in hybrid+rerank mode (0.1-0.9). 0.5 = equal halves; raise for semantics-heavy corpora, lower for keyword-heavy ones. Does not weight results — the reranker judges all nominees purely by relevance.",
      },
      instruction: {
        title: "Reranker Instruction",
        description:
          "Optional instruction prepended to the query for instruction-tuned rerankers. Placeholders: {date} = today's date with weekday (German, e.g. “Dienstag, 22.09.2026”), {datetime} as in the system prompt — required for the reranker to resolve relative time expressions (“next week”, “end of October”).",
        placeholder:
          "e.g. Today is {date}. Only a course matching the query's topic, location, date range and time of day is relevant.",
      },
    },
    trace: {
      title: "Search diagnostics (trace)",
      description:
        "Writes full per-search metrics (both retrieval arms, RRF fusion, reranker latency and rank shifts) as JSONL to storage/search-traces/. Documents appear as ID/title/scores only. Use “incl. query text” on test containers only.",
      off: "Off (default)",
      on: "On (without query text)",
      full: "On, incl. query text (test only!)",
    },
    metadataFilters: {
      title: "Course-data filter (time, price, status, format, location)",
      description:
        "Works automatically only in workspaces whose documents carry course metadata from the Kufer course feed. There a short AI call (about 0.3 s, in parallel to retrieval) detects constraints such as „this quarter“, „under €50“ or „online only“ and pre-filters retrieval. Nothing happens in other workspaces. The location list is maintained automatically by the pipeline.",
      active: "Active",
      workspace:
        "Workspace „{{name}}“: {{entries}} course entries with metadata",
      locations: "Location list: {{count}} locations",
      stats:
        "Last 24 h (since restart): {{count}} requests · median {{median}} · {{timeouts}} timeouts · {{errors}} errors",
      inactive: "Not active — no workspace with course metadata.",
      disabled: "Disabled by the operator.",
      unavailable: "Status unavailable.",
    },
  },

  // Vector Database
  vector: {
    title: "Vector Database",
    description:
      "These are the credentials and settings for how your AnythingLLM instance will function. It's important these keys are current and correct.",
    provider: {
      title: "Vector Database Provider",
      description: "There is no configuration needed for LanceDB.",
    },
  },

  // Embeddable Chat Widgets
  embeddable: {
    title: "Embeddable Chat Widgets",
    description:
      "Embeddable chat widgets are public facing chat interfaces that are tied to a single workspace. These allow you to build workspaces that then you can publish to the world.",
    create: "Create embed",
    table: {
      workspace: "Workspace",
      chats: "Sent Chats",
      active: "Active Domains",
      created: "Created",
    },
  },

  "embed-row": {
    code: "Code",
    disable: "Disable",
    enable: "Enable",
    "clear-chats": "Clear Chats",
    "clear-chats-hint": "Clear all chats for this embed (GDPR)",
    delete: "Delete",
    disabled: "Embed has been disabled.",
    enabled: "Embed is active.",
    deleted: "Embed has been removed from the system.",
    "chats-cleared": "{{count}} chat(s) successfully cleared.",
    "no-chats": "No chats to clear.",
    "all-domains": "all",
    "confirm-disable":
      "Are you sure you want to disable this embed?\n\nOnce disabled, the chatbot will be hidden on your website.",
    "confirm-delete":
      "Are you sure you want to delete this embed?\n\nOnce deleted, the chatbot will no longer work on your website.\n\nThis action cannot be undone.",
    "confirm-clear-chats":
      "Are you sure you want to clear all {{count}} chat(s) for this embed?\n\nThis action cannot be undone.",
  },

  "embed-modal": {
    "update-title": "Update Embed",
    "create-title": "Create New Embed for Workspace",
    "update-success": "Embed updated successfully.",
    "no-chats": "No chats to clear.",
    "confirm-clear-chats":
      "Are you sure you want to clear all {{count}} chat(s) for this embed?\n\nThis action cannot be undone.",
    "chats-cleared": "{{count}} chat(s) successfully cleared.",
    "clear-error": "Failed to clear chats.",
    "clear-chats-hint": "Manually clear all chats for this embed.",
    "clear-chats-button": "Clear {{count}} chat(s)",
    cancel: "Cancel",
    "update-button": "Update Embed",
    "create-button": "Create Embed",
    workspace: {
      label: "Workspace",
      hint: "This is the workspace your chat window will be based on. All default settings will be inherited from the workspace unless overridden by this configuration.",
    },
    "chat-mode": {
      label: "Allowed Chat Method",
      hint: "Set how your chatbot should operate. Query means it will only respond when a document helps answer the query. Chat opens the conversation to general questions and can answer queries entirely unrelated to your workspace.",
      chat: "Chat: Respond to all questions regardless of context",
      query:
        "Query: Only respond to chats related to documents in the workspace",
    },
    domains: {
      label: "Restrict Requests by Domain",
      hint: "This filter will block any requests that come from a domain other than those listed below. Leaving this empty allows anyone to use your embed on any website.",
      placeholder: "https://mysite.com, https://anythingllm.com",
    },
    // widget-grenzen-kontakt (§11 E4): counted per calendar day, not over
    // 24 hours; only an admin sees the message history
    "max-chats-day": {
      label: "Questions from all visitors per day",
      hint: "This is how many questions the chatbot answers in total on one calendar day. 0 or empty: unlimited.",
    },
    "max-chats-session": {
      label: "Questions per visitor per day",
      hint: "This is how many questions one visitor can ask on one calendar day. Recommended: at least 10. 0 or empty: unlimited.",
    },
    "message-limit": {
      label: "Message history for the model",
      hint: "Earlier messages the model receives as context. Default and tested value: 2. Higher values lead to more wrong answers.",
    },
    "chat-retention": {
      label: "Chat Retention Period (GDPR)",
      hint: "Automatic deletion after the retention period expires. Default is unlimited retention.",
      never: "Unlimited",
      days: "Days",
    },
    "model-override": {
      label: "Enable Dynamic Model Usage",
      hint: "Allow setting the preferred LLM model to override the workspace default.",
    },
    "temperature-override": {
      label: "Enable Dynamic LLM Temperature",
      hint: "Allow setting the LLM temperature to override the workspace default.",
    },
    "prompt-override": {
      label: "Enable Prompt Override",
      hint: "Allow setting the system prompt to override the workspace default.",
    },
    "script-info":
      "After creating an embed, you will receive a link that you can publish on your website with a simple &lt;script&gt; tag.",
  },
  "chat-row": {
    "view-thoughts": "View Thoughts",
  },

  security: {
    title: "Security",
    multiuser: {
      title: "Multi-User Mode",
      description:
        "Set up your instance to support your team by activating Multi-User Mode.",
      enable: {
        "is-enable": "Multi-User Mode is Enabled",
        enable: "Enable Multi-User Mode",
        description:
          "By default, you will be the only admin. As an admin you will need to create accounts for all new users or admins. Do not lose your password as only an Admin user can reset passwords.",
        username: "Admin account username",
        password: "Admin account password",
      },
    },
    password: {
      title: "Password Protection",
      description:
        "Protect your AnythingLLM instance with a password. If you forget this there is no recovery method so ensure you save this password.",
      "password-label": "Instance Password",
    },
  },

  // Event Logs
  event: {
    title: "Event Logs",
    description:
      "View all actions and events happening on this instance for monitoring.",
    clear: "Clear Event Logs",
    table: {
      type: "Event Type",
      user: "User",
      occurred: "Occurred At",
    },
  },

  // Privacy & Data-Handling
  privacy: {
    title: "Privacy & Data-Handling",
    description:
      "This is your configuration for how connected third party providers and AnythingLLM handle your data.",
    llm: "LLM Provider",
    embedding: "Embedding Preference",
    vector: "Vector Database",
    anonymous: "Anonymous Telemetry Enabled",
  },

  connectors: {
    "search-placeholder": "Search data connectors",
    "no-connectors": "No data connectors found.",
    obsidian: {
      name: "Obsidian",
      description: "Import Obsidian vault in a single click.",
      vault_location: "Vault Location",
      vault_description:
        "Select your Obsidian vault folder to import all notes and their connections.",
      selected_files: "Found {{count}} markdown files",
      importing: "Importing vault...",
      import_vault: "Import Vault",
      processing_time:
        "This may take a while depending on the size of your vault.",
      vault_warning:
        "To avoid any conflicts, make sure your Obsidian vault is not currently open.",
    },
    github: {
      name: "GitHub Repo",
      description:
        "Import an entire public or private GitHub repository in a single click.",
      URL: "GitHub Repo URL",
      URL_explained: "Url of the GitHub repo you wish to collect.",
      token: "GitHub Access Token",
      optional: "optional",
      token_explained: "Access Token to prevent rate limiting.",
      token_explained_start: "Without a ",
      token_explained_link1: "Personal Access Token",
      token_explained_middle:
        ", the GitHub API may limit the number of files that can be collected due to rate limits. You can ",
      token_explained_link2: "create a temporary Access Token",
      token_explained_end: " to avoid this issue.",
      ignores: "File Ignores",
      git_ignore:
        "List in .gitignore format to ignore specific files during collection. Press enter after each entry you want to save.",
      task_explained:
        "Once complete, all files will be available for embedding into workspaces in the document picker.",
      branch: "Branch you wish to collect files from.",
      branch_loading: "-- loading available branches --",
      branch_explained: "Branch you wish to collect files from.",
      token_information:
        "Without filling out the <b>GitHub Access Token</b> this data connector will only be able to collect the <b>top-level</b> files of the repo due to GitHub's public API rate-limits.",
      token_personal:
        "Get a free Personal Access Token with a GitHub account here.",
    },
    gitlab: {
      name: "GitLab Repo",
      description:
        "Import an entire public or private GitLab repository in a single click.",
      URL: "GitLab Repo URL",
      URL_explained: "URL of the GitLab repo you wish to collect.",
      token: "GitLab Access Token",
      optional: "optional",
      token_explained: "Access Token to prevent rate limiting.",
      token_description:
        "Select additional entities to fetch from the GitLab API.",
      token_explained_start: "Without a ",
      token_explained_link1: "Personal Access Token",
      token_explained_middle:
        ", the GitLab API may limit the number of files that can be collected due to rate limits. You can ",
      token_explained_link2: "create a temporary Access Token",
      token_explained_end: " to avoid this issue.",
      fetch_issues: "Fetch Issues as Documents",
      ignores: "File Ignores",
      git_ignore:
        "List in .gitignore format to ignore specific files during collection. Press enter after each entry you want to save.",
      task_explained:
        "Once complete, all files will be available for embedding into workspaces in the document picker.",
      branch: "Branch you wish to collect files from",
      branch_loading: "-- loading available branches --",
      branch_explained: "Branch you wish to collect files from.",
      token_information:
        "Without filling out the <b>GitLab Access Token</b> this data connector will only be able to collect the <b>top-level</b> files of the repo due to GitLab's public API rate-limits.",
      token_personal:
        "Get a free Personal Access Token with a GitLab account here.",
    },
    youtube: {
      name: "YouTube Transcript",
      description:
        "Import the transcription of an entire YouTube video from a link.",
      URL: "YouTube Video URL",
      URL_explained_start:
        "Enter the URL of any YouTube video to fetch its transcript. The video must have ",
      URL_explained_link: "closed captions",
      URL_explained_end: " available.",
      task_explained:
        "Once complete, the transcript will be available for embedding into workspaces in the document picker.",
      language: "Transcript Language",
      language_explained:
        "Select the language of the transcript you want to collect.",
      loading_languages: "-- loading available languages --",
    },
    "website-depth": {
      name: "Bulk Link Scraper",
      description: "Scrape a website and its sub-links up to a certain depth.",
      URL: "Website URL",
      URL_explained: "URL of the website you want to scrape.",
      depth: "Crawl Depth",
      depth_explained:
        "This is the number of child-links that the worker should follow from the origin URL.",
      max_pages: "Maximum Pages",
      max_pages_explained: "Maximum number of links to scrape.",
      task_explained:
        "Once complete, all scraped content will be available for embedding into workspaces in the document picker.",
    },
    confluence: {
      name: "Confluence",
      description: "Import an entire Confluence page in a single click.",
      deployment_type: "Confluence deployment type",
      deployment_type_explained:
        "Determine if your Confluence instance is hosted on Atlassian cloud or self-hosted.",
      base_url: "Confluence base URL",
      base_url_explained: "This is the base URL of your Confluence space.",
      space_key: "Confluence space key",
      space_key_explained:
        "This is the spaces key of your confluence instance that will be used. Usually begins with ~",
      username: "Confluence Username",
      username_explained: "Your Confluence username",
      auth_type: "Confluence Auth Type",
      auth_type_explained:
        "Select the authentication type you want to use to access your Confluence pages.",
      auth_type_username: "Username and Access Token",
      auth_type_personal: "Personal Access Token",
      token: "Confluence Access Token",
      token_explained_start:
        "You need to provide an access token for authentication. You can generate an access token",
      token_explained_link: "here",
      token_desc: "Access token for authentication",
      pat_token: "Confluence Personal Access Token",
      pat_token_explained: "Your Confluence personal access token.",
      bypass_ssl: "Bypass SSL Certificate Validation",
      bypass_ssl_explained:
        "Enable this option to bypass SSL certificate validation for self-hosted confluence instances with self-signed certificate",
      task_explained:
        "Once complete, the page content will be available for embedding into workspaces in the document picker.",
    },

    manage: {
      documents: "Documents",
      "data-connectors": "Data Connectors",
      "desktop-only":
        "Editing these settings are only available on a desktop device. Please access this page on your desktop to continue.",
      dismiss: "Dismiss",
      editing: "Editing",
    },
    directory: {
      "my-documents": "My Documents",
      "new-folder": "New Folder",
      "search-document": "Search for document",
      "no-documents": "No Documents",
      "move-workspace": "Move to Workspace",
      name: "Name",
      "delete-confirmation":
        "Are you sure you want to delete these files and folders?\nThis will remove the files from the system and remove them from any existing workspaces automatically.\nThis action is not reversible.",
      "removing-message":
        "Removing {{count}} documents and {{folderCount}} folders. Please wait.",
      "move-success": "Successfully moved {{count}} documents.",
      date: "Date",
      type: "Type",
      no_docs: "No Documents",
      select_all: "Select All",
      deselect_all: "Deselect All",
      remove_selected: "Remove Selected",
      costs: "*One time cost for embeddings",
      save_embed: "Save and Embed",
    },
    upload: {
      "processor-offline": "Document Processor Unavailable",
      "processor-offline-desc":
        "We can't upload your files right now because the document processor is offline. Please try again later.",
      "click-upload": "Click to upload or drag and drop",
      "file-types":
        "supports text files, csv's, spreadsheets, audio files, and more!",
      "or-submit-link": "or submit a link",
      "placeholder-link": "https://example.com",
      fetching: "Fetching...",
      "fetch-website": "Fetch website",
      "privacy-notice":
        "These files will be uploaded to the document processor running on this AnythingLLM instance. These files are not sent or shared with a third party.",
    },
    pinning: {
      what_pinning: "What is document pinning?",
      pin_explained_block1:
        "When you <b>pin</b> a document in AnythingLLM we will inject the entire content of the document into your prompt window for your LLM to fully comprehend.",
      pin_explained_block2:
        "This works best with <b>large-context models</b> or small files that are critical to its knowledge-base.",
      pin_explained_block3:
        "If you are not getting the answers you desire from AnythingLLM by default then pinning is a great way to get higher quality answers in a click.",
      accept: "Okay, got it",
    },
    watching: {
      what_watching: "What does watching a document do?",
      watch_explained_block1:
        "When you <b>watch</b> a document in AnythingLLM we will <i>automatically</i> sync your document content from it's original source on regular intervals. This will automatically update the content in every workspace where this file is managed.",
      watch_explained_block2:
        "This feature currently supports online-based content and will not be available for manually uploaded documents.",
      watch_explained_block3_start:
        "You can manage what documents are watched from the ",
      watch_explained_block3_link: "File manager",
      watch_explained_block3_end: " admin view.",
      accept: "Okay, got it",
    },
  },

  chat_window: {
    welcome: "Welcome to your new workspace.",
    get_started: "To get started either",
    get_started_default: "To get started",
    upload: "upload a document",
    or: "or",
    attachments_processing: "Attachments are processing. Please wait...",
    send_chat: "send a chat.",
    send_message: "Send a message",
    attach_file: "Attach a file to this chat",
    slash: "View all available slash commands for chatting.",
    agents: "View all available agents you can use for chatting.",
    text_size: "Change text size.",
    microphone: "Speak your prompt.",
    send: "Send prompt message to workspace",
    tts_speak_message: "TTS Speak message",
    copy: "Copy",
    regenerate: "Regenerate",
    regenerate_response: "Regenerate response",
    good_response: "Good response",
    more_actions: "More actions",
    hide_citations: "Hide citations",
    show_citations: "Show citations",
    pause_tts_speech_message: "Pause TTS speech of message",
    fork: "Fork",
    delete: "Delete",
    save_submit: "Save & Submit",
    cancel: "Cancel",
    edit_prompt: "Edit prompt",
    edit_response: "Edit response",
    at_agent: "@agent",
    default_agent_description: " - the default agent for this workspace.",
    custom_agents_coming_soon: "custom agents are coming soon!",
    slash_reset: "/reset",
    preset_reset_description: "Clear your chat history and begin a new chat",
    add_new_preset: " Add New Preset",
    command: "Command",
    your_command: "your-command",
    placeholder_prompt:
      "This is the content that will be injected in front of your prompt.",
    description: "Description",
    placeholder_description: "Responds with a poem about LLMs.",
    save: "Save",
    small: "Small",
    normal: "Normal",
    large: "Large",
    workspace_llm_manager: {
      search: "Search LLM providers",
      loading_workspace_settings: "Loading workspace settings...",
      available_models: "Available Models for {{provider}}",
      available_models_description: "Select a model to use for this workspace.",
      save: "Use this model",
      saving: "Setting model as workspace default...",
      missing_credentials: "This provider is missing credentials!",
      missing_credentials_description: "Click to set up credentials",
    },
  },

  profile_settings: {
    edit_account: "Edit Account",
    profile_picture: "Profile Picture",
    remove_profile_picture: "Remove Profile Picture",
    username: "Username",
    new_password: "New Password",
    password_description: "Password must be at least 8 characters long",
    cancel: "Cancel",
    update_account: "Update Account",
    theme: "Theme Preference",
    language: "Preferred language",
    failed_upload: "Failed to upload profile picture: {{error}}",
    upload_success: "Profile picture uploaded.",
    failed_remove: "Failed to remove profile picture: {{error}}",
    profile_updated: "Profile updated.",
    failed_update_user: "Failed to update user: {{error}}",
    account: "Account",
    support: "Support",
    signout: "Sign out",
  },

  "keyboard-shortcuts": {
    title: "Keyboard Shortcuts",
    shortcuts: {
      settings: "Open Settings",
      workspaceSettings: "Open Current Workspace Settings",
      home: "Go to Home",
      workspaces: "Manage Workspaces",
      apiKeys: "API Keys Settings",
      llmPreferences: "LLM Preferences",
      chatSettings: "Chat Settings",
      help: "Show keyboard shortcuts help",
      showLLMSelector: "Show workspace LLM Selector",
    },
  },
  community_hub: {
    publish: {
      system_prompt: {
        success_title: "Success!",
        success_description:
          "Your System Prompt has been published to the Community Hub!",
        success_thank_you: "Thank you for sharing to the Community!",
        view_on_hub: "View on Community Hub",
        modal_title: "Publish System Prompt",
        name_label: "Name",
        name_description: "This is the display name of your system prompt.",
        name_placeholder: "My System Prompt",
        description_label: "Description",
        description_description:
          "This is the description of your system prompt. Use this to describe the purpose of your system prompt.",
        tags_label: "Tags",
        tags_description:
          "Tags are used to label your system prompt for easier searching. You can add multiple tags. Max 5 tags. Max 20 characters per tag.",
        tags_placeholder: "Type and press Enter to add tags",
        visibility_label: "Visibility",
        public_description: "Public system prompts are visible to everyone.",
        private_description: "Private system prompts are only visible to you.",
        publish_button: "Publish to Community Hub",
        submitting: "Publishing...",
        submit: "Publish to Community Hub",
        prompt_label: "Prompt",
        prompt_description:
          "This is the actual system prompt that will be used to guide the LLM.",
        prompt_placeholder: "Enter your system prompt here...",
      },
      agent_flow: {
        public_description: "Public agent flows are visible to everyone.",
        private_description: "Private agent flows are only visible to you.",
        success_title: "Success!",
        success_description:
          "Your Agent Flow has been published to the Community Hub!",
        success_thank_you: "Thank you for sharing to the Community!",
        view_on_hub: "View on Community Hub",
        modal_title: "Publish Agent Flow",
        name_label: "Name",
        name_description: "This is the display name of your agent flow.",
        name_placeholder: "My Agent Flow",
        description_label: "Description",
        description_description:
          "This is the description of your agent flow. Use this to describe the purpose of your agent flow.",
        tags_label: "Tags",
        tags_description:
          "Tags are used to label your agent flow for easier searching. You can add multiple tags. Max 5 tags. Max 20 characters per tag.",
        tags_placeholder: "Type and press Enter to add tags",
        visibility_label: "Visibility",
        publish_button: "Publish to Community Hub",
        submitting: "Publishing...",
        submit: "Publish to Community Hub",
        privacy_note:
          "Agent flows are always uploaded as private to protect any sensitive data. You can change the visibility in the Community Hub after publishing. Please verify your flow does not contain any sensitive or private information before publishing.",
      },
      slash_command: {
        success_title: "Success!",
        success_description:
          "Your Slash Command has been published to the Community Hub!",
        success_thank_you: "Thank you for sharing to the Community!",
        view_on_hub: "View on Community Hub",
        modal_title: "Publish Slash Command",
        name_label: "Name",
        name_description: "This is the display name of your slash command.",
        name_placeholder: "My Slash Command",
        description_label: "Description",
        description_description:
          "This is the description of your slash command. Use this to describe the purpose of your slash command.",
        command_label: "Command",
        command_description:
          "This is the slash command that users will type to trigger this preset.",
        command_placeholder: "my-command",
        tags_label: "Tags",
        tags_description:
          "Tags are used to label your slash command for easier searching. You can add multiple tags. Max 5 tags. Max 20 characters per tag.",
        tags_placeholder: "Type and press Enter to add tags",
        visibility_label: "Visibility",
        public_description: "Public slash commands are visible to everyone.",
        private_description: "Private slash commands are only visible to you.",
        publish_button: "Publish to Community Hub",
        submitting: "Publishing...",
        prompt_label: "Prompt",
        prompt_description:
          "This is the prompt that will be used when the slash command is triggered.",
        prompt_placeholder: "Enter your prompt here...",
      },
      generic: {
        unauthenticated: {
          title: "Authentication Required",
          description:
            "You need to authenticate with the AnythingLLM Community Hub before publishing items.",
          button: "Connect to Community Hub",
        },
      },
    },
  },
  "embed-analytics": {
    title: "Analytics Dashboard",
    "load-error": "Error loading analytics data.",
    loading: "Loading …",
    "no-value": "n/a",
    "all-time": "All Time",
    "statistics-title": "STATISTICS",
    stats: {
      "total-chats": "AI Messages",
      conversations: "Conversations",
      "words-prompt": "Words in Requests",
      "avg-per-conv": "Avg per Conversation",
      "conversations-label": "Conversations",
      "conversations-desc": "Total number of conversations",
      "messages-label": "Messages",
      "messages-desc": "Total number of chat messages",
      "avg-messages-label": "Avg Messages",
      "avg-messages-desc": "Average messages per conversation",
      "avg-words-prompt-label": "Avg Words/Request",
      "avg-words-prompt-desc": "Average word count per user request",
      "avg-words-response-label": "Avg Words/Response",
      "avg-words-response-desc": "Average word count per AI response",
      "max-words-prompt-label": "Max Words (Request)",
      "max-words-prompt-desc": "Longest user request (outlier indicator)",
      "show-technical": "Show technical details",
      "technical-note":
        "Calculated from the conversation contents that still exist in the selected period, without deleted messages and messages cleared by the visitor. The figures above count every message.",
      "feedback-positive-label": "Positive",
      "feedback-positive-desc": "Positively rated responses",
      "feedback-negative-label": "Negative",
      "feedback-negative-desc": "Negatively rated responses",
      "feedback-satisfaction-label": "Satisfaction",
      "feedback-satisfaction-desc": "Share of positive ratings",
      "feedback-none": "No ratings available",
    },
    "conversations-title": "CONVERSATIONS",
    "conversation-number": "Conversation #{{id}}",
    messages: "Messages",
    "no-conversations": "No conversations available.",
    "session-copied": "Session ID copied!",
    "retention-notice":
      "GDPR data deletion active: retention {{days}} days, chats expire on {{expiryDate}}",
    "select-embed": "Select widget",
    "embed-label": {
      unnamed: "Widget {{id}}",
      suffix: "· Widget {{id}}",
    },
    "retention-line_one":
      "Conversation contents are deleted after {{count}} day. The counts are kept.",
    "retention-line_other":
      "Conversation contents are deleted after {{count}} days. The counts are kept.",
    "widget-label": "Widget",
    "widget-not-found":
      "This widget was not found, or you do not have access to it.",
    "no-widget": {
      title: "No widget yet",
      description:
        "As soon as a widget has been created and embedded under “Widgets”, its conversations appear here.",
      link: "Go to widgets",
    },
    kpi: {
      "aria-label": "Key figures for the selected period",
      messages: "Messages",
      conversations: "Conversations",
      "avg-per": {
        hour: "Avg. {{value}} per hour",
        day: "Avg. {{value}} per day",
        week: "Avg. {{value}} per week",
        month: "Avg. {{value}} per month",
      },
      "avg-per-conversation": "Avg. {{value}} messages per conversation",
      "no-ratings": "No ratings",
      "show-negative": "Show affected conversations",
      "conversations-hint":
        "Conversations started in the period. The list below only shows conversations whose contents still exist. The numbers may therefore differ.",
      ratings: "Ratings",
      "rated-share": "{{value}} % of responses rated",
      "positive-count": "{{value}} positive",
      "negative-count": "{{value}} negative",
      "negative-action": "{{value}} negative: Show affected conversations",
      "positive-action": "{{value}} positive: Show affected conversations",
      satisfaction: "Satisfaction",
      "satisfaction-value": "{{value}} %",
      "satisfaction-of": "{{positive}} of {{total}} ratings positive",
      "few-ratings": "Too few ratings ({{count}})",
    },
    compare: {
      toggle: "Compare with previous period",
      legend: {
        label: "Legend",
        current: "Selected period",
        previous: "Previous period",
      },
      range: "{{from}}–{{to}}",
      change: "{{change}} % vs. previous period ({{previous}})",
      "change-points_one":
        "{{change}} point vs. previous period ({{previous}} %)",
      "change-points_other":
        "{{change}} points vs. previous period ({{previous}} %)",
      "previous-value": "Previous period: {{value}}",
      "previous-bucket": "Previous period: {{period}} · {{value}}",
      "previous-range": "Previous period: {{range}}",
      "change-range": "Change compared with the previous period {{range}}.",
      running:
        "The selected period is still running. The change is preliminary.",
      unavailable: "No comparison available",
      "unavailable-since":
        "No comparison available: the previous period begins before {{date}}, the first day with counts.",
      "unavailable-no-counts":
        "No comparison available: there are no counts for the previous period.",
      summary:
        "Previous period {{range}} as a dotted line: total {{total}}, highest value {{max}}.",
      table: {
        messages: "Messages (previous period)",
        conversations: "Conversations (previous period)",
        period: "Section in the previous period",
      },
    },
    chart: {
      metric: {
        messages: "Messages",
        conversations: "Conversations",
      },
      "metric-switch": "Displayed measure",
      per: {
        hour: "per hour",
        day: "per day",
        week: "per week",
        month: "per month",
      },
      "as-table": "As table",
      "counts-since": "Counts are available from {{date}}",
      summary:
        "Column chart: {{metric}} {{per}}, {{from}} to {{to}}. Total {{total}}, highest value {{max}}.",
      "keyboard-hint": "Use the arrow keys to move between the columns.",
      "filter-hint":
        "Enter shows only the conversations of this section in the list.",
      tooltip: "{{period}} · {{value}}",
      value: {
        messages_one: "{{formatted}} message",
        messages_other: "{{formatted}} messages",
        conversations_one: "{{formatted}} conversation",
        conversations_other: "{{formatted}} conversations",
      },
      period: {
        hour: "{{day}}, {{from}}:00–{{to}}:00",
        week: "CW {{week}}",
        "week-range": "{{period}} ({{start}}–{{end}})",
        "partial-from": "{{period}}, from {{start}}",
        "partial-until": "{{period}}, until {{end}}",
        "partial-between": "{{period}}, {{start}} to {{end}}",
      },
      tick: {
        hour: "{{hour}}:00",
      },
      empty: {
        range: "No messages in the selected period",
        conversations: "No conversation was started in the selected period",
        widget:
          "No messages have been counted for this widget yet. Check under “Widgets” whether it is embedded and active.",
        "widget-link": "Go to widgets",
        error: "The counts could not be loaded.",
      },
      table: {
        caption: "Messages and conversations {{per}}",
        period: "Period",
        messages: "Messages",
        conversations: "Conversations",
        total: "Total",
      },
    },
    "weekday-hour": {
      title: "When do your visitors write?",
      subtitle: "Messages by weekday and time of day, {{from}}–{{to}}",
      summary:
        "Grid with 7 weekdays and 24 hours: messages by weekday and time of day, {{from}} to {{to}}. Total {{total}}, highest value {{max}} ({{peak}}).",
      "keyboard-hint": "Use the arrow keys to move between the cells.",
      hours: "{{from}}:00–{{to}}:00",
      "hour-tick": "{{hour}}:00",
      slot: "{{weekday}}, {{hours}}",
      tooltip: "{{slot}}: {{value}}",
      peak: {
        label: "Busiest time slot",
        "tie-slot": "{{value}} · tied with {{slot}}",
        "tie-count_one": "{{value}} · tied with {{count}} other time slot",
        "tie-count_other": "{{value}} · tied with {{count}} other time slots",
      },
      outside: {
        label: "Outside {{from}}–{{to}}, {{hours}}",
        value: "{{percent}}% of messages",
        note: "Public holidays count as normal weekdays.",
      },
      legend: {
        label: "Legend: messages per cell",
        less: "fewer",
        more: "more",
        range: "{{from}}–{{to}}",
        unused: "n/a",
      },
      hint: {
        "short-range": "Please select at least {{days}} days for this view",
        "few-messages":
          "Too few messages for a reliable pattern (at least {{messages}})",
      },
      table: {
        caption: "Messages by weekday and time of day",
        weekday: "Weekday",
        hours: "Hour starting at …:00",
        total: "Total",
      },
    },
    list: {
      title: "Conversations",
      jump_one: "View {{formatted}} conversation",
      jump_other: "View {{formatted}} conversations",
      "jump-pending": "View conversations",
      "to-overview": "To overview",
      "jump-negative_one": "View {{formatted}} negatively rated conversation",
      "jump-negative_other":
        "View {{formatted}} negatively rated conversations",
      "jump-positive_one": "View {{formatted}} positively rated conversation",
      "jump-positive_other":
        "View {{formatted}} positively rated conversations",
      "jump-bucket_one": "View {{formatted}} conversation from “{{period}}”",
      "jump-bucket_other": "View {{formatted}} conversations from “{{period}}”",
      "jump-filtered_one": "View {{formatted}} filtered conversation",
      "jump-filtered_other": "View {{formatted}} filtered conversations",
      viewable_one: "{{formatted}} viewable",
      viewable_other: "{{formatted}} viewable",
      "viewable-of_one": "{{formatted}} of {{total}} viewable",
      "viewable-of_other": "{{formatted}} of {{total}} viewable",
      "viewable-hint":
        "Conversations whose contents still exist and have not been cleared by the visitor. The key figure “Conversations” counts all conversations started in the period.",
      "only-bucket": "Only {{period}}",
      "clear-bucket": "Remove filter “{{period}}”",
      "only-feedback": "Filter: {{filter}}",
      "clear-feedback": "Remove filter “{{filter}}”",
      "deleted-hint":
        "Older contents were deleted according to the retention period.",
      "content-gap_one":
        "{{counted}} conversation counted, {{viewable}} of them viewable. Contents may have been deleted (retention period, cleared by the visitor or deleted here). The key figures keep counting.",
      "content-gap_other":
        "{{counted}} conversations counted, {{viewable}} of them viewable. Contents may have been deleted (retention period, cleared by the visitor or deleted here). The key figures keep counting.",
    },
    // KIE-538
    export: {
      button: "Export",
      "menu-label": "Export format",
      csv: "CSV (for Excel)",
      json: "JSON",
      hint: "Exports the conversations of the current selection (widget, period and filter).",
      running: "Exporting …",
      success: "Export saved: {{filename}}",
      error: "The export failed. Please try again.",
      "too-many":
        "Too many matches to export: at most {{max}} conversations. Please narrow the search, filter or period.",
    },
    delete: {
      conversation: "Delete conversation",
      visitor: "Delete all conversations of this visitor",
      "first-question": "First question",
      "confirm-title": "Delete conversation?",
      "confirm-count_one":
        "The conversation with {{formatted}} message will be deleted permanently.",
      "confirm-count_other":
        "The conversation with {{formatted}} messages will be deleted permanently.",
      "confirm-note":
        "This cannot be undone. Key figures, chart and quota remain unchanged.",
      "confirm-unknown": "The conversation will be deleted permanently.",
      "visitor-title": "Delete all conversations of this visitor?",
      "visitor-count_one":
        "The same browser has {{conversations}} conversation with {{messages}} messages in this widget. It will be deleted permanently.",
      "visitor-count_other":
        "The same browser has {{conversations}} conversations with {{messages}} messages in total in this widget. All of them will be deleted permanently.",
      "visitor-changed":
        "The conversations have changed in the meantime. Nothing was deleted. Please check the new numbers and confirm again.",
      "visitor-note":
        "This includes conversations the visitor has cleared in the widget, which no longer appear in this list. Conversations from other browsers are kept.",
      confirm: "Delete permanently",
      cancel: "Cancel",
      deleting: "Deleting …",
      success_one: "Conversation deleted ({{formatted}} message).",
      success_other: "Conversation deleted ({{formatted}} messages).",
      "visitor-success_one":
        "{{conversations}} conversation deleted ({{messages}} messages).",
      "visitor-success_other":
        "{{conversations}} conversations deleted ({{messages}} messages).",
      error: "The conversation could not be deleted.",
      gone: "This conversation no longer exists. It has been deleted in the meantime. The list now shows the current state.",
      busy: "The database was busy. Nothing was deleted. Please confirm again in a few seconds.",
      timeout:
        "The server did not respond in time. Please check the list in a few seconds to see whether the conversation is still there, and delete it again if needed.",
    },
    conversations: {
      "only-negative": "Rated negative",
      "only-negative-short": "Negative",
      "only-negative-hint":
        "Show only conversations with a negatively rated response",
      "no-negative": "No conversations with negative feedback.",
      "negative-count_one": "{{count}} negative rating",
      "negative-count_other": "{{count}} negative ratings",
      "only-positive": "Rated positive",
      "only-positive-short": "Positive",
      "only-positive-hint":
        "Show only conversations with a positively rated response",
      "no-positive": "No conversations with positive feedback.",
      "positive-count_one": "{{count}} positive rating",
      "positive-count_other": "{{count}} positive ratings",
      "no-preview": "No preview available",
      "no-messages": "No messages found",
    },
    rows: {
      today: "Today · {{date}}",
      yesterday: "Yesterday · {{date}}",
      questions_one: "{{formatted}} question",
      questions_other: "{{formatted}} questions",
      started: "started on {{date}}",
      reason: "Reason: {{reason}}",
      "load-more": "Load more conversations",
      "loading-more": "Loading …",
      "load-more-failed": "More conversations could not be loaded.",
      all: "All",
      "all-hint": "Show all conversations",
      "filter-group": "Filter by rating",
      new: "New",
      "new-hint": "Last message less than 4 hours ago",
    },
    search: {
      placeholder: "Search questions & answers",
      label: "Search questions, answers and ratings",
      mark: "Search: {{term}}",
      clear: "Clear search “{{term}}”",
      empty: "No conversations with “{{term}}” in the selected period",
      jump_one: "View {{formatted}} conversation with “{{term}}”",
      jump_other: "View {{formatted}} conversations with “{{term}}”",
      "link-too-long":
        "The search term from the link was longer than {{max}} characters and has been shortened.",
      "link-invalid":
        "The search term from the link contained invalid characters and was discarded.",
      quoted: "“{{text}}”",
      "empty-filtered":
        "No conversations with “{{term}}” and filter {{filters}} in the selected period",
      "clear-input": "Clear search field",
    },
    panel: {
      label: "Selected conversation",
      back: "Conversations",
      previous: "Previous conversation",
      next: "Next conversation",
      more: "More actions",
      close: "Close conversation",
      "copy-id": "Copy ID",
      "id-copied": "ID copied",
      "copy-link": "Copy link",
      "link-copied": "Link copied",
      id: "ID {{id}}",
      visitor: "Visitor · {{time}}",
      positive: "Rated positive",
      negative: "Rated negative",
      "positive-count_one": "{{formatted}} rated positive",
      "positive-count_other": "{{formatted}} rated positive",
      "negative-count_one": "{{formatted}} rated negative",
      "negative-count_other": "{{formatted}} rated negative",
      time: "{{time}}",
      span: "{{from}}–{{to}}",
      "span-days": "{{from}} to {{to}}",
      "span-full": "{{from}} to {{to}}",
      outside: "This conversation is outside the selected period",
      "not-found":
        "This conversation was not found, or you do not have access to it.",
      "load-error": "The conversation could not be loaded.",
      retry: "Try again",
      "hidden-hit":
        "“{{term}}” appears in this conversation only in link addresses, markup or hidden thoughts of a response.",
      "not-in-list":
        "This conversation is not in the loaded list. Previous and next are not available.",
      "not-loaded":
        "The list could not be loaded further. Previous and next are not available.",
      "next-not-loaded":
        "The next conversation could not be loaded. Please try again.",
      "quote-open": "“",
      "quote-close": "”",
      "jump-negative": "Jump to the next response rated negative",
      "jump-positive": "Jump to the next response rated positive",
      empty: "No conversation selected",
    },
  },
  "date-picker": {
    today: "Today",
    yesterday: "Yesterday",
    "this-week": "This Week",
    "last-week": "Last Week",
    "this-month": "This Month",
    "last-month": "Last Month",
    all: "All Time",
    apply: "Apply",
    "custom-range": "Select period",
    "last-30-days": "Last 30 days",
    "last-12-months": "Last 12 months",
  },
  "code-snippet-modal": {
    title: "Copy Embed Code",
    close: "Close",
    copied: "Snippet copied to clipboard!",
    "script-comment":
      "Paste this script tag into your website's <head> or <body> tag.",
    "copy-failed": "Copying failed. Please select the text manually.",
    "inline-tag": {
      label: "Optional: display “In der Seite” (in the page)",
      "label-inline": "Display “In der Seite” (in the page)",
      hint: "If “Erscheinungsbild → Aussehen → Darstellung” is set to “In der Seite”, paste this placeholder where the input bar should appear on your page. If the placeholder is missing on a page, the chat window (“Chatfenster”) appears there automatically. The script snippet above stays unchanged.",
      copied: "Placeholder copied.",
    },
    "script-tag": {
      label: "HTML Script Tag Embed Code",
      hint: "Embed your chat widget as a helpdesk chat in the corner of your website.",
      "settings-hint":
        "Appearance and texts are set under “Erscheinungsbild”. Its “Einbau” tab shows the ready-made code; no further data attributes are needed.",
    },
  },
  // Design Center, tab "Einbau" with "In der Seite": warning next to the
  // placeholder (Fixliste 7.22-rc19 F70). {{code}} = placeholder snippet.
  "embed-appearance": {
    "inline-link-warning": {
      title: "Do not put the placeholder inside linked areas",
      placement:
        "Put {{code}} in a regular content area of your page. If the placeholder sits inside a linked block, the input bar cannot be opened reliably. A click then opens the linked page instead. Linked blocks are, for example, a linked card, a teaser, a button or a section with a link setting in the page builder.",
      check:
        "Check in your page builder whether the block or the column has a link setting.",
      right: "Correct:",
      wrong: "Wrong:",
      icon: "Warning",
    },
  },
  billing: {
    customer: {
      "load-error": "Usage data could not be loaded.",
      loading: "Loading usage data...",
      "your-quota": "Your Quota",
      "quota-description": "Overview of your usage in this workspace.",
      "unlimited-quota": "Unlimited Quota",
      "unlimited-description":
        "You can use this workspace without any restrictions.",
      consumed: "Consumed",
      remaining: "Remaining",
      used: "used",
      "billing-cycle": "Billing Cycle",
      "cycle-info-description":
        "Information about your current billing period.",
      "next-cycle-start": "Next Cycle Start",
      day: "day",
      days: "days",
      "cycle-duration": "Cycle Duration",
      "current-cycle": "Current Cycle",
      "quota-exhausted": "Quota Exhausted",
      "quota-exhausted-description":
        "You have reached your message limit for this period. Your quota will be renewed on",
      "quota-almost-exhausted": "Quota Almost Exhausted",
      "quota-almost-description":
        "You have already used {{percentage}}% of your quota. There are {{remaining}} messages remaining until",
      "messages-until": "renewed.",
    },
    admin: {
      "current-usage": "Current Usage",
      "usage-description": "Live view of customer usage for this workspace.",
      "loading-usage": "Loading usage data...",
      consumed: "Consumed",
      remaining: "Remaining",
      unlimited: "Unlimited",
      used: "used",
      "next-cycle-start": "Next Cycle Start",
      day: "day",
      days: "days",
      "cycle-duration": "Cycle Duration",
      "current-cycle": "Current Cycle",
      "api-adjustments": "Manual deductions/credits (API)",
      "no-usage-data": "No usage data available",
      "messages-limit": "Message Limit",
      "messages-limit-description":
        "Maximum number of messages per billing cycle. Leave empty for unlimited.",
      "billing-cycle": "Billing Cycle",
      "cycle-reset-description":
        "The message quota is automatically reset at the configured time.",
      "cycle-start-date": "Cycle Start Date",
      "cycle-duration-label": "Cycle Duration",
      "select-placeholder": "-- Select --",
      "next-cycle-start-label": "Next Cycle Start:",
      "save-success": "Billing settings updated!",
      "save-error": "Error: {{message}}",
      saving: "Saving...",
      "update-workspace": "Update Workspace",
      "info-title": "Note:",
      "info-text":
        "When upgrading, the start date can be set to the current date to reset the cycle immediately. The quota will then start counting from scratch.",
      "limit-reached": "Limit reached",
      "read-only-hint":
        "The limit and billing cycle are managed centrally and cannot be changed here.",
    },
    cycle: {
      "1-month": "1 Month",
      "2-months": "2 Months",
      "3-months": "3 Months (Quarter)",
      "4-months": "4 Months",
      "6-months": "6 Months (Half Year)",
      "12-months": "12 Months (Year)",
      months: "Months",
    },
    "messages-limit": {
      label: "Monthly Message Limit",
      description:
        "Defines the maximum number of messages per month for this workspace. The quota renews monthly.",
      "default-hint":
        "Default: Unlimited. Once the limit is exceeded, no further AI requests will be accepted until the next month.",
      "optional-hint": "Optional. Leave empty for no limit.",
      "unlimited-placeholder": "Unlimited",
    },
  },
  // KB-3: Status-Seite des Kursbestands
  "course-status": {
    title: "Course inventory",
    workspace: "Workspace “{{name}}”",
    widget: "Widget: {{name}}",
    widgets: "Widgets: {{names}}",
    principle:
      "All current courses from your course program are available in the AI advisor. The synchronization runs every hour during the day and once at night.",
    "last-sync": "Last synchronization: {{time}}",
    notice:
      "Since {{date}}: Excluding past courses is currently being optimized.",
    "load-failed": "The status could not be loaded. Please try again later.",
    none: "n/a",
    today: "today, {{time}}",
    yesterday: "yesterday, {{time}}",
    tomorrow: "tomorrow, {{time}}",
    "on-date": "{{date}}, {{time}}",
    "since-date": "{{date}}, {{time}}",
    dot: {
      gelb: "Course inventory: Yellow",
      rot: "Course inventory: Red",
    },
    banner: {
      level: {
        gruen: "OK",
        gelb: "Limited",
        rot: "Disrupted",
      },
      title: {
        aktuell: "Course program up to date",
        unvollstaendig: "Course program incomplete",
        nicht_aktualisiert: "Course program not updated",
        nicht_abrufbar: "Course program not retrievable",
        nicht_eingerichtet: "Synchronization not set up",
      },
      "not-set-up":
        "The synchronization is not set up for this course program.",
      "all-available_one": "1 course is available in the AI advisor.",
      "all-available_other":
        "All {{number}} courses are available in the AI advisor.",
      available:
        "{{available}} of {{offered}} courses are available in the AI advisor.",
      pending_one: "1 new course will be added shortly.",
      pending_other: "{{number}} new courses will be added shortly.",
      missing_one:
        "1 of {{offered}} courses is currently not available in the AI advisor.",
      missing_other:
        "{{number}} of {{offered}} courses are currently not available in the AI advisor.",
      "not-updated": "The course program has not been updated since {{time}}.",
      unreachable:
        "Your course program has not been retrievable from your website since {{time}}.",
      closing:
        "We are taking care of it. If you have any questions, please contact us at {{email}}.",
      "closing-unreachable":
        "We are taking care of it. If the address of your website or your course program has changed, please contact us at {{email}}.",
      "list-not-applied":
        "Until the next successful synchronization, the AI advisor does not hide any courses.",
    },
    kpi: {
      offered: "In the course program",
      count: "In the AI advisor",
      missing: "Missing",
      hidden: "Hidden",
      share: "({{value}} %)",
      "share-small": "(below 1 %)",
    },
    missing: {
      label: "Missing courses",
      title: "Missing courses ({{count}})",
    },
    hidden: {
      label: "Hidden courses",
      title: "Hidden courses ({{count}})",
      description:
        "These courses have ended or are no longer in the course program. The AI advisor does not mention them.",
      from: "from {{date}}",
      "off-website": "This course is no longer available on the website.",
    },
    list: {
      "show-all": "Show all {{count}}",
      "show-less": "Show less",
      truncated: "Showing the first {{shown}} of {{count}}.",
    },
    notify: {
      title: "Email notification",
      intro:
        "We only write to you in case of a serious disruption and at most once a week. Kufer is informed in any case and takes care of it.",
      disruption: {
        label: "Course inventory disruption",
        description:
          "If more than 10\u00a0% of your courses are missing from the AI advisor for at least one day or your course program could not be updated for more than 3 days. Once the course inventory has been in order again for 2 days, you will receive a confirmation.",
      },
      expired: {
        label: "Expired courses on your website",
        description:
          "If more than 10\u00a0% of the courses on your website have already ended. Available as soon as we can detect the end of a course more accurately.",
      },
      recipients: "Recipients",
      save: "Save",
      saving: "Saving …",
      hint: "Separate multiple addresses with commas. Prefilled with your contact address. Administrators and managers can change this.",
      "load-failed":
        "The notification settings could not be loaded. Please try again later.",
      saved: "Notification saved.",
      errors: {
        adresse: "“{{address}}” is not a valid email address.",
        zu_viele: "Please enter at most {{max}} recipients.",
        ungueltig: "The entries are invalid.",
        fehler: "The notification could not be saved.",
      },
    },
  },
};

export default TRANSLATIONS;
