import { useEffect, useState, type Dispatch, type SetStateAction } from 'react';

export default function useLocalStorage<T>(
  key: string,
  initialValue: T,
): [T, Dispatch<SetStateAction<T>>] {
  const [localState, setLocalState] = useState<T>(() => {
    try {
      const local = localStorage.getItem(key);
      if (local === null) {
        return initialValue;
      }
      return JSON.parse(local);
    } catch (e) {
      console.error(`读取本地缓存失败，key=${key}`, e);
      return initialValue;
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify(localState));
    } catch (e) {
      console.error(`写入本地缓存失败，key=${key}`, e);
    }
  }, [localState, key]);

  return [localState, setLocalState];
}
