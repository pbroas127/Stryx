
import React, { useState } from 'react';
import { User } from '../types';
import { soundManager } from '../SoundManager';
import { supabase } from '../supabaseClient';

interface AuthSystemProps {
  onLogin: (user: User) => void;
}

const AuthSystem: React.FC<AuthSystemProps> = ({ onLogin }) => {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsProcessing(true);
    soundManager.playMenuSelect();

    try {
      if (mode === 'register') {
        if (!username || !email || !password) {
          throw new Error("All fields are required.");
        }

        const cleanUsername = username.trim().toUpperCase();

        const { data: authData, error: authError } = await supabase.auth.signUp({
          email,
          password,
          options: {
            data: {
              username: cleanUsername
            }
          }
        });

        if (authError) throw authError;
        if (!authData.user) throw new Error("Initialization failed.");

        await new Promise(resolve => setTimeout(resolve, 500));

        onLogin({
          id: authData.user.id,
          username: cleanUsername,
          email: email,
          joinedAt: Date.now(),
          unlockedEloDefault: 200,
          unlockedEloStryx: 200,
          totalXP: 0
        });

      } else {
        const { data: authData, error: authError } = await supabase.auth.signInWithPassword({
          email: username, 
          password,
        });

        if (authError) throw authError;
        if (!authData.user) throw new Error("Access denied.");

        const { data: profileData, error: profileError } = await supabase
          .from('profiles')
          .select('*')
          .eq('id', authData.user.id)
          .single();

        if (profileError) throw profileError;

        onLogin({
          id: authData.user.id,
          username: profileData.username,
          email: authData.user.email || '',
          joinedAt: new Date(profileData.created_at || Date.now()).getTime(),
          unlockedEloDefault: profileData.unlocked_elo_default || 200,
          unlockedEloStryx: profileData.unlocked_elo_stryx || 200,
          totalXP: profileData.total_xp || 0
        });
      }
    } catch (err: any) {
      console.error(err);
      setError(err.message || "Operation failed. Contact system administrator.");
      setIsProcessing(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[200] bg-black flex items-center justify-center p-6 overflow-hidden">
      <div className="absolute inset-0 opacity-20 pointer-events-none">
        <div className="absolute top-0 left-0 w-full h-1/2 bg-gradient-to-b from-orange-600/20 to-transparent" />
        <div className="grid grid-cols-12 h-full w-full">
          {Array(12).fill(0).map((_, i) => (
            <div key={i} className="border-r border-white/5 h-full" />
          ))}
        </div>
      </div>

      <div className="relative w-full max-w-md bg-zinc-950 border border-white/10 p-10 shadow-[0_0_100px_rgba(0,0,0,1)] overflow-hidden">
        <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-transparent via-orange-600 to-transparent" />
        
        <div className="mb-8 text-center relative z-10">
          <div className="text-[10px] font-black text-orange-600 uppercase tracking-[0.6em] mb-2">Cloud Node Access</div>
          <h1 className="text-5xl font-black italic tracking-tighter text-white uppercase mb-4">
            {mode === 'login' ? 'Stryx Login' : 'Create Profile'}
          </h1>
          <p className="text-zinc-500 text-[10px] font-bold uppercase tracking-widest leading-relaxed">
            {mode === 'login' ? 'Secure authorization required' : 'Initialize cloud-synced credentials'}
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 relative z-10">
          <div className="space-y-4">
            {mode === 'login' ? (
              <div>
                <input 
                  autoFocus
                  type="email" 
                  placeholder="EMAIL ADDRESS"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  className="w-full bg-white/5 border border-white/10 py-4 px-6 text-[11px] font-black text-white uppercase tracking-[0.1em] focus:outline-none focus:border-orange-600 transition-colors placeholder:text-white/20"
                  disabled={isProcessing}
                />
              </div>
            ) : (
              <>
                <div>
                  <input 
                    autoFocus
                    type="text" 
                    placeholder="CHOOSE USERNAME"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    className="w-full bg-white/5 border border-white/10 py-4 px-6 text-[11px] font-black text-white uppercase tracking-[0.1em] focus:outline-none focus:border-orange-600 transition-colors placeholder:text-white/20"
                    disabled={isProcessing}
                  />
                </div>
                <div>
                  <input 
                    type="email" 
                    placeholder="EMAIL ADDRESS"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full bg-white/5 border border-white/10 py-4 px-6 text-[11px] font-black text-white uppercase tracking-[0.1em] focus:outline-none focus:border-orange-600 transition-colors placeholder:text-white/20"
                    disabled={isProcessing}
                  />
                </div>
              </>
            )}

            <div>
              <input 
                type="password" 
                placeholder="PASSWORD"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full bg-white/5 border border-white/10 py-4 px-6 text-[11px] font-black text-white uppercase tracking-[0.1em] focus:outline-none focus:border-orange-600 transition-colors placeholder:text-white/20"
                disabled={isProcessing}
              />
            </div>
          </div>

          {error && (
            <div className="text-[10px] font-black text-red-500 uppercase tracking-widest text-center animate-pulse">
              {error}
            </div>
          )}

          <button 
            type="submit"
            disabled={isProcessing || !username || !password || (mode === 'register' && !email)}
            className={`w-full py-5 px-6 font-black uppercase tracking-[0.4em] transition-all text-[11px] flex items-center justify-center gap-3
              ${!isProcessing ? 'bg-white text-black hover:bg-orange-600 hover:text-white cursor-pointer' : 'bg-white/5 text-white/20 cursor-wait'}
            `}
          >
            {isProcessing ? (
              <div className="w-4 h-4 border-2 border-white/20 border-t-white rounded-full animate-spin" />
            ) : (
              <>{mode === 'login' ? 'Sync Session' : 'Register Profile'} <span className="text-lg">→</span></>
            )}
          </button>

          <div className="pt-4 text-center">
            <button 
              type="button"
              onClick={() => {
                setMode(mode === 'login' ? 'register' : 'login');
                setError(null);
                soundManager.playMenuSelect();
              }}
              className="text-[9px] font-black text-zinc-500 hover:text-orange-500 uppercase tracking-widest transition-colors"
            >
              {mode === 'login' ? "Don't have an account? Create one" : "Already have an account? Login here"}
            </button>
          </div>
        </form>
      </div>
      
      <div className="fixed inset-0 pointer-events-none bg-[linear-gradient(rgba(18,16,16,0)_50%,rgba(0,0,0,0.25)_50%),linear-gradient(90deg,rgba(255,0,0,0.06),rgba(0,255,0,0.02),rgba(0,0,255,0.06))] z-[201] bg-[length:100%_4px,3px_100%] opacity-20" />
    </div>
  );
};

export default AuthSystem;
