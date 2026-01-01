import React, { useState } from 'react';
import { Shield, Check } from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from './ui/dialog';
import { Button } from './ui/button';
import { toast } from 'sonner';

interface CollegeFrameBadgeModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: (collegeName: string) => void;
}

const COLLEGE_FRAMES = [
  {
    name: 'CEIT',
    fullName: 'College of Engineering and Information Technology',
    mascot: 'Tigers 🐯',
    colors: { primary: '#FF6B00', secondary: '#1a1a1a', accent: '#FFFFFF' },
    frame: 'Metallic orange with tiger stripe texture'
  },
  {
    name: 'CEMDS',
    fullName: 'College of Economics, Management and Development Studies',
    mascot: 'Knights 🛡️',
    colors: { primary: '#1E3A8A', secondary: '#C0C0C0', accent: '#FFD700' },
    frame: 'Knight shield with gold armor trim'
  },
  {
    name: 'CON',
    fullName: 'College of Nursing',
    mascot: 'Nursing Lamp / Dove 🕊️',
    colors: { primary: '#60A5FA', secondary: '#FFFFFF', accent: '#93C5FD' },
    frame: 'Soft glowing blue aura with dove pattern'
  },
  {
    name: 'CAS',
    fullName: 'College of Arts and Sciences',
    mascot: 'Torch & Book / Owl 🦉',
    colors: { primary: '#991B1B', secondary: '#FFD700', accent: '#DC2626' },
    frame: 'Maroon with golden flame effects'
  },
  {
    name: 'CAFENR',
    fullName: 'College of Agriculture, Food, Environment and Natural Resources',
    mascot: 'Leaf / Plow 🌿',
    colors: { primary: '#15803D', secondary: '#92400E', accent: '#22C55E' },
    frame: 'Earthy green with leaf veins'
  },
  {
    name: 'CED',
    fullName: 'College of Education',
    mascot: 'Eagle 🦅',
    colors: { primary: '#1E3A8A', secondary: '#FFD700', accent: '#3B82F6' },
    frame: 'Blue-gold wings wrapping card'
  },
  {
    name: 'CVMBS',
    fullName: 'College of Veterinary Medicine and Biomedical Sciences',
    mascot: 'Medical Rod 🩺',
    colors: { primary: '#0891B2', secondary: '#FFFFFF', accent: '#06B6D4' },
    frame: 'Teal glowing edge with caduceus'
  },
  {
    name: 'CSPEAR',
    fullName: 'College of Sports, Physical Education and Recreation',
    mascot: 'Running Figure 🏃',
    colors: { primary: '#DC2626', secondary: '#FFFFFF', accent: '#EF4444' },
    frame: 'Bold red streaks with sport shield'
  },
  {
    name: 'CTHM',
    fullName: 'College of Tourism and Hospitality Management',
    mascot: 'Globe / Airplane / Palm Tree 🌍',
    colors: { primary: '#06B6D4', secondary: '#F59E0B', accent: '#14B8A6' },
    frame: 'Travel motif with airplane trail'
  }
];

export function CollegeFrameBadgeModal({
  isOpen,
  onClose,
  onConfirm
}: CollegeFrameBadgeModalProps) {
  const [selectedCollege, setSelectedCollege] = useState<string | null>(null);

  const handleConfirm = () => {
    if (!selectedCollege) {
      toast.error('Please select your college');
      return;
    }

    onConfirm(selectedCollege);
    toast.success('✅ College frame activated for 3 days!', {
      description: `Your ${selectedCollege} pride is now displayed on your profile.`,
      duration: 4000,
    });
    onClose();
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="modal-standard max-w-[700px] max-h-[90vh] p-0 overflow-hidden flex flex-col">
        <DialogHeader className="modal-header-standard">
          <DialogTitle>Choose Your College Frame Theme</DialogTitle>
          <DialogDescription className="modal-subtitle">
            Customize your profile background to show your school pride.
          </DialogDescription>
        </DialogHeader>

        <div className="overflow-y-auto flex-1 px-6 py-6 space-y-4">
          <div className="grid grid-cols-3 gap-3">
            {COLLEGE_FRAMES.map((college) => (
              <div
                key={college.name}
                onClick={() => setSelectedCollege(college.name)}
                className={`relative cursor-pointer rounded-lg border-2 overflow-hidden transition-all duration-200 ${
                  selectedCollege === college.name
                    ? 'border-primary shadow-lg scale-105'
                    : 'border-border hover:border-primary/50'
                }`}
              >
                {/* Selection Checkmark */}
                {selectedCollege === college.name && (
                  <div className="absolute top-2 right-2 z-10 h-5 w-5 rounded-full bg-primary flex items-center justify-center">
                    <Check className="h-3 w-3 text-white" />
                  </div>
                )}

                {/* Frame Preview */}
                <div 
                  className="h-28 p-3 flex items-center justify-center relative"
                  style={{
                    background: `linear-gradient(135deg, ${college.colors.primary} 0%, ${college.colors.secondary} 100%)`,
                    opacity: 0.9
                  }}
                >
                  {/* Mock Profile Card */}
                  <div className="w-full h-full bg-white dark:bg-card/90 rounded-md p-2 flex flex-col items-center justify-center border"
                       style={{ borderColor: college.colors.accent }}>
                    <div className="h-8 w-8 rounded-full bg-gray-300 dark:bg-gray-600 mb-1"></div>
                    <div className="h-1 w-12 bg-gray-300 dark:bg-gray-600 rounded mb-0.5"></div>
                    <div className="h-1 w-10 bg-gray-200 dark:bg-gray-700 rounded"></div>
                  </div>

                  {/* College Mascot */}
                  <div className="absolute top-1 left-1 text-lg opacity-60">
                    {college.mascot.split(' ').pop()}
                  </div>
                </div>

                {/* College Info */}
                <div className="p-2 bg-card">
                  <h4 className="text-xs mb-0.5">{college.name}</h4>
                  <p className="text-[10px] text-muted-foreground line-clamp-2 leading-tight">
                    {college.fullName}
                  </p>
                </div>
              </div>
            ))}
          </div>

          {/* Selected College Details */}
          {selectedCollege && (
            <div className="p-3 rounded-lg border"
                 style={{
                   backgroundColor: COLLEGE_FRAMES.find(c => c.name === selectedCollege)?.colors.primary + '15',
                   borderColor: COLLEGE_FRAMES.find(c => c.name === selectedCollege)?.colors.primary + '40'
                 }}>
              <div className="flex items-start gap-2">
                <div className="text-2xl">
                  {COLLEGE_FRAMES.find(c => c.name === selectedCollege)?.mascot.split(' ').pop()}
                </div>
                <div className="flex-1">
                  <h4 className="text-sm mb-1">
                    {COLLEGE_FRAMES.find(c => c.name === selectedCollege)?.fullName}
                  </h4>
                  <p className="text-xs text-muted-foreground">
                    Frame Design: {COLLEGE_FRAMES.find(c => c.name === selectedCollege)?.frame}
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Info Banner */}
          <div className="p-3 bg-indigo-50 dark:bg-indigo-950/20 border border-indigo-200 dark:border-indigo-800 rounded-lg">
            <p className="text-xs text-indigo-900 dark:text-indigo-100">
              <strong>🏫 Application:</strong> Frame appears behind profile card in Dashboard, Product Listings (seller card), and Chat profile popover. Duration indicator: "⏳ 3 days left" below Elite Isko badge.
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
            disabled={!selectedCollege}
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
            <Shield className="h-4 w-4 mr-2" />
            Redeem
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}