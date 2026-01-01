import React from 'react';
import { Check } from 'lucide-react';

interface UsernameWithCustomTitleProps {
  username: string;
  customTitle?: string;
  customTitleExpiry?: string;
  className?: string;
  showTitleOnly?: boolean;
}

export function UsernameWithCustomTitle({
  username,
  customTitle,
  customTitleExpiry,
  className = '',
  showTitleOnly = false
}: UsernameWithCustomTitleProps) {
  // Check if custom title is expired
  const isExpired = customTitleExpiry ? new Date(customTitleExpiry) < new Date() : true;
  const hasActiveTitle = customTitle && !isExpired;

  if (showTitleOnly && !hasActiveTitle) {
    return null;
  }

  return (
    <div className={`flex flex-col gap-0.5 ${className}`}>
      {!showTitleOnly && (
        <span>{username}</span>
      )}
      {hasActiveTitle && (
        <div className="inline-flex items-center gap-1 px-2 py-0.5 bg-gradient-to-r from-violet-500 to-fuchsia-600 text-white rounded-full text-[10px] shadow-sm w-fit">
          <Check className="h-2.5 w-2.5" />
          {customTitle}
        </div>
      )}
    </div>
  );
}
