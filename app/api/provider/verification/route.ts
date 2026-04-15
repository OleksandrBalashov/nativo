import { NextRequest, NextResponse } from 'next/server'
import { createServerClient, createAdminClient } from '@/lib/supabase/server'
import { generatePassportHash, performOcrVerification } from '@/lib/passport-ocr'
import { notifyUser } from '@/lib/notifications'

export const maxDuration = 30

export async function POST(request: NextRequest) {
  try {
    const supabase = await createServerClient()
    const adminClient = createAdminClient()

    const { data: { user } } = await supabase.auth.getUser()
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const body = await request.json()
    const {
      providerId,
      passportFirstName,
      passportLastName,
      passportDob,
      passportNumber,
      passportPhotoUrl,
      gewerbeUrl,
    } = body

    if (!providerId || !passportFirstName || !passportLastName ||
        !passportDob || !passportNumber || !passportPhotoUrl) {
      return NextResponse.json(
        { error: 'Missing required passport fields' },
        { status: 400 }
      )
    }

    // Verify the provider belongs to this user
    const { data: provider } = await adminClient
      .from('providers')
      .select('id, user_id')
      .eq('id', providerId)
      .eq('user_id', user.id)
      .single()

    if (!provider) {
      return NextResponse.json({ error: 'Provider not found' }, { status: 404 })
    }

    // Generate passport hash for duplicate detection
    const passportData = {
      firstName: passportFirstName,
      lastName: passportLastName,
      dob: passportDob,
      passportNumber: passportNumber,
    }
    const passportHash = generatePassportHash(passportData)

    // Check for duplicate passport (another provider with same hash)
    const { data: existingProvider } = await adminClient
      .from('providers')
      .select('id')
      .eq('passport_hash', passportHash)
      .neq('id', providerId)
      .maybeSingle()

    if (existingProvider) {
      return NextResponse.json(
        { error: 'DUPLICATE_PASSPORT' },
        { status: 409 }
      )
    }

    // Generate signed URL for private documents bucket
    const pathMatch = passportPhotoUrl.match(/\/documents\/(.+)$/)
    let ocrImageUrl = passportPhotoUrl
    if (pathMatch) {
      const { data: signedData } = await adminClient.storage
        .from('documents')
        .createSignedUrl(pathMatch[1], 300)
      if (signedData?.signedUrl) {
        ocrImageUrl = signedData.signedUrl
      }
    }

    // Perform OCR verification (non-blocking: failure doesn't prevent submission)
    let ocrResult = null
    try {
      ocrResult = await performOcrVerification(ocrImageUrl, passportData)
    } catch (ocrError) {
      console.error('OCR processing error:', ocrError)
    }

    // Update provider with passport data
    const updateData: Record<string, any> = {
      passport_first_name: passportFirstName.trim(),
      passport_last_name: passportLastName.trim(),
      passport_dob: passportDob,
      passport_number: passportNumber.trim().toUpperCase(),
      passport_photo_url: passportPhotoUrl,
      passport_hash: passportHash,
      gewerbe_url: gewerbeUrl || null,
      id_url: passportPhotoUrl,
      verification_status: 'pending',
      verification_submitted_at: new Date().toISOString(),
      verification_rejection_reason: null,
    }

    if (ocrResult) {
      updateData.ocr_extracted_text = ocrResult.extractedText
      updateData.ocr_match_score = ocrResult.matchScore
      updateData.ocr_field_scores = ocrResult.fieldScores
    }

    const { error: updateError } = await adminClient
      .from('providers')
      .update(updateData)
      .eq('id', providerId)

    if (updateError) {
      // Handle unique constraint violation (race condition)
      if (updateError.code === '23505' && updateError.message?.includes('passport_hash')) {
        return NextResponse.json(
          { error: 'DUPLICATE_PASSPORT' },
          { status: 409 }
        )
      }
      console.error('Provider update error:', updateError)
      return NextResponse.json({ error: 'Failed to submit verification' }, { status: 500 })
    }

    // Notify provider: submission received
    await notifyUser({
      userId: user.id,
      type: 'verification',
      title: 'Документи подано на верифікацію',
      message: 'Ваші документи отримано. Перевірка зазвичай займає 1-2 робочих дні.',
      link: '/provider/verification',
    })

    return NextResponse.json({
      success: true,
      ocrScore: ocrResult?.matchScore ?? null,
    })
  } catch (error) {
    console.error('Verification submission error:', error)
    return NextResponse.json({ error: 'Server error' }, { status: 500 })
  }
}
