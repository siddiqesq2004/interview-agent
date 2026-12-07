import React, { useState, useEffect } from 'react';
import { RefreshCw } from 'lucide-react';

interface MathCaptchaProps {
  onValidate: (isValid: boolean) => void;
}

export default function MathCaptcha({ onValidate }: MathCaptchaProps) {
  const [num1, setNum1] = useState(0);
  const [num2, setNum2] = useState(0);
  const [answer, setAnswer] = useState('');

  const generateCaptcha = () => {
    setNum1(Math.floor(Math.random() * 10) + 1);
    setNum2(Math.floor(Math.random() * 10) + 1);
    setAnswer('');
    onValidate(false);
  };

  useEffect(() => {
    generateCaptcha();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    setAnswer(val);
    onValidate(parseInt(val) === num1 + num2);
  };

  return (
    <div className="flex flex-col space-y-2">
      <label className="block text-sm font-medium text-slate-700">Security Check</label>
      <div className="flex items-center space-x-3">
        <div className="bg-slate-100 px-4 py-2 rounded-lg font-bold text-slate-800 tracking-wider select-none border border-slate-200">
          {num1} + {num2} = ?
        </div>
        <input
          type="number"
          value={answer}
          onChange={handleInput}
          className="w-24 bg-slate-50 border border-slate-300 rounded-lg px-3 py-2 text-slate-900 focus:outline-none focus:ring-2 focus:ring-imperial"
          placeholder="Ans"
          required
        />
        <button
          type="button"
          onClick={generateCaptcha}
          className="p-2 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-full transition-colors"
          title="Refresh Captcha"
        >
          <RefreshCw className="w-5 h-5" />
        </button>
      </div>
    </div>
  );
}
