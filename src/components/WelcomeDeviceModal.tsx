import React, { useState } from 'react';
import { Bell, CheckCircle2, Sparkles } from 'lucide-react';
import { COZY_COLORS, HouseholdMember } from '../types/hearth';
import { getCloudCredentials } from '../services/cloudConfig';
import { isWebPushSupported, subscribeDeviceToPush } from '../services/pushNotifications';

interface WelcomeDeviceModalProps {
  isOpen: boolean;
  householdName: string;
  homeCode: string;
  people: HouseholdMember[];
  onComplete: (chosenMemberId: string, toastMsg?: string) => void;
}

export const WelcomeDeviceModal: React.FC<WelcomeDeviceModalProps> = ({
  isOpen,
  householdName,
  homeCode,
  people,
  onComplete,
}) => {
  const [selectedId, setSelectedId] = useState<string>(people[1]?.id || people[0]?.id || '');
  const [enablingPush, setEnablingPush] = useState(false);

  if (!isOpen) return null;

  const canEnablePush =
    isWebPushSupported() && Boolean(getCloudCredentials().vapidPublicKey) && Boolean(homeCode);

  const handleFinish = async (enablePush: boolean) => {
    const memberId = selectedId || people[0]?.id || '';
    if (!memberId) {
      onComplete('');
      return;
    }

    if (enablePush && canEnablePush) {
      setEnablingPush(true);
      const res = await subscribeDeviceToPush(homeCode, memberId);
      setEnablingPush(false);
      onComplete(memberId, res.message);
    } else {
      const person = people.find((p) => p.id === memberId);
      onComplete(
        memberId,
        `Welcome to ${householdName}, ${person?.name || 'friend'}! 🏡`
      );
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#3B2F2F]/50 dark:bg-black/75 backdrop-blur-xs p-4">
      <div className="w-full max-w-md bg-[#FFFDF9] dark:bg-[#1D1926] rounded-3xl border-2 border-[#EFE2D2] dark:border-[#342D45] shadow-2xl overflow-hidden animate-pop-in">
        <div className="px-6 pt-6 pb-4 bg-gradient-to-br from-[#FFF4E6] via-[#FFF9F0] to-[#EDF7F0] dark:from-[#261E36] dark:via-[#1D1926] dark:to-[#182924] text-center border-b border-[#EFE2D2] dark:border-[#342D45]">
          <div className="text-4xl mb-2">🏡✨</div>
          <h2 className="font-display font-bold text-2xl text-[#3B2F2F] dark:text-[#FAF5FF]">
            Welcome to {householdName}!
          </h2>
          <p className="text-sm font-semibold text-[#7A6252] dark:text-[#B5A8C4] mt-1">
            You’re connected to family home{' '}
            <span className="font-extrabold text-[#C85536] dark:text-[#FF9E82]">{homeCode}</span>.
          </p>
        </div>

        <div className="p-6 space-y-5">
          <div>
            <p className="text-sm font-extrabold text-[#5C4738] dark:text-[#EAE2F2] text-center mb-3">
              Tap your name so this device remembers you:
            </p>
            <div className="grid grid-cols-2 gap-2.5">
              {people.map((person) => {
                const c = COZY_COLORS[person.color];
                const selected = selectedId === person.id;
                return (
                  <button
                    key={person.id}
                    type="button"
                    onClick={() => setSelectedId(person.id)}
                    className={`p-4 rounded-2xl border-2 flex flex-col items-center gap-1.5 transition-all btn-cozy ${
                      selected
                        ? `${c.bgSoft} ${c.border} ring-2 ${c.ring} scale-[1.02]`
                        : 'bg-white dark:bg-[#241F30] border-[#EFE2D2] dark:border-[#373049] hover:border-[#D8C4AE] dark:hover:border-[#53496B]'
                    }`}
                  >
                    <span className="text-3xl">{person.emoji}</span>
                    <span className="font-display font-bold text-base text-[#3B2F2F] dark:text-[#FAF5FF]">
                      {person.name}
                    </span>
                    {selected && (
                      <span className={`inline-flex items-center gap-1 text-[11px] font-extrabold ${c.text}`}>
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Selected
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-2.5">
            {canEnablePush ? (
              <>
                <button
                  type="button"
                  disabled={enablingPush}
                  onClick={() => handleFinish(true)}
                  className="w-full py-3.5 px-4 rounded-2xl bg-[#E87A5D] dark:bg-[#F07D5E] hover:bg-[#DC6A4C] dark:hover:bg-[#FF8C6E] text-white font-bold text-sm flex items-center justify-center gap-2 shadow-cozy-sm btn-cozy disabled:opacity-60"
                >
                  <Bell className="w-4 h-4" />
                  {enablingPush
                    ? 'Turning on reminders...'
                    : 'Continue & Turn On Phone Reminders'}
                </button>
                <button
                  type="button"
                  disabled={enablingPush}
                  onClick={() => handleFinish(false)}
                  className="w-full py-2.5 px-4 rounded-2xl text-xs font-bold text-[#7A6252] dark:text-[#A99AB9] hover:bg-[#FAF3EB] dark:hover:bg-[#2A2438]"
                >
                  Skip reminders for now
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => handleFinish(false)}
                className="w-full py-3.5 px-4 rounded-2xl bg-[#E87A5D] dark:bg-[#F07D5E] hover:bg-[#DC6A4C] dark:hover:bg-[#FF8C6E] text-white font-bold text-sm flex items-center justify-center gap-2 shadow-cozy-sm btn-cozy"
              >
                <Sparkles className="w-4 h-4" />
                Open Our Family Calendar
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
