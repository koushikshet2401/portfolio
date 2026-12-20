const { z } = require('zod')
const { DynamicStructuredTool } = require('@langchain/core/tools')
const Project = require('../models/Project')
const Internship = require('../models/Internship')
const Certificate = require('../models/Certificate')
const Profile = require('../models/Profile')
const { retrieveRelevantChunks } = require('../services/ragService')
const { getCachedToolData, setCachedToolData } = require('../services/cacheService')

/**
 * Shared handlers used by both LangChain tools and the standalone MCP Server.
 */
const handlers = {
  getProjects: async ({ techStack, limit = 10 } = {}) => {
    const cacheKey = `projects:${techStack || 'all'}:${limit}`
    const cached = getCachedToolData(cacheKey)
    if (cached) return cached

    const query = {}
    if (techStack) {
      const regex = new RegExp(techStack, 'i')
      query.$or = [
        { technologies: regex },
        { techStack: regex },
        { tags: regex },
        { title: regex },
        { description: regex }
      ]
    }

    const projects = await Project.find(query).sort({ createdAt: -1 }).limit(limit).lean()
    const result = { count: projects.length, projects }
    setCachedToolData(cacheKey, result)
    return result
  },

  getInternships: async () => {
    const cached = getCachedToolData('internships:all')
    if (cached) return cached

    const internships = await Internship.find().sort({ createdAt: -1 }).lean()
    const result = { count: internships.length, internships }
    setCachedToolData('internships:all', result)
    return result
  },

  getCertificates: async () => {
    const cached = getCachedToolData('certificates:all')
    if (cached) return cached

    const certificates = await Certificate.find().sort({ createdAt: -1 }).lean()
    const result = { count: certificates.length, certificates }
    setCachedToolData('certificates:all', result)
    return result
  },

  getProfile: async () => {
    const cached = getCachedToolData('profile:main')
    if (cached) return cached

    const profile = await Profile.findOne().lean()
    const enriched = profile ? { ...profile } : {}
    if (enriched.phone) {
      const digits = String(enriched.phone).replace(/\D/g, '')
      if (digits) {
        enriched.whatsappUrl = `https://wa.me/${digits}`
      }
    }
    setCachedToolData('profile:main', enriched)
    return enriched
  },

  searchKnowledgeBase: async ({ query, topK = 5 }) => {
    const chunks = await retrieveRelevantChunks(query, topK)
    return {
      count: chunks.length,
      chunks: chunks.map((c) => ({
        chunkId: String(c._id),
        title: c.metadata?.title || 'Knowledge Base',
        url: c.metadata?.url || '',
        score: Number(c.score.toFixed(4)),
        content: c.content
      }))
    }
  }
}

/**
 * LangChain DynamicStructuredTools wrapping the MCP portfolio handlers.
 */
const createLangChainPortfolioTools = () => [
  new DynamicStructuredTool({
    name: 'get_projects',
    description:
      'Fetch live portfolio projects from MongoDB. Optionally filter by a technology or keyword (e.g. React, Next.js, Node, MongoDB).',
    schema: z.object({
      techStack: z.string().optional().describe('Optional technology or keyword to filter projects'),
      limit: z.number().int().min(1).max(20).optional().describe('Max number of projects to return')
    }),
    func: async (args) => JSON.stringify(await handlers.getProjects(args))
  }),

  new DynamicStructuredTool({
    name: 'get_internships',
    description: 'Fetch live internship and work experience records from MongoDB.',
    schema: z.object({}),
    func: async () => JSON.stringify(await handlers.getInternships())
  }),

  new DynamicStructuredTool({
    name: 'get_certificates',
    description: 'Fetch live certificates and achievements from MongoDB.',
    schema: z.object({}),
    func: async () => JSON.stringify(await handlers.getCertificates())
  }),

  new DynamicStructuredTool({
    name: 'get_profile',
    description: 'Fetch Koushik Shet profile details, bio, social links, and contact info from MongoDB.',
    schema: z.object({}),
    func: async () => JSON.stringify(await handlers.getProfile())
  }),

  new DynamicStructuredTool({
    name: 'search_knowledge_base',
    description: 'Search the indexed resume and crawled portfolio pages using semantic vector search.',
    schema: z.object({
      query: z.string().describe('The search query'),
      topK: z.number().int().min(1).max(10).optional().describe('Number of chunks to retrieve')
    }),
    func: async (args) => JSON.stringify(await handlers.searchKnowledgeBase(args))
  })
]

module.exports = {
  handlers,
  createLangChainPortfolioTools
}
