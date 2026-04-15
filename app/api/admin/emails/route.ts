import { NextRequest, NextResponse } from 'next/server';
import { createServerClient, createAdminClient } from '@/lib/supabase/server';
import { sendEmail } from '@/lib/email';

// Helper: verify the current user is an admin
async function verifyAdmin() {
  const supabase = await createServerClient();
  const adminClient = createAdminClient();

  const { data: { user } } = await supabase.auth.getUser();
  if (!user) {
    return { error: 'Unauthorized', status: 401, user: null, adminClient: null };
  }

  const { data: profile } = await adminClient.from('users').select('is_admin').eq('id', user.id).single();
  if (!profile?.is_admin) {
    return { error: 'Forbidden', status: 403, user: null, adminClient: null };
  }

  return { error: null, status: 200, user, adminClient };
}

// Helper: replace {{variable}} placeholders in a string
function renderTemplate(template: string, variables: Record<string, string>): string {
  return template.replace(/\{\{(\w+)\}\}/g, (_, key) => {
    return variables[key] !== undefined ? variables[key] : `{{${key}}}`;
  });
}

// GET: Fetch all templates + recent email log (last 50)
export async function GET() {
  try {
    const { error, status, adminClient } = await verifyAdmin();
    if (error || !adminClient) {
      return NextResponse.json({ error }, { status });
    }

    const [templatesRes, logRes] = await Promise.all([
      adminClient
        .from('email_templates')
        .select('*')
        .order('created_at', { ascending: true }),
      adminClient
        .from('email_log')
        .select('*')
        .order('sent_at', { ascending: false })
        .limit(50),
    ]);

    if (templatesRes.error) {
      console.error('Templates fetch error:', templatesRes.error);
      return NextResponse.json({ error: 'Failed to fetch templates' }, { status: 500 });
    }

    return NextResponse.json({
      templates: templatesRes.data || [],
      log: logRes.data || [],
    });
  } catch (err) {
    console.error('Email GET error:', err);
    return NextResponse.json({ error: 'Server error' }, { status: 500 });
  }
}

// PUT: Update a single template
export async function PUT(request: NextRequest) {
  try {
    const { error, status, adminClient } = await verifyAdmin();
    if (error || !adminClient) {
      return NextResponse.json({ error }, { status });
    }

    const body = await request.json();
    const { id, subject_uk, subject_de, subject_ru, subject_en, body_uk, body_de, body_ru, body_en, variables } = body;

    if (!id) {
      return NextResponse.json({ error: 'Missing template id' }, { status: 400 });
    }

    const updateData: Record<string, any> = { updated_at: new Date().toISOString() };
    if (subject_uk !== undefined) updateData.subject_uk = subject_uk;
    if (subject_de !== undefined) updateData.subject_de = subject_de;
    if (subject_ru !== undefined) updateData.subject_ru = subject_ru;
    if (subject_en !== undefined) updateData.subject_en = subject_en;
    if (body_uk !== undefined) updateData.body_uk = body_uk;
    if (body_de !== undefined) updateData.body_de = body_de;
    if (body_ru !== undefined) updateData.body_ru = body_ru;
    if (body_en !== undefined) updateData.body_en = body_en;
    if (variables !== undefined) updateData.variables = variables;

    const { data, error: updateError } = await adminClient
      .from('email_templates')
      .update(updateData)
      .eq('id', id)
      .select()
      .single();

    if (updateError) {
      console.error('Template update error:', updateError);
      return NextResponse.json({ error: 'Failed to update template' }, { status: 500 });
    }

    return NextResponse.json({ template: data });
  } catch (err) {
    console.error('Email PUT error:', err);
    return NextResponse.json({ error: 'Server error' }, { status: 500 });
  }
}

