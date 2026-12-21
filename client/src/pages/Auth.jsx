import { useState } from 'react';
import API from '../api';

export default function Auth({ onAuthSuccess }) {
  const [mode, setMode] = useState('login'); // 'login' | 'register' | 'otp'
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [form, setForm] = useState({
    name: '',
    collegeEmail: '',
    password: '',
    phone: '',
    course: '',
    year: '',
    section: '',
    otp: '',
  });

  const handleChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      if (mode === 'register') {
        await API.post('/auth/register', form);
        setMode('otp');
      } else if (mode === 'otp') {
        const { data } = await API.post('/auth/verify-otp', {
          collegeEmail: form.collegeEmail,
          otp: form.otp,
        });
        localStorage.setItem('unikrew_token', data.token);
        localStorage.setItem('unikrew_user', JSON.stringify(data.user));
        onAuthSuccess(data.user);
      } else {
        const { data } = await API.post('/auth/login', {
          collegeEmail: form.collegeEmail,
          password: form.password,
        });
        localStorage.setItem('unikrew_token', data.token);
        localStorage.setItem('unikrew_user', JSON.stringify(data.user));
        onAuthSuccess(data.user);
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Something went wrong');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 text-white flex flex-col justify-center px-6 max-w-md mx-auto">
      <div className="mb-8 text-center">
        <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-indigo-600 font-black text-2xl tracking-tight mb-3">
          UK
        </div>
        <h1 className="text-2xl font-bold">UniKrew</h1>
        <p className="text-slate-400 text-sm">Your campus crew, all in one place</p>
      </div>

      {error && (
        <div className="mb-4 p-3 rounded-xl bg-red-500/15 border border-red-500/40 text-red-300 text-sm">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-3">
        {mode === 'register' && (
          <>
            <input name="name" placeholder="Full Name" onChange={handleChange} required className="w-full p-3 rounded-xl bg-slate-900 border border-slate-800 outline-none focus:border-indigo-500" />
            <input name="phone" placeholder="Mobile Number" onChange={handleChange} required className="w-full p-3 rounded-xl bg-slate-900 border border-slate-800 outline-none focus:border-indigo-500" />
            <div className="grid grid-cols-3 gap-2">
              <input name="course" placeholder="Course" onChange={handleChange} required className="p-3 rounded-xl bg-slate-900 border border-slate-800 text-sm outline-none focus:border-indigo-500" />
              <input name="year" placeholder="Year" onChange={handleChange} required className="p-3 rounded-xl bg-slate-900 border border-slate-800 text-sm outline-none focus:border-indigo-500" />
              <input name="section" placeholder="Section" onChange={handleChange} required className="p-3 rounded-xl bg-slate-900 border border-slate-800 text-sm outline-none focus:border-indigo-500" />
            </div>
          </>
        )}

        {mode !== 'otp' && (
          <>
            <input name="collegeEmail" type="email" placeholder="College Email" onChange={handleChange} required className="w-full p-3 rounded-xl bg-slate-900 border border-slate-800 outline-none focus:border-indigo-500" />
            <input name="password" type="password" placeholder="Password" onChange={handleChange} required className="w-full p-3 rounded-xl bg-slate-900 border border-slate-800 outline-none focus:border-indigo-500" />
          </>
        )}

        {mode === 'otp' && (
          <div className="space-y-2">
            <p className="text-xs text-slate-400">Enter the 6-digit OTP sent to {form.collegeEmail} (check VS Code terminal in dev mode):</p>
            <input name="otp" placeholder="6-digit OTP" maxLength={6} onChange={handleChange} required className="w-full p-3 text-center tracking-widest text-xl rounded-xl bg-slate-900 border border-slate-800 outline-none focus:border-indigo-500" />
          </div>
        )}

        <button disabled={loading} className="w-full py-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 font-semibold transition">
          {loading ? 'Please wait...' : mode === 'login' ? 'Login' : mode === 'register' ? 'Send OTP' : 'Verify & Enter'}
        </button>
      </form>

      {mode !== 'otp' && (
        <p className="mt-6 text-center text-sm text-slate-400">
          {mode === 'login' ? "New to UniKrew? " : "Already have an account? "}
          <button onClick={() => setMode(mode === 'login' ? 'register' : 'login')} className="text-indigo-400 font-semibold">
            {mode === 'login' ? 'Sign up' : 'Login'}
          </button>
        </p>
      )}
    </div>
  );
}
