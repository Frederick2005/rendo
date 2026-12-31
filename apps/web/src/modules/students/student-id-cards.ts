// prettier-ignore
export type StudentCardSide = 'front' | 'back'
// prettier-ignore
export type StudentCardField = 'schoolName' | 'schoolLogo' | 'studentPhoto' | 'studentName' | 'studentNumber' | 'admissionNumber' | 'className' | 'streamName' | 'academicYear' | 'dateOfBirth' | 'guardianPhone' | 'schoolContact' | 'expiryDate' | 'qrCode'
// prettier-ignore
export type StudentCardElement = Readonly<{ field: StudentCardField; side: StudentCardSide; x: number; y: number; width: number; height: number; fontSize?: number; bold?: boolean; visible: boolean }>
// prettier-ignore
export type StudentCardTemplate = Readonly<{ name: string; widthMm: number; heightMm: number; orientation: 'landscape' | 'portrait'; backgroundColor: string; foregroundColor: string; accentColor: string; showBorder: boolean; elements: readonly StudentCardElement[] }>
// prettier-ignore
export type StudentCardTemplateIssueCode = 'missing_name' | 'invalid_dimensions' | 'invalid_color' | 'too_many_elements' | 'duplicate_field_side' | 'invalid_position' | 'invalid_size' | 'invalid_font_size' | 'missing_student_number' | 'missing_school_name'
// prettier-ignore
export type StudentCardTemplateIssue = Readonly<{ code: StudentCardTemplateIssueCode; message: string; elementIndex?: number }>
// prettier-ignore
const HEX_COLOR = /^#[0-9A-Fa-f]{6}$/
// prettier-ignore
export function validateStudentCardTemplate(template: StudentCardTemplate): StudentCardTemplateIssue[] {
  const issues: StudentCardTemplateIssue[] = []
  if (!template.name.trim() || template.name.trim().length > 80) issues.push({ code: 'missing_name', message: 'Give this card template a name of up to 80 characters.' })
  if (!Number.isFinite(template.widthMm) || !Number.isFinite(template.heightMm) || template.widthMm < 40 || template.widthMm > 120 || template.heightMm < 30 || template.heightMm > 180 || !['landscape', 'portrait'].includes(template.orientation)) issues.push({ code: 'invalid_dimensions', message: 'Use a supported card size between 40–120 mm wide and 30–180 mm high.' })
  for (const color of [template.backgroundColor, template.foregroundColor, template.accentColor]) if (!HEX_COLOR.test(color)) { issues.push({ code: 'invalid_color', message: 'Card colours must be six-digit hexadecimal colours.' }); break }
  if (template.elements.length > 40) issues.push({ code: 'too_many_elements', message: 'A template can contain at most 40 elements.' })
  const seen = new Set<string>()
  for (const [index, element] of template.elements.entries()) {
    const key = element.side + ':' + element.field
    if (seen.has(key)) issues.push({ code: 'duplicate_field_side', message: 'A field can only appear once on each card side.', elementIndex: index })
    seen.add(key)
    if (![element.x, element.y, element.width, element.height].every(Number.isFinite) || element.x < 0 || element.y < 0 || element.x > 100 || element.y > 100) issues.push({ code: 'invalid_position', message: 'Element positions must be percentages from 0 to 100.', elementIndex: index })
    if (element.width <= 0 || element.height <= 0 || element.width > 100 || element.height > 100 || element.x + element.width > 100 || element.y + element.height > 100) issues.push({ code: 'invalid_size', message: 'Element dimensions must fit inside the card.', elementIndex: index })
    if (element.fontSize !== undefined && (!Number.isFinite(element.fontSize) || element.fontSize < 6 || element.fontSize > 48)) issues.push({ code: 'invalid_font_size', message: 'Font size must be between 6 and 48 points.', elementIndex: index })
  }
  if (!template.elements.some((element) => element.field === 'studentNumber' && element.visible)) issues.push({ code: 'missing_student_number', message: 'The generated student number must be visible on the card.' })
  if (!template.elements.some((element) => element.field === 'schoolName' && element.visible)) issues.push({ code: 'missing_school_name', message: 'The school name must be visible on the card.' })
  return issues
}
// prettier-ignore
export function canIssueStudentCard(input: { studentStatus: 'applicant' | 'admitted' | 'enrolled' | 'withdrawn' | 'graduated' | 'archived'; templateStatus: 'draft' | 'active' | 'archived' }): boolean {
  return input.studentStatus === 'enrolled' && input.templateStatus === 'active'
}
// prettier-ignore
export function cardReissueRequiresReason(reason: string): boolean { return reason.trim().length >= 5 && reason.trim().length <= 500 }
// prettier-ignore
export const standardStudentCardTemplate: StudentCardTemplate = {
  name: 'Standard student card', widthMm: 85.6, heightMm: 54, orientation: 'landscape',
  backgroundColor: '#FFFFFF', foregroundColor: '#1E2A44', accentColor: '#4059C7', showBorder: true,
  elements: [
    { field: 'schoolLogo', side: 'front', x: 4, y: 5, width: 14, height: 18, visible: true },
    { field: 'schoolName', side: 'front', x: 21, y: 5, width: 74, height: 12, fontSize: 11, bold: true, visible: true },
    { field: 'studentPhoto', side: 'front', x: 5, y: 27, width: 25, height: 58, visible: true },
    { field: 'studentName', side: 'front', x: 34, y: 29, width: 61, height: 13, fontSize: 10, bold: true, visible: true },
    { field: 'studentNumber', side: 'front', x: 34, y: 47, width: 61, height: 12, fontSize: 9, bold: true, visible: true },
    { field: 'className', side: 'front', x: 34, y: 63, width: 61, height: 10, fontSize: 8, visible: true },
    { field: 'academicYear', side: 'front', x: 34, y: 77, width: 61, height: 9, fontSize: 8, visible: true },
    { field: 'qrCode', side: 'back', x: 72, y: 25, width: 22, height: 45, visible: true },
    { field: 'schoolContact', side: 'back', x: 5, y: 28, width: 62, height: 30, fontSize: 8, visible: true },
    { field: 'expiryDate', side: 'back', x: 5, y: 72, width: 62, height: 10, fontSize: 8, visible: true },
  ],
}
