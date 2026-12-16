const { v4 } = require("uuid");
const prisma = require("../utils/prisma");
const { VALID_CHAT_MODE } = require("../utils/chats/stream");
const { courseCountWordValue } = require("../utils/chats/embedStandards");

const EmbedConfig = {
  writable: [
    // Used for generic updates so we can validate keys in request body
    "enabled",
    "allowlist_domains",
    "allow_model_override",
    "allow_temperature_override",
    "allow_prompt_override",
    "max_chats_per_day",
    "max_chats_per_session",
    "chat_mode",
    "workspace_id",
    "message_limit",
    "chat_retention_days",
    "visual_config",
    "history_enabled", // KIE-503
  ],

  new: async function (data, creatorId = null) {
    try {
      const embed = await prisma.embed_configs.create({
        data: {
          uuid: v4(),
          enabled: true,
          chat_mode: validatedCreationData(data?.chat_mode, "chat_mode"),
          allowlist_domains: validatedCreationData(
            data?.allowlist_domains,
            "allowlist_domains"
          ),
          allow_model_override: validatedCreationData(
            data?.allow_model_override,
            "allow_model_override"
          ),
          allow_temperature_override: validatedCreationData(
            data?.allow_temperature_override,
            "allow_temperature_override"
          ),
          allow_prompt_override: validatedCreationData(
            data?.allow_prompt_override,
            "allow_prompt_override"
          ),
          max_chats_per_day: validatedCreationData(
            data?.max_chats_per_day,
            "max_chats_per_day"
          ),
          max_chats_per_session: validatedCreationData(
            data?.max_chats_per_session,
            "max_chats_per_session"
          ),
          // Ohne gültige Angabe NULL wie vor 8.2 (zur Laufzeit 2), nicht
          // @default(20) des Schemas. Den Standard 2 beim Anlegen in der
          // Oberfläche setzt /embeds/new (8.2-rc2 F2, Hard Constraint 2).
          message_limit: validatedCreationData(
            data?.message_limit,
            "message_limit"
          ),
          chat_retention_days: validatedCreationData(
            data?.chat_retention_days,
            "chat_retention_days"
          ),
          visual_config: validatedCreationData(
            data?.visual_config,
            "visual_config"
          ),
          createdBy: Number(creatorId) ?? null,
          workspace: {
            connect: { id: Number(data.workspace_id) },
          },
        },
      });

      // If the embed was created with no allowed-domains allowlist
      // and the EMBED_REQUIRE_ALLOWLIST environment variable is not set, warn the user
      // since this would mean the embed will accept requests from ANY origin.
      // If the ENV is set, then it would just mean the embed wont respond to requests from ANY origin.
      if (
        !embed.allowlist_domains &&
        !("EMBED_REQUIRE_ALLOWLIST" in process.env)
      ) {
        console.warn(
          `[EmbedConfig] Embed ${embed.uuid} was created with no allowed-domains allowlist; it will accept requests from ANY origin. Set EMBED_REQUIRE_ALLOWLIST="true" to require an allowlist before an embed will respond.`
        );
      }
      return { embed, message: null };
    } catch (error) {
      console.error(error.message);
      return { embed: null, message: error.message };
    }
  },

  update: async function (embedId = null, data = {}) {
    if (!embedId) throw new Error("No embed id provided for update");
    const validKeys = Object.keys(data).filter((key) =>
      this.writable.includes(key)
    );
    if (validKeys.length === 0)
      return { embed: { id }, message: "No valid fields to update!" };

    const updates = {};
    validKeys.map((key) => {
      updates[key] = validatedCreationData(data[key], key);
    });

    // DSGVO: Track when retention was activated so cleanup doesn't delete retroactively.
    // Only set retention_started_at when retention is being enabled (changed from null to a value).
    if ("chat_retention_days" in updates) {
      const newRetention = updates.chat_retention_days;
      if (newRetention && newRetention > 0) {
        // Check if retention was previously not set
        const current = await prisma.embed_configs.findFirst({
          where: { id: Number(embedId) },
          select: { chat_retention_days: true, retention_started_at: true },
        });
        // Only set start date if retention is new or was previously disabled
        if (!current?.chat_retention_days || !current?.retention_started_at) {
          updates.retention_started_at = new Date();
        }
      } else {
        // Retention disabled — clear the start date
        updates.retention_started_at = null;
      }
    }

    try {
      await prisma.embed_configs.update({
        where: { id: Number(embedId) },
        data: updates,
      });
      return { success: true, error: null };
    } catch (error) {
      console.error(error.message);
      return { success: false, error: error.message };
    }
  },

  get: async function (clause = {}) {
    try {
      const embedConfig = await prisma.embed_configs.findFirst({
        where: clause,
      });

      return embedConfig || null;
    } catch (error) {
      console.error(error.message);
      return null;
    }
  },

  getWithWorkspace: async function (clause = {}) {
    try {
      const embedConfig = await prisma.embed_configs.findFirst({
        where: clause,
        include: {
          workspace: true,
        },
      });

      return embedConfig || null;
    } catch (error) {
      console.error(error.message);
      return null;
    }
  },

  delete: async function (clause = {}) {
    try {
      await prisma.embed_configs.delete({
        where: clause,
      });
      return true;
    } catch (error) {
      console.error(error.message);
      return false;
    }
  },

  where: async function (clause = {}, limit = null, orderBy = null) {
    try {
      const results = await prisma.embed_configs.findMany({
        where: clause,
        ...(limit !== null ? { take: limit } : {}),
        ...(orderBy !== null ? { orderBy } : {}),
      });
      return results;
    } catch (error) {
      console.error(error.message);
      return [];
    }
  },

  whereWithWorkspace: async function (
    clause = {},
    limit = null,
    orderBy = null
  ) {
    try {
      const results = await prisma.embed_configs.findMany({
        where: clause,
        include: {
          workspace: true,
          _count: {
            select: { embed_chats: true },
          },
        },
        ...(limit !== null ? { take: limit } : {}),
        ...(orderBy !== null ? { orderBy } : {}),
      });
      return results;
    } catch (error) {
      console.error(error.message);
      return [];
    }
  },

  getVisualConfig: async function (uuid) {
    try {
      const embed = await prisma.embed_configs.findFirst({
        where: { uuid },
        select: { visual_config: true },
      });
      if (!embed || !embed.visual_config) return {};
      return JSON.parse(embed.visual_config);
    } catch (error) {
      console.error(error.message);
      return {};
    }
  },

  // Will return null if process should be skipped
  // an empty array means the system will check. This
  // prevents a bad parse from allowing all requests
  parseAllowedHosts: function (embed) {
    if (!embed.allowlist_domains) return null;

    try {
      // Compare origins, not the raw text typed: for an ordinary HTTP or HTTPS
      // page the browser's Origin header is `scheme://host[:port]` in lowercase
      // with no path. "null" (the origin of view-source: or data: entries) is
      // dropped so it cannot match requests that send `Origin: null`.
      return JSON.parse(embed.allowlist_domains)
        .map((entry) => {
          if (typeof entry !== "string") return null;
          // An entry with a second scheme after the first (https://HTTPS://...)
          // parses to a host named after the inner scheme. Drop it rather than
          // allow that host.
          if (/^https?:\/\/[a-z][a-z\d+.-]*:\/\//i.test(entry)) return null;
          try {
            return new URL(entry).origin;
          } catch {
            return null;
          }
        })
        .filter((origin) => !!origin && origin !== "null");
    } catch {
      console.error(`Failed to parse allowlist_domains for Embed ${embed.id}!`);
      return [];
    }
  },
};

const BOOLEAN_KEYS = [
  "allow_model_override",
  "allow_temperature_override",
  "allow_prompt_override",
  "enabled",
];

const NUMBER_KEYS = [
  "max_chats_per_day",
  "max_chats_per_session",
  "workspace_id",
  "message_limit",
  "chat_retention_days",
];

// Schalter in visual_config (Design Center): nur boolesche Werte, wie
// BOOLEAN_KEYS und history_enabled oben. privacyStartBubble: Datenschutz
// zusätzlich beim Start als Blase (AK-12, issues/datenschutz-fusszeile.md);
// das Design Center speichert nur true, aus = kein Schlüssel. Ein anderer
// Wert (etwa "true" oder 1 über die Developer-API) wird beim Speichern
// verworfen; alle übrigen Schlüssel bleiben, wie sie kommen.
const VISUAL_BOOLEAN_KEYS = ["privacyStartBubble"];

// Schlüssel aus VISUAL_BOOLEAN_KEYS mit einem nicht booleschen Wert; kein
// Objekt (Array, Zahl, null) -> keine
function invalidVisualBooleanKeys(config) {
  if (!config || typeof config !== "object" || Array.isArray(config)) return [];
  return VISUAL_BOOLEAN_KEYS.filter(
    (key) =>
      Object.prototype.hasOwnProperty.call(config, key) &&
      typeof config[key] !== "boolean"
  );
}

/**
 * Helper to validate a data object strictly into the proper format.
 * Auch für /embeds/new: Ob ein gesendeter Nachrichtenverlauf gültig ist,
 * entscheidet dieselbe Regel wie beim Speichern (8.2-rc2 F2).
 * @param {any} value
 * @param {string} field - Spalte aus EmbedConfig.writable
 * @returns {any} gespeicherter Wert; null, wenn ungültig oder leer
 */
function validatedCreationData(value, field) {
  if (field === "chat_mode") {
    if (!value || !VALID_CHAT_MODE.includes(value)) return "query";
    return value;
  }

  if (field === "allowlist_domains") {
    try {
      if (!value) return null;
      const inputs = typeof value === "string" ? value.split(",") : value;
      if (!Array.isArray(inputs) || inputs.length === 0) return null;
      return JSON.stringify(
        // Iterate and force all domains to URL objects. Non-string/invalids are dropped.
        inputs
          .filter((input) => typeof input === "string")
          .map((input) => {
            let url = input;
            if (!/https?:\/\//i.test(url)) url = `https://${url}`;
            try {
              new URL(url);
              return url;
            } catch {
              return null;
            }
          })
          .filter((u) => !!u)
      );
    } catch {
      return null;
    }
  }

  // KIE-503: history_enabled ist ein nullable Feature-Flag — NULL bedeutet "an"
  // (Fallback für Bestands-Embeds, kein @default im Schema). Deshalb NICHT über
  // BOOLEAN_KEYS laufen lassen, das würde null/undefined zu false kippen und das
  // Feature bei jedem Update ungewollt abschalten.
  if (field === "history_enabled") {
    return value === true || value === false ? value : null;
  }

  if (BOOLEAN_KEYS.includes(field)) {
    return value === true || value === false ? value : false;
  }

  if (NUMBER_KEYS.includes(field)) {
    return isNaN(value) || Number(value) <= 0 ? null : Number(value);
  }

  // KIE-576 r3-S1: Bezeichnung der Kursanzahl (courseCountWord) für alle
  // Schreibwege (neu, Design Center, Developer-API) nach derselben Regel wie
  // beim Lesen (courseCountWordValue): gültig in NFC und getrimmt, sonst
  // (leer, kein Text, ungültig, auch ein Altwert) verworfen, es gilt der
  // Standard der Sprache. Eine neu eingegebene ungültige Bezeichnung lehnt
  // das Design Center mit Meldung ab (validateConfig).
  if (field === "visual_config") {
    try {
      if (!value) return null;
      const parsed = typeof value === "string" ? JSON.parse(value) : value;
      const invalid = invalidVisualBooleanKeys(parsed);
      const hasWord =
        !!parsed &&
        typeof parsed === "object" &&
        !Array.isArray(parsed) &&
        Object.prototype.hasOwnProperty.call(parsed, "courseCountWord");
      const word = hasWord
        ? courseCountWordValue(parsed.courseCountWord)
        : null;
      const wordChanged =
        hasWord && (word === null || word !== parsed.courseCountWord);
      if (invalid.length > 0 || wordChanged) {
        const kept = { ...parsed };
        for (const key of invalid) delete kept[key];
        if (wordChanged && word === null) delete kept.courseCountWord;
        else if (wordChanged) kept.courseCountWord = word;
        return JSON.stringify(kept);
      }
      return typeof value === "string" ? value : JSON.stringify(value);
    } catch {
      return null;
    }
  }

  return null;
}

module.exports = { EmbedConfig, validatedCreationData };
