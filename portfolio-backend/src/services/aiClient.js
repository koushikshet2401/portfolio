const { ChatGoogleGenerativeAI, GoogleGenerativeAIEmbeddings } = require('@langchain/google-genai')

const DEFAULT_CHAT_MODEL = process.env.AI_CHAT_MODEL || 'gemini-3.5-flash-lite'
const DEFAULT_EMBEDDING_MODEL = process.env.AI_EMBEDDING_MODEL || 'gemini-embedding-001'

const getApiKey = () => {
  const apiKey = process.env.AI_API_KEY
  if (!apiKey) {
    throw new Error('AI_API_KEY is not configured in environment variables')
  }
  return apiKey
}

/**
 * Create a LangChain ChatGoogleGenerativeAI instance configured with AI_API_KEY.
 */
exports.createChatModel = ({
  model = DEFAULT_CHAT_MODEL,
  temperature = 0.3,
  maxOutputTokens = 1024,
  callbacks = []
} = {}) => {
  return new ChatGoogleGenerativeAI({
    apiKey: getApiKey(),
    model,
    temperature,
    maxOutputTokens,
    callbacks
  })
}

/**
 * Create a LangChain GoogleGenerativeAIEmbeddings instance configured with AI_API_KEY.
 */
exports.createEmbeddingModel = ({
  model = DEFAULT_EMBEDDING_MODEL
} = {}) => {
  return new GoogleGenerativeAIEmbeddings({
    apiKey: getApiKey(),
    model
  })
}

exports.DEFAULT_CHAT_MODEL = DEFAULT_CHAT_MODEL
exports.DEFAULT_EMBEDDING_MODEL = DEFAULT_EMBEDDING_MODEL
