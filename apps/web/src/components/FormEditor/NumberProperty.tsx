import type { EditableField, FormField } from '../../types/form';
export default function NumberProperty({
  field,
  onChange,
}: {
  field: Extract<FormField, { type: 'number' }>;
  onChange: (patch: Partial<EditableField<'number'>>) => void;
}) {
  return (
    <>
      <label>
        占位提示
        <input
          value={field.placeholder ?? ''}
          onChange={(e) => onChange({ placeholder: e.target.value })}
        />
      </label>
      {(['min', 'max'] as const).map((key) => (
        <label key={key}>
          {key === 'min' ? '最小值' : '最大值'}
          <input
            type="number"
            step="any"
            value={field[key] ?? ''}
            onChange={(e) => {
              const value = e.target.valueAsNumber;
              onChange({ [key]: Number.isFinite(value) ? value : undefined });
            }}
          />
        </label>
      ))}
      {field.min !== undefined && field.max !== undefined && field.min > field.max && (
        <p role="alert">最大值不能小于最小值，请调整后再保存。</p>
      )}
    </>
  );
}
