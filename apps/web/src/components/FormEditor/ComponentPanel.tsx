import type { FormField } from '../../types/form';
import createField, { fieldRegistry } from '../../utils/createField';

const compList = Object.values(fieldRegistry);

interface ComponentPanelProps {
  onAddFormField: (field: FormField) => void;
}

export default function ComponentPanel({ onAddFormField }: ComponentPanelProps) {
  return (
    <aside className="editor-panel library">
      <h2>组件库</h2>
      {compList.map(({ type, label }) => (
        <button
          key={type}
          type="button"
          onClick={() => {
            onAddFormField(createField(type));
          }}
        >
          <span aria-hidden="true">{fieldRegistry[type].icon}</span>
          {label}
        </button>
      ))}
    </aside>
  );
}
