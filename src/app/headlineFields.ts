import { fieldsOf, type Field, type ParsedUseCase } from '../core/model';

/** 複数行の値は題名の下に収まらないので、ほかの属性と同じ列に残す。 */
export function headlineFields(useCase: ParsedUseCase): Field[] {
  const fields = fieldsOf(useCase.sections);
  return (['level', 'primaryActor'] as const)
    .map((role) => fields.find((field) => field.role === role))
    .filter((field) => field !== undefined)
    .filter(({ text, detail }) => !text.includes('\n') && detail === '');
}
