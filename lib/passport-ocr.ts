import { createHash } from 'crypto'

export interface PassportData {
  firstName: string
  lastName: string
  dob: string // YYYY-MM-DD
  passportNumber: string
}

export interface OcrResult {
  extractedText: string
  matchScore: number // 0-100 overall
  fieldScores: {
    firstName: number
    lastName: number
    dob: number
    passportNumber: number
  }
}

export function generatePassportHash(data: PassportData): string {
  const normalized = [
    data.firstName.toLowerCase().trim(),
    data.lastName.toLowerCase().trim(),
    data.dob.trim(),
    data.passportNumber.toUpperCase().trim(),
  ].join('|')
  return createHash('sha256').update(normalized).digest('hex')
}

export async function extractTextFromImage(imageUrl: string): Promise<string> {
  const response = await fetch(imageUrl)
  if (!response.ok) throw new Error(`Failed to fetch image: ${response.status}`)
  const arrayBuffer = await response.arrayBuffer()
  const buffer = Buffer.from(arrayBuffer)

  const { createWorker } = await import('tesseract.js')
  const worker = await createWorker('eng+deu+ukr')
  const { data: { text } } = await worker.recognize(buffer)
  await worker.terminate()
  return text
}

function levenshteinDistance(a: string, b: string): number {
  if (a.length === 0) return b.length
  if (b.length === 0) return a.length
  const matrix: number[][] = []
  for (let i = 0; i <= b.length; i++) matrix[i] = [i]
  for (let j = 0; j <= a.length; j++) matrix[0][j] = j
  for (let i = 1; i <= b.length; i++) {
    for (let j = 1; j <= a.length; j++) {
      if (b.charAt(i - 1) === a.charAt(j - 1)) {
        matrix[i][j] = matrix[i - 1][j - 1]
      } else {
        matrix[i][j] = Math.min(
          matrix[i - 1][j - 1] + 1,
          matrix[i][j - 1] + 1,
          matrix[i - 1][j] + 1
        )
      }
    }
  }
  return matrix[b.length][a.length]
}

export function compareFieldToOcrText(field: string, ocrText: string): number {
  const normalizedField = field.toLowerCase().trim()
  const normalizedOcr = ocrText.toLowerCase()

  if (!normalizedField) return 0

  // Direct substring match
  if (normalizedOcr.includes(normalizedField)) return 100

  // Word-level Levenshtein matching
  const ocrWords = normalizedOcr.split(/[\s\n\r,;.:]+/).filter(w => w.length > 1)
  const fieldWords = normalizedField.split(/\s+/)

  let totalScore = 0
  for (const fieldWord of fieldWords) {
    let bestWordScore = 0
    for (const ocrWord of ocrWords) {
      const distance = levenshteinDistance(fieldWord, ocrWord)
      const maxLen = Math.max(fieldWord.length, ocrWord.length)
      if (maxLen === 0) continue
      const similarity = Math.round(((maxLen - distance) / maxLen) * 100)
      bestWordScore = Math.max(bestWordScore, similarity)
    }
    totalScore += bestWordScore
  }

  return fieldWords.length > 0 ? Math.round(totalScore / fieldWords.length) : 0
}

export function compareDateToOcrText(dob: string, ocrText: string): number {
  const [year, month, day] = dob.split('-')
  if (!year || !month || !day) return 0

  const dateFormats = [
    `${day}.${month}.${year}`,
    `${day}/${month}/${year}`,
    `${month}/${day}/${year}`,
    `${year}-${month}-${day}`,
    `${day} ${month} ${year}`,
    `${day}${month}${year}`,
  ]

  const normalizedOcr = ocrText.replace(/\s+/g, ' ')

  for (const fmt of dateFormats) {
    if (normalizedOcr.includes(fmt)) return 100
  }

  // Partial matches for date components
  let partialScore = 0
  if (normalizedOcr.includes(year)) partialScore += 40
  if (normalizedOcr.includes(day)) partialScore += 30
  if (normalizedOcr.includes(month)) partialScore += 30
  return partialScore
}

export async function performOcrVerification(
  imageUrl: string,
  passportData: PassportData
): Promise<OcrResult> {
  const extractedText = await extractTextFromImage(imageUrl)

  const fieldScores = {
    firstName: compareFieldToOcrText(passportData.firstName, extractedText),
    lastName: compareFieldToOcrText(passportData.lastName, extractedText),
    dob: compareDateToOcrText(passportData.dob, extractedText),
    passportNumber: compareFieldToOcrText(passportData.passportNumber, extractedText),
  }

  const matchScore = Math.round(
    fieldScores.firstName * 0.25 +
    fieldScores.lastName * 0.25 +
    fieldScores.dob * 0.20 +
    fieldScores.passportNumber * 0.30
  )

  return { extractedText, matchScore, fieldScores }
}
