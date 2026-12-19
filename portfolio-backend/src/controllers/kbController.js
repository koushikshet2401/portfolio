const fs = require('fs/promises')
const KnowledgeSource = require('../models/KnowledgeSource')
const KnowledgeChunk = require('../models/KnowledgeChunk')
const {
  ingestResumeFile,
  ingestTextSource,
  crawlPortfolioUrl,
  bumpKbVersion
} = require('../services/kbIngestionService')

// Upload and index resume (.pdf, .txt, .md)
exports.uploadResume = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ success: false, message: 'No file uploaded' })
    }

    const result = await ingestResumeFile({
      file: req.file,
      title: req.body?.title || req.file.originalname,
      createdBy: req.user?.email || 'admin'
    })

    return res.status(result.skipped ? 200 : 201).json({
      success: true,
      skipped: result.skipped,
      reason: result.reason || null,
      source: result.source
    })
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message })
  }
}

// Crawl portfolio URL and index pages
exports.crawlPortfolio = async (req, res) => {
  try {
    const { url, maxPages } = req.body
    if (!url) {
      return res.status(400).json({ success: false, message: 'Target url is required' })
    }

    const results = await crawlPortfolioUrl({
      seedUrl: url,
      maxPages: maxPages || 5,
      createdBy: req.user?.email || 'admin'
    })

    return res.status(200).json({
      success: true,
      crawledCount: results.length,
      results
    })
  } catch (error) {
    return res.status(400).json({ success: false, message: error.message })
  }
}

// Add a manual text note to the Knowledge Base
exports.addManualNote = async (req, res) => {
  try {
    const { title, content } = req.body
    if (!title || !content) {
      return res.status(400).json({ success: false, message: 'Title and content are required' })
    }

    const result = await ingestTextSource({
      title,
      sourceType: 'manual_note',
      rawText: content,
      createdBy: req.user?.email || 'admin'
    })

    return res.status(result.skipped ? 200 : 201).json({
      success: true,
      skipped: result.skipped,
      source: result.source
    })
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message })
  }
}

// List all KnowledgeSources
exports.listSources = async (req, res) => {
  try {
    const sources = await KnowledgeSource.find().sort({ updatedAt: -1 }).lean()
    return res.json({ success: true, count: sources.length, sources })
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message })
  }
}

// Get chunks for a specific KnowledgeSource (excludes raw embedding vector by default)
exports.getSourceChunks = async (req, res) => {
  try {
    const source = await KnowledgeSource.findById(req.params.id).lean()
    if (!source) {
      return res.status(404).json({ success: false, message: 'Knowledge source not found' })
    }

    const chunks = await KnowledgeChunk.find({ sourceId: req.params.id })
      .select('-embedding')
      .sort({ chunkIndex: 1 })
      .lean()

    return res.json({ success: true, source, chunks })
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message })
  }
}

// Re-index an existing KnowledgeSource
exports.reindexSource = async (req, res) => {
  try {
    const source = await KnowledgeSource.findById(req.params.id).select('+rawText')
    if (!source) {
      return res.status(404).json({ success: false, message: 'Knowledge source not found' })
    }

    if (!source.rawText) {
      return res.status(400).json({ success: false, message: 'No stored rawText available to re-index' })
    }

    const result = await ingestTextSource({
      title: source.title,
      sourceType: source.sourceType,
      rawText: source.rawText,
      sourceUrl: source.sourceUrl,
      filePath: source.filePath,
      createdBy: req.user?.email || 'admin',
      forceReindex: true,
      existingSourceId: source._id
    })

    return res.json({ success: true, source: result.source })
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message })
  }
}

// Delete a KnowledgeSource and all its chunks
exports.deleteSource = async (req, res) => {
  try {
    const source = await KnowledgeSource.findById(req.params.id)
    if (!source) {
      return res.status(404).json({ success: false, message: 'Knowledge source not found' })
    }

    await KnowledgeChunk.deleteMany({ sourceId: source._id })

    if (source.filePath) {
      await fs.unlink(source.filePath).catch(() => {})
    }

    await source.deleteOne()
    await bumpKbVersion()

    return res.json({ success: true, message: 'Knowledge source and chunks deleted' })
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message })
  }
}
