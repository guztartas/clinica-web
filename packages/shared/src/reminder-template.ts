import { ReminderTemplateVars } from './types';

export function renderReminderTemplate(
  template: string,
  vars: ReminderTemplateVars,
): string {
  return template.replace(/\{\{(\w+)\}\}/g, (match, key) => {
    const value = vars[key as keyof ReminderTemplateVars];
    return value ?? match;
  });
}
