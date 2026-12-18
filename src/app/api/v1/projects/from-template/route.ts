import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { requireApiAuth, apiJsonError } from '@/lib/api-auth';
import {
  ActionError,
  actionErrorResponse,
  createProjectFromTemplateCore,
} from '@/lib/api-v1';

const schema = z.object({
  templateId: z.string().min(1).optional(),
  templateName: z.string().min(1).max(200).optional(),
  projectName: z.string().trim().min(1).max(200).optional(),
  clientId: z.string().min(1).optional().nullable(),
  clientName: z.string().trim().min(1).max(200).optional().nullable(),
});

export async function POST(request: NextRequest) {
  const { auth, response } = await requireApiAuth(request, 'write');
  if (!auth) return response;

  try {
    const body = await request.json().catch(() => null);
    const data = schema.parse(body);
    if (!data.templateId && !data.templateName) {
      throw new ActionError(400, 'TEMPLATE_REQUIRED', 'Indica templateId ou templateName.');
    }
    const project = await createProjectFromTemplateCore(auth.userId, data);
    return NextResponse.json({ project }, { status: 201 });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return apiJsonError(error.errors[0].message, 400, 'VALIDATION_ERROR');
    }
    return actionErrorResponse(error);
  }
}
