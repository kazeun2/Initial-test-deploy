import React, { useState } from 'react';
import { Type, AlertCircle, Check } from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from './ui/dialog';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { toast } from 'sonner';

interface CustomTitleModalProps {
  isOpen: boolean;
  onClose: () => void;
  username: string;
  onConfirm: (title: string) => void;
}

export function CustomTitleModal({
  isOpen,
  onClose,
  username,
  onConfirm
}: CustomTitleModalProps) {
  const [customTitle, setCustomTitle] = useState('');
  const maxLength = 25;

  const handleConfirm = () => {
    if (!customTitle.trim()) {
      toast.error('Please enter a custom title');
      return;
    }

    if (customTitle.trim().length > maxLength) {
      toast.error(`Title must be ${maxLength} characters or less`);
      return;
    }

    // Basic inappropriate content check (you can expand this)
    const inappropriate = ['admin', 'moderator', 'official', 'cvsu', 'staff'];
    if (inappropriate.some(word => customTitle.toLowerCase().includes(word))) {
      toast.error('This title contains restricted words');
      return;
    }

    onConfirm(customTitle.trim());
    toast.success('Title applied for 7 days!', {
      description: 'Your custom title is now visible on your profile.',
      duration: 4000,
    });
    onClose();
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="modal-standard max-w-[550px] max-h-[90vh] p-0 overflow-hidden flex flex-col">
        <DialogHeader className="modal-header-standard">
          <DialogTitle>Create your custom title</DialogTitle>
          <DialogDescription className="modal-subtitle">
            Enter your custom title (max 25 chars). Inappropriate titles will be removed.
          </DialogDescription>
        </DialogHeader>

        <div className="overflow-y-auto flex-1 px-6 py-6 space-y-4">
          {/* Title Input */}
          <div className="space-y-2">
            <label htmlFor="custom-title" className="text-sm">
              Your Custom Title:
            </label>
            <Input
              id="custom-title"
              type="text"
              value={customTitle}
              onChange={(e) => setCustomTitle(e.target.value)}
              placeholder="e.g., Top Seller, Tech Enthusiast"
              maxLength={maxLength}
              className="text-base"
            />
            <div className="flex justify-between text-xs text-muted-foreground">
              <span>Choose something that represents you!</span>
              <span className={customTitle.length >= maxLength ? 'text-destructive' : ''}>
                {customTitle.length}/{maxLength}
              </span>
            </div>
          </div>

          {/* Preview Area */}
          <div className="p-4 border-2 border-dashed rounded-lg bg-muted/30">
            <p className="text-xs text-muted-foreground mb-3 text-center">
              Preview - How it will look:
            </p>
            <div className="flex flex-col items-center">
              {/* Mock Avatar */}
              <div className="h-16 w-16 rounded-full bg-primary/20 border-2 border-primary/50 mb-2 flex items-center justify-center">
                <span className="text-xl">{username?.charAt(0) || 'U'}</span>
              </div>
              
              {/* Username */}
              <h3 className="text-base mb-1">@{username || 'Username'}</h3>
              
              {/* Custom Title Preview */}
              {customTitle.trim() ? (
                <div className="inline-flex items-center gap-1.5 px-3 py-1 bg-gradient-to-r from-violet-500 to-fuchsia-600 text-white rounded-full text-xs shadow-md">
                  <Check className="h-3 w-3" />
                  {customTitle.trim()}
                </div>
              ) : (
                <div className="px-3 py-1 bg-muted border border-dashed rounded-full text-xs text-muted-foreground">
                  Your custom title
                </div>
              )}
            </div>
          </div>

          {/* Info Banner */}
          <div className="p-3 bg-violet-50 dark:bg-violet-950/20 border border-violet-200 dark:border-violet-800 rounded-lg">
            <p className="text-xs text-violet-900 dark:text-violet-100">
              <strong>📌 Note:</strong> Inappropriate titles will be removed. Your custom title appears on your profile and under your name across all marketplace interactions for 7 days.
            </p>
          </div>
        </div>

        <div className="px-6 pb-6 pt-4 border-t flex justify-end gap-3">
          <Button
            onClick={onClose}
            variant="outline"
          >
            Cancel
          </Button>
          <Button
            onClick={handleConfirm}
            disabled={!customTitle.trim()}
            className="bg-green-600 hover:bg-green-700"
            style={{
              background: 'linear-gradient(135deg, #0F8A2C 0%, #0A5F1F 100%)',
              border: '1px solid #34E57A',
              color: '#FFFFFF',
              borderRadius: '20px',
              boxShadow: '0px 0px 12px rgba(52,229,122,0.35)',
              padding: '10px 20px',
              fontWeight: 600
            }}
            onMouseEnter={(e: any) => {
              e.currentTarget.style.background = 'linear-gradient(135deg, #17A83A 0%, #0E7A2A 100%)';
            }}
            onMouseLeave={(e: any) => {
              e.currentTarget.style.background = 'linear-gradient(135deg, #0F8A2C 0%, #0A5F1F 100%)';
            }}
          >
            <Check className="h-4 w-4 mr-2" />
            Redeem
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}