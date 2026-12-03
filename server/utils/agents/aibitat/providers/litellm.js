const OpenAI = require("openai");
const Provider = require("./ai-provider.js");
const InheritMultiple = require("./helpers/classes.js");
const UnTooled = require("./helpers/untooled.js");
const {
  largeRequestPriority,
} = require("../../../helpers/largeRequestPriority");

/**
 * The agent provider for LiteLLM.
 */
class LiteLLMProvider extends InheritMultiple([Provider, UnTooled]) {
  model;

  constructor(config = {}) {
    super();
    const { model = null } = config;
    const client = new OpenAI({
      baseURL: process.env.LITE_LLM_BASE_PATH,
      apiKey: process.env.LITE_LLM_API_KEY ?? null,
      maxRetries: 3,
    });

    this._client = client;
    this.model = model || process.env.LITE_LLM_MODEL_PREF;
    this.verbose = true;
  }

  get client() {
    return this._client;
  }

  get supportsAgentStreaming() {
    return true;
  }

  async #handleFunctionCallChat({ messages = [] }) {
    return await this.client.chat.completions
      .create({
        model: this.model,
        messages,
        // Kufer-Fork: ohne max_tokens entscheidet nur die Eingabe (D6);
        // priority nur mit gesetzter GENERIC_OPEN_AI_LARGE_REQUEST_PRIORITY.
        ...largeRequestPriority(messages),
      })
      .then((result) => {
        if (!result.hasOwnProperty("choices"))
          throw new Error("LiteLLM chat: No results!");
        if (result.choices.length === 0)
          throw new Error("LiteLLM chat: No results length!");
        return result.choices[0].message.content;
      })
      .catch((_) => {
        return null;
      });
  }

  async #handleFunctionCallStream({ messages = [] }) {
    return await this.client.chat.completions.create({
      model: this.model,
      stream: true,
      messages,
      ...largeRequestPriority(messages),
    });
  }

  async stream(messages, functions = [], eventHandler = null) {
    return await UnTooled.prototype.stream.call(
      this,
      messages,
      functions,
      this.#handleFunctionCallStream.bind(this),
      eventHandler
    );
  }

  async complete(messages, functions = []) {
    return await UnTooled.prototype.complete.call(
      this,
      messages,
      functions,
      this.#handleFunctionCallChat.bind(this)
    );
  }

  getCost(_usage) {
    return 0;
  }
}

module.exports = LiteLLMProvider;