// POST: Send bulk emails
export async function POST(request: NextRequest) {
  try {
    const { error, status, user, adminClient } = await verifyAdmin();
    if (error || !adminClient || !user) {
      return NextResponse.json({ error }, { status });
    }

    const body = await request.json();
    const {
      templateId,
      audience,
      customEmails,
      variables = {},
      language = 'uk',
    } = body as {
      templateId: string;
      audience: 'all' | 'providers' | 'custom';
      customEmails?: string[];
      variables?: Record<string, string>;
      language?: 'uk' | 'de' | 'ru' | 'en';
    };

    if (!templateId || !audience) {
      return NextResponse.json({ error: 'Missing templateId or audience' }, { status: 400 });
    }

    // Fetch the template
    const { data: template, error: tplError } = await adminClient
      .from('email_templates')
      .select('*')
      .eq('id', templateId)
      .single();

    if (tplError || !template) {
      return NextResponse.json({ error: 'Template not found' }, { status: 404 });
    }

    // Determine recipients with their full data
    let recipients: Array<{ email: string; full_name: string | null }> = [];

    if (audience === 'custom') {
      if (!customEmails || customEmails.length === 0) {
        return NextResponse.json({ error: 'No custom emails provided' }, { status: 400 });
      }
      // For custom emails, fetch user data for those emails
      const validEmails = customEmails.filter((e: string) => e && e.includes('@'));
      const { data: users } = await adminClient
        .from('users')
        .select('email, full_name')
        .in('email', validEmails);
      recipients = (users || []).map((u: { email: string; full_name: string | null }) => ({
        email: u.email,
        full_name: u.full_name,
      }));
    } else if (audience === 'all') {
      const { data: users } = await adminClient
        .from('users')
        .select('email, full_name')
        .not('email', 'is', null);
      recipients = (users || []).map((u: { email: string; full_name: string | null }) => ({
        email: u.email,
        full_name: u.full_name,
      }));
    } else if (audience === 'providers') {
      const { data: providers } = await adminClient
        .from('providers')
        .select('user_id')
        .eq('is_active', true);

      if (providers && providers.length > 0) {
        const userIds = providers.map((p: { user_id: string }) => p.user_id);
        const { data: users } = await adminClient
          .from('users')
          .select('email, full_name')
          .in('id', userIds);
        recipients = (users || []).map((u: { email: string; full_name: string | null }) => ({
          email: u.email,
          full_name: u.full_name,
        }));
      }
    }

    if (recipients.length === 0) {
      return NextResponse.json({ error: 'No recipients found' }, { status: 400 });
    }

    // Select template based on selected language
    const subjectTemplate = language === 'de' ? template.subject_de :
                           language === 'ru' ? template.subject_ru :
                           language === 'en' ? template.subject_en :
                           template.subject_uk;
    const bodyTemplate = language === 'de' ? template.body_de :
                        language === 'ru' ? template.body_ru :
                        language === 'en' ? template.body_en :
                        template.body_uk;

    let sentCount = 0;
    let errorCount = 0;

    // Send emails one by one via Gmail SMTP and log each
    for (const recipient of recipients) {
      // Create personalized variables for this recipient
      const personalizedVariables = {
        ...variables,
        name: recipient.full_name || recipient.email.split('@')[0],
        email: recipient.email,
      };

      // Render template with personalized variables
      const renderedSubject = renderTemplate(subjectTemplate, personalizedVariables);
      const renderedBody = renderTemplate(bodyTemplate, personalizedVariables);

      const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || 'https://nativo.eu';
      const result = await sendEmail({
        to: recipient.email,
        subject: renderedSubject,
        html: `<!DOCTYPE html>
<html>
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1.0"></head>
<body style="margin:0;padding:0;background-color:#f8fafc;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">
<table width="100%" cellpadding="0" cellspacing="0" style="background-color:#f8fafc;padding:40px 20px;">
<tr><td align="center">
<table width="480" cellpadding="0" cellspacing="0" style="background:#fff;border-radius:16px;border:1px solid #e5e7eb;overflow:hidden;">
  <tr>
    <td style="background:linear-gradient(135deg,#6c8aff,#5b7eff);padding:28px 32px;text-align:center;">
      <table cellpadding="0" cellspacing="0" style="margin:0 auto;">
        <tr>
          <td style="width:36px;height:36px;background:rgba(255,255,255,0.2);border-radius:10px;text-align:center;vertical-align:middle;font-size:18px;font-weight:bold;color:#fff;line-height:36px;">N</td>
          <td style="padding-left:10px;color:#fff;font-size:20px;font-weight:600;letter-spacing:-0.3px;">Nativo</td>
        </tr>
      </table>
    </td>
  </tr>
  <tr>
    <td style="padding:32px;font-size:14px;line-height:1.7;color:#374151;">
      ${renderedBody.replace(/\n/g, '<br>')}
    </td>
  </tr>
  <tr>
    <td style="padding:16px 32px;background:#f9fafb;text-align:center;border-top:1px solid #f3f4f6;">
      <p style="margin:0 0 6px;color:#9ca3af;font-size:11px;">© 2026 Nativo — nativo.eu</p>
      <p style="margin:0;"><a href="${siteUrl}/unsubscribe?email=${encodeURIComponent(recipient.email)}" style="color:#9ca3af;font-size:10px;text-decoration:underline;">Відписатися від розсилки</a></p>
    </td>
  </tr>
</table>
</td></tr>
</table>
</body>
</html>`,
      });

      if (result.success) {
        await adminClient.from('email_log').insert({
          template_id: templateId,
          recipient_email: recipient.email,
          subject: renderedSubject,
          status: 'sent',
          sent_by: user.id,
        });
        sentCount++;
      } else {
        console.error(`Failed to send to ${recipient.email}:`, result.error);
        await adminClient.from('email_log').insert({
          template_id: templateId,
          recipient_email: recipient.email,
          subject: renderedSubject,
          status: 'error',
          error: result.error || 'Unknown error',
          sent_by: user.id,
        });
        errorCount++;
      }
    }

    return NextResponse.json({
      success: true,
      sentCount,
      errorCount,
      totalRecipients: recipients.length,
    });
  } catch (err) {
    console.error('Email POST error:', err);
    return NextResponse.json({ error: 'Server error' }, { status: 500 });
  }
}
