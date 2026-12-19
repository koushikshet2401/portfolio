const { McpServer } = require('@modelcontextprotocol/sdk/server/mcp.js')
const { StdioServerTransport } = require('@modelcontextprotocol/sdk/server/stdio.js')
const { z } = require('zod')
const { handlers } = require('./portfolioTools')

/**
 * Create a standard MCP Server exposing portfolio read-only tools.
 */
function createPortfolioMcpServer() {
  const server = new McpServer({
    name: 'portfolio-mcp-server',
    version: '1.0.0'
  })

  server.tool(
    'get_projects',
    {
      techStack: z.string().optional(),
      limit: z.number().int().min(1).max(20).optional()
    },
    async (args) => ({
      content: [{ type: 'text', text: JSON.stringify(await handlers.getProjects(args), null, 2) }]
    })
  )

  server.tool('get_internships', {}, async () => ({
    content: [{ type: 'text', text: JSON.stringify(await handlers.getInternships(), null, 2) }]
  }))

  server.tool('get_certificates', {}, async () => ({
    content: [{ type: 'text', text: JSON.stringify(await handlers.getCertificates(), null, 2) }]
  }))

  server.tool('get_profile', {}, async () => ({
    content: [{ type: 'text', text: JSON.stringify(await handlers.getProfile(), null, 2) }]
  }))

  server.tool(
    'search_knowledge_base',
    { query: z.string(), topK: z.number().int().min(1).max(10).optional() },
    async (args) => ({
      content: [{ type: 'text', text: JSON.stringify(await handlers.searchKnowledgeBase(args), null, 2) }]
    })
  )

  return server
}

// Allow running standalone over stdio if invoked directly: node src/mcp/portfolioMcpServer.js
if (require.main === module) {
  require('dotenv').config()
  const mongoose = require('mongoose')
  mongoose.connect(process.env.MONGODB_URI).then(async () => {
    const server = createPortfolioMcpServer()
    const transport = new StdioServerTransport()
    await server.connect(transport)
  })
}

module.exports = { createPortfolioMcpServer }
