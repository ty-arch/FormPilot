import { useEffect, useState } from 'react';

export default function App() {
  const [count, setCount] = useState(0);
  const [inputValue, setInputValue] = useState('');
  const handleIncrement = () => {
    setCount((prev) => prev + 1);
  };

  const handleDecrement = () => {
    setCount((prev) => prev - 1);
  };
  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setInputValue(e.currentTarget.value);
  };
  return (
    <div>
      <h1>FormPilot</h1>
      <p>智能表单编辑器</p>
      <div>计数器：{count}</div>
      <button onClick={handleIncrement}>+</button>
      <button onClick={handleDecrement}>-</button>
      <br />
      <label htmlFor="form-name">表单名称： </label>

      <input
        id="form-name"
        value={inputValue}
        onChange={handleChange}
        placeholder="请输入表单名称"
      />
    </div>
  );
}
