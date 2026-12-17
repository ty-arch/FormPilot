import React, { useState } from 'react';
import type { FormField } from '../types/field';
import { MoveDirection } from '../consts';

interface FieldProps {
  field: FormField;
  canMoveUp: boolean;
  canMoveDown: boolean;
  onMove: (moveDirection: MoveDirection, fieldId: string) => void;
  onDelete: (id: string) => void;
}

export default function Field({ field, onDelete, onMove, canMoveDown, canMoveUp }: FieldProps) {
  const [inputVal, setInputVal] = useState('');
  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setInputVal(e.currentTarget.value);
  };
  return (
    <div
      style={{
        margin: '8px 0',
        display: 'flex',
        alignItems: 'center',
        gap: '20px',
      }}
    >
      <div style={{ width: '100px' }}>{field.label}</div>
      <input type="text" style={{ width: '200px' }} value={inputVal} onChange={handleChange} />
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: '8px',
        }}
      >
        <button onClick={() => onMove(MoveDirection.up, field.id)} disabled={!canMoveUp}>
          上移
        </button>
        <button onClick={() => onMove(MoveDirection.down, field.id)} disabled={!canMoveDown}>
          下移
        </button>
        <button onClick={() => onDelete(field.id)}>删除</button>
      </div>
    </div>
  );
}
