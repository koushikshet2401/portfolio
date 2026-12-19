const crypto = require('crypto')
const fs = require('fs/promises')
const path = require('path')
const cheerio = require('cheerio')
const { RecursiveCharacterTextSplitter } = require('@langchain/textsplitters')
const KnowledgeSource = require('../models/KnowledgeSource')
const KnowledgeChunk = require('../models/KnowledgeChunk')
const AISettings = require('../models/AISettings')
const { createEmbeddingModel } = require('./aiClient')

const splitter = new RecursiveCharacterTextSplitter({
  chunkSize: 800,
  chunkOverlap: 120
})

const sha256 = (text) => crypto.createHash('sha256').update(text).digest('hex')

/**
 * Increment active AISettings.kbVersion so downstream caches know KB changed.
 */
const bumpKbVersion = async () => {
  await AISettings.findOneAndUpdate(
    { isActive: true },
    { $inc: { kbVersion: 1 } },
    { upsert: true, setDefaultsOnInsert: true }
  )
}

/**
 * Extract plain text from a PDF buffer (supports both pdf-parse v1 function and v2 class).
 */
const extractPdfText = async (buffer) => {
  const pdfParseModule = require('pdf-parse')
  if (typeof pdfParseModule === 'function') {
    const data = await pdfParseModule(buffer)
    return data.text || ''
  }
  if (pdfParseModule && typeof pdfParseModule.PDFParse === 'function') {
    const parser = new pdfParseModule.PDFParse({ data: buffer })
    const result = await parser.getText()
    return result?.text || ''
  }
  throw new Error('Unsupported pdf-parse export format')
}

/**
 * Core ingestion pipeline: normalize -> deduplicate -> chunk -> embed -> store in MongoDB.
 */
