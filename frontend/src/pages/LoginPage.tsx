import React from 'react';
import { Shield, Radar, Cpu, Lock, CheckCircle2 } from 'lucide-react';
import type { Account, PageId } from '../types/fogline';

interface LoginPageProps {
  accounts: Account[];
  selectedAccount: Account | null;
  onSelectAccount: (acc: Account) => void;
  onNavigate: (page: PageId) => void;
}

export const LoginPage: React.FC<LoginPageProps> = ({
  accounts,
  selectedAccount,
  onSelectAccount,
  onNavigate,
}) => {
  const roleIcon = (role: string) => {
    if (role === 'LAND') return <Shield className="w-5 h-5 text-[#4A8F72]" />;
    if (role === 'AIR') return <Radar className="w-5 h-5 text-[#5B8DB8]" />;
    if (role === 'CYBER') return <Cpu className="w-5 h-5 text-[#C2974C]" />;
    return <Lock className="w-5 h-5 text-[#B85656]" />;
  };

  return (
    <div className="p-8 max-w-4xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#E8EEF7]">Role Selection & Demo Accounts</h1>
        <p className="text-sm text-[#8998AC] mt-1">
          Select a command role to enter Operation Sentinel. Open multiple browser tabs with different roles for local multiplayer.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {accounts.map((acc) => {
          const isSelected = selectedAccount?.id === acc.id;
          return (
            <button
              key={acc.id}
              onClick={() => {
                onSelectAccount(acc);
                onNavigate(acc.role === 'INSTRUCTOR' ? 'instructor' : 'command');
              }}
              className={`text-left p-5 rounded-lg border transition-all bg-[#141F30] hover:border-[#5B8DB8]/60 ${
                isSelected ? 'border-[#5B8DB8] ring-1 ring-[#5B8DB8]/40' : 'border-slate-800'
              }`}
            >
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2.5">
                  {roleIcon(acc.role)}
                  <span className="font-mono text-xs font-semibold px-2 py-0.5 rounded bg-[#080D16] text-[#E8EEF7]">
                    {acc.role} COMMANDER
                  </span>
                </div>
                {isSelected && <CheckCircle2 className="w-4 h-4 text-[#4A8F72]" />}
              </div>
              <div className="text-base font-semibold text-[#E8EEF7]">{acc.display_name}</div>
              <div className="text-xs text-[#8998AC] mt-1">
                {acc.domain} • Callsign: <span className="font-mono text-[#5B8DB8]">{acc.callsign}</span>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
};
