import type { FormField } from './types/field';
import Field from './components/Field';
import { MoveDirection } from './consts';
import useLocalStorage from './hooks/useLocalStorage';

const INITIAL_FIELDS: FormField[] = [
  { id: 'a', label: '姓名' },
  { id: 'b', label: '年龄' },
  { id: 'c', label: '地址' },
];

export default function App() {
  const [fields, setFields] = useLocalStorage('formpilot-fields', INITIAL_FIELDS);

  const handleAddField = () => {
    const uuid = crypto.randomUUID();
    const newField: FormField = {
      id: uuid,
      label: '新增' + uuid.slice(0, 6),
    };
    setFields((prev) => [...prev, newField]);
  };

  const handleDelete = (id: string) => {
    setFields((prev) => prev.filter(({ id: fieldId }) => fieldId !== id));
  };

  const handleMove = (moveDirection: MoveDirection, fieldId: string) => {
    setFields((prev) => {
      const index = prev.findIndex(({ id }) => fieldId === id);
      if (index === -1) {
        return prev;
      }
      let targetIndex = 0;
      switch (moveDirection) {
        case MoveDirection.up:
          if (index === 0) {
            return prev;
          }
          targetIndex = index - 1;
          break;
        case MoveDirection.down:
          if (index === prev.length - 1) {
            return prev;
          }
          targetIndex = index + 1;
          break;
        default:
          return prev;
      }
      const nextFields = [...prev];
      const temp = nextFields[index];
      nextFields[index] = nextFields[targetIndex];
      nextFields[targetIndex] = temp;
      return nextFields;
    });
  };

  return (
    <div>
      <h1>FormPilot</h1>
      <div>
        <button onClick={handleAddField}>添加字段</button>
        <button onClick={() => setFields(INITIAL_FIELDS)}>恢复默认表单</button>
      </div>
      {fields.map((field, index) => {
        return (
          <Field
            field={field}
            onDelete={handleDelete}
            onMove={handleMove}
            canMoveUp={index !== 0}
            canMoveDown={index !== fields.length - 1}
            key={field.id}
          />
        );
      })}
    </div>
  );
}