exports.ingestTextSource = async ({
  title,
  sourceType,
  rawText,
  sourceUrl = null,
  filePath = null,
  createdBy = 'admin',
  forceReindex = false,
  existingSourceId = null
}) => {
  const cleanedText = (rawText || '').replace(/\s+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim()
  if (!cleanedText) {
    throw new Error('No extractable text content found')
  }

  const contentHash = sha256(cleanedText)

  if (!forceReindex && !existingSourceId) {
    const duplicate = await KnowledgeSource.findOne({ contentHash, status: 'indexed' })
    if (duplicate) {
      return { source: duplicate, skipped: true, reason: 'Identical content already indexed' }
    }
  }

  let source
  if (existingSourceId) {
    source = await KnowledgeSource.findByIdAndUpdate(
      existingSourceId,
      {
        title,
        rawText: cleanedText,
        contentHash,
        status: 'processing',
        errorMessage: null
      },
      { new: true }
    )
  } else {
    source = await KnowledgeSource.create({
      title,
      sourceType,
      sourceUrl,
      filePath,
      contentHash,
      rawText: cleanedText,
      status: 'processing',
      lastCrawledAt: sourceType === 'web_crawl' ? new Date() : null,
      createdBy
    })
  }

  try {
    const docs = await splitter.createDocuments([cleanedText])
    const texts = docs.map((d) => d.pageContent)

    const embeddingModel = createEmbeddingModel()
    const vectors = await embeddingModel.embedDocuments(texts)

    await KnowledgeChunk.deleteMany({ sourceId: source._id })

    const chunkDocs = texts.map((content, idx) => ({
      sourceId: source._id,
      chunkIndex: idx,
      content,
      embedding: vectors[idx],
      metadata: {
        title,
        url: sourceUrl || '',
        sourceType
      },
      tokenCount: Math.ceil(content.length / 4)
    }))

    if (chunkDocs.length > 0) {
      await KnowledgeChunk.insertMany(chunkDocs)
    }

    source.status = 'indexed'
    source.chunkCount = chunkDocs.length
    source.lastIndexedAt = new Date()
    source.errorMessage = null
    await source.save()

    await bumpKbVersion()

    return { source, skipped: false }
  } catch (err) {
    source.status = 'failed'
    source.errorMessage = err.message
    await source.save()
    throw err
  }
}

/**
 * Ingest an uploaded resume file (.pdf, .txt, .md).
 */
exports.ingestResumeFile = async ({ file, title, createdBy }) => {
  const ext = path.extname(file.originalname).toLowerCase()
  const buffer = await fs.readFile(file.path)

  let rawText = ''
  let sourceType = 'resume_text'

  if (ext === '.pdf') {
    sourceType = 'resume_pdf'
    rawText = await extractPdfText(buffer)
  } else if (ext === '.txt' || ext === '.md') {
    sourceType = 'resume_text'
    rawText = buffer.toString('utf-8')
  } else {
    throw new Error('Unsupported file type. Please upload a PDF, TXT, or MD file.')
  }

  return exports.ingestTextSource({
    title: title || file.originalname,
    sourceType,
    rawText,
    filePath: file.path,
    createdBy
  })
}

/**
 * Validate crawl target URL against SSRF and optional origin allowlist.
 */
const validateCrawlUrl = (rawUrl) => {
  let parsed
  try {
    parsed = new URL(rawUrl)
  } catch {
    throw new Error('Invalid URL format')
  }

  if (!['http:', 'https:'].includes(parsed.protocol)) {
    throw new Error('Only http and https URLs are allowed')
  }

  const host = parsed.hostname.toLowerCase()
  const isPrivateIp =
    host === '0.0.0.0' ||
    host.startsWith('169.254.') ||
    host.startsWith('10.') ||
    host.startsWith('192.168.') ||
    /^172\.(1[6-9]|2\d|3[0-1])\./.test(host)

  if (isPrivateIp) {
    throw new Error('Crawling private or metadata IP addresses is not allowed')
  }

  const isLocalhost = host === 'localhost' || host === '127.0.0.1' || host === '::1'
  if (isLocalhost && process.env.NODE_ENV === 'production') {
    throw new Error('Crawling localhost is disabled in production')
  }

  return parsed
}

/**
 * Crawl a portfolio website starting from seedUrl, staying on the same origin.
 */
exports.crawlPortfolioUrl = async ({ seedUrl, maxPages = 5, createdBy = 'admin' }) => {
  const startUrl = validateCrawlUrl(seedUrl)
  const origin = startUrl.origin
  const cappedMax = Math.min(Math.max(Number(maxPages) || 5, 1), 20)

  const visited = new Set()
  const queue = [startUrl.href]
  const results = []

  while (queue.length > 0 && visited.size < cappedMax) {
    const currentUrl = queue.shift()
    if (visited.has(currentUrl)) continue
    visited.add(currentUrl)

    try {
      const response = await fetch(currentUrl, {
        headers: { 'User-Agent': 'Portfolio-RAG-Crawler/1.0' },
        signal: AbortSignal.timeout(10000)
      })
      const contentType = response.headers.get('content-type') || ''
      if (!response.ok || !contentType.includes('text/html')) {
        continue
      }

      const html = await response.text()
      const $ = cheerio.load(html)

      // Discover same-origin links before stripping nav/footer
      $('a[href]').each((_, el) => {
        const href = $(el).attr('href')
        if (!href || href.startsWith('#') || href.startsWith('mailto:') || href.startsWith('tel:')) {
          return
        }
        try {
          const resolved = new URL(href, currentUrl)
          resolved.hash = ''
          if (resolved.origin === origin && !visited.has(resolved.href) && !resolved.pathname.startsWith('/admin')) {
            queue.push(resolved.href)
          }
        } catch {
          // Ignore malformed links
        }
      })

      const pageTitle = $('title').text().trim() || currentUrl

      // Remove boilerplate elements
      $('script, style, noscript, iframe, svg').remove()
      const mainText = ($('main').text() || $('body').text() || '').replace(/\s+/g, ' ').trim()

      if (mainText.length < 50) {
        continue
      }

      // Check if this URL already exists; if so, re-index it in place
      const existing = await KnowledgeSource.findOne({ sourceUrl: currentUrl, sourceType: 'web_crawl' })
      const ingested = await exports.ingestTextSource({
        title: pageTitle,
        sourceType: 'web_crawl',
        rawText: mainText,
        sourceUrl: currentUrl,
        createdBy,
        forceReindex: Boolean(existing),
        existingSourceId: existing?._id || null
      })

      results.push({
        url: currentUrl,
        title: pageTitle,
        sourceId: ingested.source._id,
        chunkCount: ingested.source.chunkCount,
        skipped: ingested.skipped
      })
    } catch (err) {
      results.push({
        url: currentUrl,
        error: err.message
      })
    }
  }

  return results
}

exports.bumpKbVersion = bumpKbVersion
